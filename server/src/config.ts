import { CURRENT_SEASON, SEASONS } from '../../src/lib/seasons/index.ts';

export type Mode = 'quick' | 'full';

export interface Config {
	mode: Mode;
	/** Refetch every event with matches, not only changed ones (full mode only). */
	all: boolean;
	/**
	 * Seasons to fetch, current first. Quick runs: the current season only. Full runs: every season FTC
	 * Scout has (past seasons are fetched once, then only when FTC Scout says an event changed).
	 */
	seasons: number[];
	/** SQLite file. */
	db: string;
	/** Directory the JSON API is written to; nginx serves it as /api/v1/. */
	out: string;
	userAgent: string;
	/** Run statistics from the DB and export them without calling FTC Scout. */
	exportOnly: boolean;
	/**
	 * `--events=CODE,CODE`: refresh just these events (first season in `seasons`), then export that season.
	 * The query proxy starts these runs the moment FTC Scout pushes a new match from a live event.
	 */
	events: string[];
}

/** Politeness limits per mode. FTC Scout publishes no rate limit, so stay well under any plausible one. */
export interface Limits {
	concurrency: number;
	spacingMs: number;
	budget: number;
	maxFetchMs: number;
	/** 429s in a row to wait out (Retry-After or backoff, then slower spacing) before the run stops. */
	rateLimitRetries: number;
	/** Longest single wait after a 429. */
	maxRateLimitWaitMs: number;
}

export const LIMITS: Record<Mode, Limits> = {
	// Every 5 minutes: only live or just-changed events. Waits out one short 429; the next run is 5 min away.
	quick: { concurrency: 2, spacingMs: 500, budget: 60, maxFetchMs: 3 * 60_000, rateLimitRetries: 1, maxRateLimitWaitMs: 60_000 },
	// Nightly reconcile and backfills: one request at a time, one per second. A 429 pauses for Retry-After
	// (15 s, 30 s, 60 s ... when absent, up to 5 min) and doubles the spacing for the rest of the run; only
	// 8 in a row stop it. The time cap stops fetching well inside the unit's 2 h timeout so the export
	// still runs; a backfill continues with the next run.
	full: { concurrency: 1, spacingMs: 1000, budget: 5000, maxFetchMs: 100 * 60_000, rateLimitRetries: 8, maxRateLimitWaitMs: 300_000 }
};

export function loadConfig(argv: string[] = process.argv.slice(2), env = process.env): Config {
	const flag = (name: string) => argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
	const value = (name: string) => flag(name)?.split('=')[1];

	const mode = value('mode') ?? 'quick';
	if (mode !== 'quick' && mode !== 'full') throw new Error(`--mode must be quick or full, got ${mode}`);

	const events = (value('events') ?? '').split(',').filter(Boolean);
	const badCode = events.find((c) => !/^[A-Za-z0-9_-]{1,32}$/.test(c));
	if (badCode !== undefined) throw new Error(`--events: bad event code ${badCode}`);

	return {
		mode,
		events,
		all: !!flag('all'),
		exportOnly: !!flag('export-only'),
		seasons: seasonList(mode, value('season') ?? env.FTCPANEL_SEASON),
		db: env.FTCPANEL_DB ?? 'stats.db',
		out: env.FTCPANEL_OUT ?? 'out/v1',
		userAgent: env.FTCPANEL_USER_AGENT ?? 'ftcpanel-stats (+https://ftcpanel.github.io)'
	};
}

/** `--season=2024` (or 2024,2023) narrows a run; otherwise quick = current season, full = all seasons. */
function seasonList(mode: Mode, arg: string | undefined): number[] {
	if (arg) {
		const list = arg.split(',').map(Number);
		const bad = list.find((s) => !SEASONS.includes(s));
		if (bad !== undefined) throw new Error(`--season must be one of ${SEASONS.join(', ')}, got ${bad}`);
		return list;
	}
	// SEASONS is newest first, so the current season always goes first and last season's data (wanted as
	// prediction priors) arrives next.
	return mode === 'quick' ? [CURRENT_SEASON] : [...SEASONS];
}
