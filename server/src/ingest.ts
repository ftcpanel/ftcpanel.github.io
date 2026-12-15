// Stats ingest: refreshes changed events from FTC Scout into SQLite, then exports precomputed JSON.
// Runs as a oneshot (systemd timer): `--mode=quick` every 5 minutes, `--mode=full` nightly.
// See server/README.md.

import { statSync } from 'node:fs';
import { IngestEventQuery, IngestEventsQuery, IngestSeasonCountsQuery } from '../../src/lib/api/queries.ts';
import { normalizeMatch, normalizeStats, isSupportedSeason } from '../../src/lib/seasons/index.ts';
import { LIMITS, loadConfig, type Config } from './config.ts';
import {
	finishRun,
	localEvents,
	matchCount,
	openDb,
	runHistory,
	startRun,
	storeEvent,
	upsertEvents,
	type DB,
	type EventInfo
} from './db.ts';
import { exportAll, writeMeta } from './export.ts';
import { snapshotDue, writeSnapshot } from './snapshot.ts';
import { BudgetExhausted, FtcScout, RateLimited } from './ftcscout.ts';
import { isoDate, needsRefresh } from './selection.ts';
import { loadSeason } from './stats/load.ts';
import { log } from './log.ts';


/** Stop a run after this many events fail in a row (FTC Scout is probably down). */
const MAX_CONSECUTIVE_FAILURES = 3;

async function fetchEventList(api: FtcScout, cfg: Config, now: Date): Promise<EventInfo[]> {
	// Quick runs look only at events around today; full runs list the whole season (~400 kB once a night).
	const window = cfg.mode === 'quick' ? { start: isoDate(now, -3), end: isoDate(now, 1) } : { start: null, end: null };
	const data = await api.query(IngestEventsQuery, { season: cfg.season, ...window });
	return data.eventsSearch.map((e) => ({
		season: e.season,
		code: e.code,
		name: e.name,
		type: e.type,
		regionCode: e.regionCode ?? null,
		leagueCode: e.leagueCode ?? null,
		remote: e.remote,
		start: e.start,
		end: e.end,
		ongoing: e.ongoing,
		finished: e.finished,
		hasMatches: e.hasMatches,
		updatedAt: e.updatedAt
	}));
}

/** Progress line every this many events (full runs and backfills take minutes). */
const PROGRESS_EVERY = 25;

async function refreshEvents(api: FtcScout, db: DB, cfg: Config, events: EventInfo[]) {
	let refreshed = 0;
	let done = 0;
	let matches = 0;
	let failedInRow = 0;
	let stop: Error | null = null;
	await Promise.all(
		events.map(async (e) => {
			if (stop) return;
			try {
				const data = await api.query(IngestEventQuery, { season: cfg.season, code: e.code });
				const ev = data.eventByCode;
				if (!ev) throw new Error('event not found');
				storeEvent(db, {
					season: cfg.season,
					code: e.code,
					updatedAt: ev.updatedAt,
					end: e.end,
					matches: ev.matches.map(normalizeMatch),
					teams: ev.teams.map((t) => ({
						number: t.teamNumber,
						name: t.team.name,
						stats: normalizeStats(t.stats ?? null)
					})),
					fetchedAt: new Date().toISOString()
				});
				refreshed++;
				failedInRow = 0;
				matches += ev.matches.filter((m) => m.hasBeenPlayed).length;
			} catch (err) {
				if (err instanceof RateLimited || err instanceof BudgetExhausted) {
					stop ??= err;
					return;
				}
				log.warn(`event ${e.code} failed: ${(err as Error).message}`);
				if (++failedInRow >= MAX_CONSECUTIVE_FAILURES) stop ??= new Error(`${failedInRow} events failed in a row`);
			} finally {
				if (++done % PROGRESS_EVERY === 0 && done < events.length) {
					log.info(`progress: ${done}/${events.length} events (${Math.round((100 * done) / events.length)}%), ${matches} matches, ${api.requests} requests`);
				}
			}
		})
	);
	return { refreshed, stop: stop as Error | null };
}

/** Database size on disk, including the WAL file that holds not-yet-checkpointed writes. */
function dbBytes(path: string): number | null {
	if (path === ':memory:') return null;
	let total = 0;
	for (const f of [path, `${path}-wal`]) {
		try {
			total += statSync(f).size;
		} catch {
			// No WAL file right now.
		}
	}
	return total;
}

async function main() {
	const cfg = loadConfig();
	if (!isSupportedSeason(cfg.season)) throw new Error(`Season ${cfg.season} has no adapter in src/lib/seasons`);
	const now = new Date();
	const mode = cfg.exportOnly ? 'export' : cfg.mode;
	const db = openDb(cfg.db);
	const runId = startRun(db, mode, now.toISOString());
	const limits = LIMITS[cfg.mode];
	const api = new FtcScout({ userAgent: cfg.userAgent, ...limits });
	const matchesBefore = matchCount(db, cfg.season);

	let refreshed = 0;
	let error: string | null = null;
	let ftcScout: { matchesPlayed: number; activeTeams: number } | null = null;
	const fetchStart = performance.now();
	if (!cfg.exportOnly) {
		try {
			const listed = await fetchEventList(api, cfg, now);
			upsertEvents(db, listed);
			const local = localEvents(db, cfg.season);
			const todo = listed
				.filter((e) => needsRefresh(e, local.get(e.code), now, cfg.all, cfg.mode === 'full'))
				// Live events first, so a budget cut never starves them.
				.sort((a, b) => +b.ongoing - +a.ongoing || b.end.localeCompare(a.end));
			log.info(`${cfg.mode} run, season ${cfg.season}: ${listed.length} events listed, ${todo.length} to refresh`);
			const result = await refreshEvents(api, db, cfg, todo);
			refreshed = result.refreshed;
			if (result.stop) error = result.stop.message;
			if (!error) {
				const counts = await api.query(IngestSeasonCountsQuery, { season: cfg.season });
				ftcScout = { matchesPlayed: counts.matchesPlayedCount, activeTeams: counts.activeTeamsCount };
			}
		} catch (err) {
			error ??= (err as Error).message;
		}
	}
	const fetchMs = Math.round(performance.now() - fetchStart);
	if (error) {
		// A rate limit or budget cut is expected now and then (warning); anything else is an error.
		(/rate limited|budget/i.test(error) ? log.warn : log.error)(`stopped early: ${error}`);
	}

	const computeStart = performance.now();
	const data = loadSeason(db, cfg.season);
	const exported = exportAll(cfg.out, data);
	const computeMs = Math.round(performance.now() - computeStart);

	const matches = matchCount(db, cfg.season);
	const newMatches = Math.max(0, matches - matchesBefore);
	let snapshotBytes: number | null = null;
	if (snapshotDue(cfg.out, { newMatches, mode })) {
		try {
			snapshotBytes = writeSnapshot(db, cfg.out).bytes;
		} catch (err) {
			log.warn(`snapshot failed: ${(err as Error).message}`);
		}
	}
	const finishedAt = new Date().toISOString();
	finishRun(db, runId, { at: finishedAt, requests: api.requests, eventsRefreshed: refreshed, newMatches, fetchMs, computeMs, error });

	// Everything the Global Breakdown status card shows.
	writeMeta(cfg.out, {
		generatedAt: finishedAt,
		season: cfg.season,
		matches,
		teams: new Set(data.teamEvents.map((t) => t.team)).size,
		events: new Set(data.alliances.map((a) => a.event)).size,
		lastRun: {
			mode,
			ok: !error,
			error,
			startedAt: now.toISOString(),
			requests: api.requests,
			eventsRefreshed: refreshed,
			newMatches,
			fetchMs,
			computeMs
		},
		backend: {
			matchesInDb: matchCount(db),
			dbBytes: dbBytes(cfg.db),
			exportFiles: exported.files,
			exportBytes: exported.bytes,
			// Gzipped database copy at raw/ftcpanel.sqlite.gz (null when this run didn't rewrite it).
			snapshotBytes,
			// FTC Scout's own counts, to compare coverage (null when this run didn't ask).
			ftcScout
		},
		last24h: runHistory(db, new Date(now.getTime() - 86_400_000).toISOString())
	});
	db.close();
	log.info(
		`done in ${fetchMs + computeMs} ms: ${refreshed} events refreshed, ${newMatches} new matches, ${api.requests} requests; ` +
			`exported ${exported.files} files from ${matches} matches`
	);
	// A rate limit or budget cut is expected now and then; only real failures fail the unit.
	if (error && !/rate limited|budget/i.test(error)) process.exitCode = 1;
}

main().catch((err) => {
	log.error(`failed: ${(err as Error).stack ?? err}`);
	process.exit(1);
});
