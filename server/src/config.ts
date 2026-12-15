import { CURRENT_SEASON } from '../../src/lib/seasons/index.ts';

export type Mode = 'quick' | 'full';

export interface Config {
	mode: Mode;
	/** Refetch every event with matches, not only changed ones (full mode only). */
	all: boolean;
	season: number;
	/** SQLite file. */
	db: string;
	/** Directory the JSON API is written to; nginx serves it as /api/v1/. */
	out: string;
	userAgent: string;
	/** Run statistics from the DB and export them without calling FTC Scout. */
	exportOnly: boolean;
}

/** Politeness limits per mode. FTC Scout publishes no rate limit, so stay well under any plausible one. */
export const LIMITS: Record<Mode, { concurrency: number; spacingMs: number; budget: number }> = {
	// Every 5 minutes: only live or just-changed events.
	quick: { concurrency: 2, spacingMs: 500, budget: 60 },
	// Nightly reconcile and first backfill: one request at a time, one per second.
	full: { concurrency: 1, spacingMs: 1000, budget: 5000 }
};

export function loadConfig(argv: string[] = process.argv.slice(2), env = process.env): Config {
	const flag = (name: string) => argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
	const value = (name: string) => flag(name)?.split('=')[1];

	const mode = value('mode') ?? 'quick';
	if (mode !== 'quick' && mode !== 'full') throw new Error(`--mode must be quick or full, got ${mode}`);

	return {
		mode,
		all: !!flag('all'),
		exportOnly: !!flag('export-only'),
		season: Number(value('season') ?? env.FTCPANEL_SEASON ?? CURRENT_SEASON),
		db: env.FTCPANEL_DB ?? 'stats.db',
		out: env.FTCPANEL_OUT ?? 'out/v1',
		userAgent: env.FTCPANEL_USER_AGENT ?? 'ftcpanel-stats (+https://ftcpanel.github.io)'
	};
}
