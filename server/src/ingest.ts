// Stats ingest: refreshes changed events from FTC Scout into SQLite, then exports precomputed JSON.
// Runs as a oneshot (systemd timer): `--mode=quick` every 5 minutes, `--mode=full` nightly.
// See server/README.md.

import { IngestEventQuery, IngestEventsQuery } from '../../src/lib/api/queries.ts';
import { normalizeMatch, normalizeStats, isSupportedSeason } from '../../src/lib/seasons/index.ts';
import { LIMITS, loadConfig, type Config } from './config.ts';
import { finishRun, localEvents, openDb, startRun, storeEvent, upsertEvents, type DB, type EventInfo } from './db.ts';
import { exportAll } from './export.ts';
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

async function main() {
	const cfg = loadConfig();
	if (!isSupportedSeason(cfg.season)) throw new Error(`Season ${cfg.season} has no adapter in src/lib/seasons`);
	const now = new Date();
	const db = openDb(cfg.db);
	const runId = startRun(db, cfg.exportOnly ? 'export' : cfg.mode, now.toISOString());
	const limits = LIMITS[cfg.mode];
	const api = new FtcScout({ userAgent: cfg.userAgent, ...limits });

	let refreshed = 0;
	let error: string | null = null;
	if (!cfg.exportOnly) {
		try {
			const listed = await fetchEventList(api, cfg, now);
			upsertEvents(db, listed);
			const local = localEvents(db, cfg.season);
			const todo = listed
				.filter((e) => needsRefresh(e, local.get(e.code), now, cfg.all))
				// Live events first, so a budget cut never starves them.
				.sort((a, b) => +b.ongoing - +a.ongoing || b.end.localeCompare(a.end));
			log.info(`${cfg.mode} run, season ${cfg.season}: ${listed.length} events listed, ${todo.length} to refresh`);
			const result = await refreshEvents(api, db, cfg, todo);
			refreshed = result.refreshed;
			if (result.stop) error = result.stop.message;
		} catch (err) {
			error = (err as Error).message;
		}
	}
	if (error) {
		// A rate limit or budget cut is expected now and then (warning); anything else is an error.
		(/rate limited|budget/i.test(error) ? log.warn : log.error)(`stopped early: ${error}`);
	}

	const data = loadSeason(db, cfg.season);
	const matches = new Set(data.alliances.map((a) => `${a.event}/${a.matchId}`)).size;
	const finishedAt = new Date().toISOString();
	const meta = {
		generatedAt: finishedAt,
		season: cfg.season,
		matches,
		teams: new Set(data.teamEvents.map((t) => t.team)).size,
		events: new Set(data.alliances.map((a) => a.event)).size,
		lastRun: { mode: cfg.exportOnly ? 'export' : cfg.mode, ok: !error, requests: api.requests, eventsRefreshed: refreshed, error }
	};
	exportAll(cfg.out, data, meta);
	finishRun(db, runId, { at: finishedAt, requests: api.requests, eventsRefreshed: refreshed, error });
	db.close();
	log.info(`done: ${refreshed} events refreshed, ${api.requests} requests; exported ${matches} matches from ${meta.events} events`);
	// A rate limit or budget cut is expected now and then; only real failures fail the unit.
	if (error && !/rate limited|budget/i.test(error)) process.exitCode = 1;
}

main().catch((err) => {
	log.error(`failed: ${(err as Error).stack ?? err}`);
	process.exit(1);
});
