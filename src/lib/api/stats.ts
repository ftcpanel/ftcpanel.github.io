// Client for the stats backend (server/ in this repo), which serves precomputed season-wide JSON from
// Hunter's server. Separate from query(): FTC Scout is never involved, and an outage here must only
// affect the Global Breakdown tab.

import { requestLog } from './requestLog.ts';

export const STATS_API = ((import.meta.env.VITE_STATS_API as string | undefined) ?? 'https://ftc.hunterdorrill.xyz/api/v1').replace(/\/$/, '');

/** Stats older than this are flagged as possibly stale (the ingest runs every 5 minutes). */
export const STALE_AFTER_MS = 30 * 60_000;

/** The backend could not be reached or answered with an error. */
export class StatsUnavailable extends Error {}

export async function fetchStats<T>(path: string, signal?: AbortSignal): Promise<T> {
	const id = requestLog.begin('stats', path);
	let res: Response;
	try {
		res = await fetch(`${STATS_API}/${path}`, { signal });
	} catch (err) {
		// Reported as aborted, not as an error: the tab shows its own outage page, and the loading
		// terminal's failure screen would cover it.
		requestLog.finish(id, { aborted: true });
		if (signal?.aborted) throw err;
		throw new StatsUnavailable('The stats backend did not answer');
	}
	const text = await res.text();
	requestLog.finish(id, res.ok ? { status: res.status, bytes: new TextEncoder().encode(text).length } : { aborted: true });
	if (!res.ok) throw new StatsUnavailable(`The stats backend answered HTTP ${res.status}`);
	return JSON.parse(text) as T;
}

export interface TeamRef {
	number: number;
	name: string;
}

export interface Meta {
	generatedAt: string;
	season: number;
	matches: number;
	teams: number;
	events: number;
	lastRun: {
		mode: string;
		ok: boolean;
		error: string | null;
		startedAt?: string;
		requests: number;
		eventsRefreshed: number;
		newMatches?: number;
		fetchMs?: number;
		computeMs?: number;
	};
	backend?: {
		matchesInDb: number;
		dbBytes: number | null;
		exportFiles: number;
		exportBytes: number;
		ftcScout: { matchesPlayed: number; activeTeams: number } | null;
	};
	last24h?: {
		runs: number;
		failed: number;
		newMatches: number;
		requests: number;
		avgRunMs: number | null;
		lastFullRunAt: string | null;
		trackingSince: string | null;
	};
}

export interface WeekRow {
	week: string;
	matches: number;
	events: number;
	teams: number;
	np: { p25: number; p50: number; p75: number; p90: number; max: number; mean: number };
	qualsNp: { p50: number } | null;
	components: Record<string, number>;
	penaltyAvg: number;
}

export interface OprDistribution {
	minQuals: number;
	teams: number;
	binWidth: number;
	bins: { from: number; count: number }[];
	percentiles: Record<'p10' | 'p25' | 'p50' | 'p75' | 'p90' | 'p99', number>;
	byMonth: { month: string; n: number; p10: number; p25: number; p50: number; p75: number; p90: number }[];
}

export interface Margins {
	matches: number;
	binWidth: number;
	bins: { from: number; count: number }[];
	median: number;
	redWins: number;
	blueWins: number;
	ties: number;
	redWinRate: number | null;
}

export interface Leaders {
	minQuals: number;
	topScores: { value: number; teams: TeamRef[]; event: string; eventName: string; match: string; date: string }[];
	topOprs: { value: number; team: TeamRef; event: string; eventName: string; date: string }[];
	biggestGains: {
		team: TeamRef;
		gain: number;
		first: { value: number; event: string; eventName: string; date: string };
		latest: { value: number; event: string; eventName: string; date: string };
	}[];
}

interface StepBase {
	value: number;
	date: string;
	event: string;
	eventName: string;
}
export type MatchStep = StepBase & { match: string; teams: TeamRef[]; ties: unknown[] };
export type OprStep = StepBase & { team: TeamRef; ties: unknown[] };

export interface RecordTimelines {
	minQuals: number;
	metrics: { key: string; label: string }[];
	matches: Record<string, MatchStep[]>;
	opr: Record<string, OprStep[]>;
}

export interface RegionRow {
	region: string;
	teams: number;
	events: number;
	p50: number;
	p90: number;
}

export interface ScopeStats {
	weekly: WeekRow[];
	opr: OprDistribution;
	margins: Margins;
	leaders: Leaders;
	records: RecordTimelines;
}

export async function fetchScope(season: number, scope: string, signal?: AbortSignal): Promise<ScopeStats> {
	const base = `${season}/${scope}`;
	const [weekly, opr, margins, leaders, records] = await Promise.all([
		fetchStats<WeekRow[]>(`${base}/weekly.json`, signal),
		fetchStats<OprDistribution>(`${base}/opr-distribution.json`, signal),
		fetchStats<Margins>(`${base}/margins.json`, signal),
		fetchStats<Leaders>(`${base}/leaders.json`, signal),
		fetchStats<RecordTimelines>(`${base}/record-timelines.json`, signal)
	]);
	return { weekly, opr, margins, leaders, records };
}
