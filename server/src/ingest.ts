// Stats ingest: refreshes changed events from FTC Scout into SQLite, then exports precomputed JSON.
// Runs as a oneshot (systemd timer): `--mode=quick` every 5 minutes (current season, events around
// today), `--mode=full` nightly (every season; past seasons backfill once, then only changed events).
// `--events=CODE,...` refreshes just those events; the query proxy (src/api.ts) starts it when FTC Scout
// pushes a new match from a live event.
// See server/README.md.

import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { IngestEventQuery, IngestEventsQuery, IngestSeasonCountsQuery } from '../../src/lib/api/queries.ts';
import { CURRENT_SEASON, normalizeMatch, normalizeStats } from '../../src/lib/seasons/index.ts';
import { LIMITS, loadConfig, type Config } from './config.ts';
import {
	finishRun,
	storedSeasons,
	localEvents,
	matchCount,
	openDb,
	runHistory,
	startRun,
	storeEvent,
	upsertEvents,
	eventsByCode,
	type DB,
	type EventInfo
} from './db.ts';
import { exportAll, seasonSummaries, writeMeta } from './export.ts';
import { snapshotDue, writeSnapshot } from './snapshot.ts';
import { BudgetExhausted, FtcScout, RateLimited } from './ftcscout.ts';
import { isoDate, refreshReason, type RefreshReason } from './selection.ts';
import { loadSeason } from './stats/load.ts';
import { log } from './log.ts';


/** Stop a run after this many events fail in a row (FTC Scout is probably down). */
const MAX_CONSECUTIVE_FAILURES = 3;

async function fetchEventList(api: FtcScout, cfg: Config, season: number, now: Date): Promise<EventInfo[]> {
	// Quick runs look only at events around today; full runs list the whole season (~400 kB per season once a night).
	const window = cfg.mode === 'quick' ? { start: isoDate(now, -3), end: isoDate(now, 1) } : { start: null, end: null };
	const data = await api.query(IngestEventsQuery, { season, ...window });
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

/** The run's fetch time ran out; the remaining events wait for the next run (resumable like a budget cut). */
class TimeUp extends Error {
	constructor() {
		super('Fetch time budget used up');
	}
}

async function refreshEvents(api: FtcScout, db: DB, season: number, events: EventInfo[], deadline: number) {
	let refreshed = 0;
	let done = 0;
	let matches = 0;
	let failedInRow = 0;
	let stop: Error | null = null;
	await Promise.all(
		events.map(async (e) => {
			if (stop) return;
			if (Date.now() >= deadline) {
				stop ??= new TimeUp();
				return;
			}
			try {
				const data = await api.query(IngestEventQuery, { season, code: e.code });
				const ev = data.eventByCode;
				if (!ev) throw new Error('event not found');
				storeEvent(db, {
					season,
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
				// No progress lines once the run is stopping: the remaining events fail fast and fetch nothing.
				if (++done % PROGRESS_EVERY === 0 && done < events.length && !stop) {
					log.info(
						`progress: season ${season}, ${done}/${events.length} events (${Math.round((100 * done) / events.length)}%), ` +
							`${refreshed} stored, ${matches} played matches in them, ${api.requests} requests`
					);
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
	const now = new Date();
	const mode = cfg.exportOnly ? 'export' : cfg.events.length ? 'event' : cfg.mode;
	const db = openDb(cfg.db);
	const runId = startRun(db, mode, now.toISOString());
	const limits = LIMITS[cfg.mode];
	const api = new FtcScout({
		userAgent: cfg.userAgent,
		...limits,
		onRateLimit: ({ waitMs, attempt, spacingMs }) =>
			log.warn(
				`FTC Scout rate limited the ingest (429 #${attempt} in a row); waiting ${Math.round(waitMs / 1000)} s, then ` +
					`continuing at one request per ${(spacingMs / 1000).toFixed(1)} s`
			)
	});
	const matchesBefore = matchCount(db);

	let refreshed = 0;
	const refreshedBySeason = new Map<number, number>();
	let error: string | null = null;
	let ftcScout: { matchesPlayed: number; activeTeams: number } | null = null;
	const fetchStart = performance.now();
	const deadline = Date.now() + limits.maxFetchMs;
	if (!cfg.exportOnly && cfg.events.length) {
		// A push from a live event: refetch only those events, skip the event list and season counts.
		const season = cfg.seasons[0];
		const todo = eventsByCode(db, season, cfg.events).filter((e) => !e.remote);
		log.info(`event run, season ${season}: ${todo.map((e) => e.code).join(', ') || 'no known events'}`);
		const result = await refreshEvents(api, db, season, todo, deadline);
		refreshed += result.refreshed;
		refreshedBySeason.set(season, result.refreshed);
		if (result.stop) error = result.stop.message;
	} else if (!cfg.exportOnly) {
		for (const season of cfg.seasons) {
			try {
				const listed = await fetchEventList(api, cfg, season, now);
				upsertEvents(db, listed);
				const local = localEvents(db, season);
				const reasons = new Map<string, RefreshReason>();
				for (const e of listed) {
					// Remote events (2020, 2021) have one team per match and are left out of every stat.
					const why = e.remote ? null : refreshReason(e, local.get(e.code), now, cfg.all, cfg.mode === 'full');
					if (why) reasons.set(e.code, why);
				}
				const todo = listed
					.filter((e) => reasons.has(e.code))
					// Live events first, so a budget cut never starves them.
					.sort((a, b) => +b.ongoing - +a.ongoing || b.end.localeCompare(a.end));
				const counts = new Map<RefreshReason, number>();
				for (const why of reasons.values()) counts.set(why, (counts.get(why) ?? 0) + 1);
				const why = [...counts].map(([r, n]) => `${n} ${r}`).join(', ');
				const stored = [...local.values()].filter((l) => l.fetchedAt).length;
				log.info(
					`${cfg.mode} run, season ${season}: ${listed.length} events listed, ${stored} already stored, ` +
						`${todo.length} to refresh${why ? ` (${why})` : ''}`
				);
				const result = await refreshEvents(api, db, season, todo, deadline);
				refreshed += result.refreshed;
				refreshedBySeason.set(season, result.refreshed);
				if (result.stop) error = result.stop.message;
			} catch (err) {
				error ??= (err as Error).message;
			}
			// A rate limit, budget or time cut ends the run; the next run picks up where this one stopped.
			if (error) break;
		}
		if (!error && cfg.seasons.includes(CURRENT_SEASON)) {
			try {
				const counts = await api.query(IngestSeasonCountsQuery, { season: CURRENT_SEASON });
				ftcScout = { matchesPlayed: counts.matchesPlayedCount, activeTeams: counts.activeTeamsCount };
			} catch (err) {
				error = (err as Error).message;
			}
		}
	}
	const fetchMs = Math.round(performance.now() - fetchStart);
	const expected = /rate limited|budget/i;
	if (error) {
		// A rate limit, budget or time cut is expected now and then (warning); anything else is an error.
		(expected.test(error) ? log.warn : log.error)(`stopped early: ${error}`);
	}

	// Re-export a season when its data changed or its files are missing. Export-only runs (after a code
	// update) redo every season in the database, since the stats code itself may have changed.
	const computeStart = performance.now();
	let exportedFiles = 0;
	let exportedBytes = 0;
	const stored = storedSeasons(db);
	const toExport = stored.filter(
		(s) =>
			cfg.exportOnly ||
			(refreshedBySeason.get(s) ?? 0) > 0 ||
			(!cfg.events.length && (!existsSync(join(cfg.out, String(s), 'summary.json')) || (s === CURRENT_SEASON && cfg.seasons.includes(s))))
	);
	for (const season of toExport) {
		const t = performance.now();
		const exported = exportAll(cfg.out, loadSeason(db, season), new Date().toISOString());
		exportedFiles += exported.files;
		exportedBytes += exported.bytes;
		if (season !== CURRENT_SEASON) log.info(`exported season ${season}: ${exported.files} files in ${Math.round(performance.now() - t)} ms`);
	}
	const computeMs = Math.round(performance.now() - computeStart);

	const matches = matchCount(db);
	const newMatches = Math.max(0, matches - matchesBefore);
	let snapshotBytes: number | null = null;
	// Event runs come every few minutes during a busy event; the next quick run rewrites the snapshot.
	if (mode !== 'event' && snapshotDue(cfg.out, { newMatches, mode })) {
		try {
			snapshotBytes = writeSnapshot(db, cfg.out).bytes;
		} catch (err) {
			log.warn(`snapshot failed: ${(err as Error).message}`);
		}
	}
	const finishedAt = new Date().toISOString();
	finishRun(db, runId, { at: finishedAt, requests: api.requests, eventsRefreshed: refreshed, newMatches, fetchMs, computeMs, error });

	// Everything the Global Breakdown status card shows. Top-level counts are the current season's.
	const seasons = seasonSummaries(cfg.out);
	const current = seasons.find((s) => s.season === CURRENT_SEASON);
	writeMeta(cfg.out, {
		generatedAt: finishedAt,
		season: CURRENT_SEASON,
		matches: current?.matches ?? 0,
		teams: current?.teams ?? 0,
		events: current?.events ?? 0,
		seasons,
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
			matchesInDb: matches,
			dbBytes: dbBytes(cfg.db),
			exportFiles: exportedFiles,
			exportBytes: exportedBytes,
			// Gzipped database copy at raw/ftcpanel.sqlite.gz (null when this run didn't rewrite it).
			snapshotBytes,
			// FTC Scout's own counts for the current season, to compare coverage (null when this run didn't ask).
			ftcScout
		},
		last24h: runHistory(db, new Date(now.getTime() - 86_400_000).toISOString())
	});
	db.close();
	log.info(
		`done in ${fetchMs + computeMs} ms: ${refreshed} events stored, ${newMatches} matches not in the database before, ` +
			`${api.requests} requests${api.rateLimits ? ` (${api.rateLimits} rate limited)` : ''}; ` +
			`exported ${exportedFiles} files for ${toExport.length ? toExport.join(', ') : 'no seasons'}`
	);
	// A rate limit, budget or time cut is expected now and then; only real failures fail the unit.
	if (error && !expected.test(error)) process.exitCode = 1;
}

main().catch((err) => {
	log.error(`failed: ${(err as Error).stack ?? err}`);
	process.exit(1);
});
