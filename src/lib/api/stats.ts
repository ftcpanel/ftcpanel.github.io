// Client for the stats backend (server/ in this repo), which serves precomputed season-wide JSON from
// Hunter's server. Separate from query(): FTC Scout is never involved, and an outage here must only
// affect the Global Breakdown tab.

import type { ProxyStats } from './proxyProtocol.ts';
import { requestLog } from './requestLog.ts';

export type { ProxyStats, ProxyTotals } from './proxyProtocol.ts';

export const STATS_API = ((import.meta.env.VITE_STATS_API as string | undefined) ?? 'https://ftc.hunterdorrill.xyz/api/v1').replace(/\/$/, '');

/** Stats older than this are flagged as possibly stale (the ingest runs every 5 minutes). */
export const STALE_AFTER_MS = 30 * 60_000;

/** The backend could not be reached or answered with an error. */
export class StatsUnavailable extends Error {}

export async function fetchStats<T>(path: string, signal?: AbortSignal): Promise<T> {
	const id = requestLog.begin('stats', path, new URL(STATS_API).host);
	let res: Response;
	try {
		res = await fetch(`${STATS_API}/${path}`, { signal });
	} catch (err) {
		// Reported as aborted, not as an error: the tab shows its own outage page, and the loading
		// terminal's failure screen would cover it.
		requestLog.finish(id, { aborted: true });
		if (signal?.aborted) throw err;
		throw new StatsUnavailable('the stats backend did not answer');
	}
	const text = await res.text();
	requestLog.finish(id, res.ok ? { status: res.status, bytes: new TextEncoder().encode(text).length } : { aborted: true });
	if (!res.ok) throw new StatsUnavailable(`the stats backend answered HTTP ${res.status}`);
	return JSON.parse(text) as T;
}

export interface TeamRef {
	number: number;
	name: string;
}

/** What the backend holds for one season (meta.json `seasons`, newest first). */
export interface SeasonSummary {
	season: number;
	matches: number;
	teams: number;
	events: number;
	/** When this season's files were last exported. */
	generatedAt: string;
}

export interface Meta {
	generatedAt: string;
	/** The current season; matches / teams / events below are its totals. */
	season: number;
	matches: number;
	teams: number;
	events: number;
	/** Every season with exported files. Absent on servers older than multi-season support. */
	seasons?: SeasonSummary[];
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

export interface OprHistogram {
	teams: number;
	binWidth: number;
	bins: { from: number; count: number }[];
	percentiles: Record<'p10' | 'p25' | 'p50' | 'p75' | 'p90' | 'p99', number>;
	/** Missing from files written before the per-metric split. */
	best?: { value: number; team: TeamRef; event: string; eventName: string } | null;
}

export interface OprPeriod {
	n: number;
	p10: number;
	p25: number;
	p50: number;
	p75: number;
	p90: number;
	max?: number;
	maxTeam?: TeamRef;
}

export interface OprDistribution extends OprHistogram {
	minQuals: number;
	/** Per-metric split (total, auto, teleop, endgame); older files only have the total fields above. */
	metrics?: { key: string; label: string }[];
	byMetric?: Record<string, OprHistogram>;
	byWeek?: (OprPeriod & { week: string })[];
	byMonth?: (OprPeriod & { month: string })[];
}

export interface Margins {
	matches: number;
	binWidth: number;
	bins: { from: number; count: number }[];
	median: number;
	max?: number | null;
	redWins: number;
	blueWins: number;
	ties: number;
	redWinRate: number | null;
}

export interface OprLeader {
	value: number;
	team: TeamRef;
	event: string;
	eventName: string;
	date: string;
}

export interface PenaltySide {
	teams: TeamRef[];
	/** Penalty points this alliance gave away. */
	committed: number;
	total: number;
	np: number;
}

export interface PenaltyMatch {
	/** Penalty points in the match, both alliances together. */
	value: number;
	red: PenaltySide;
	blue: PenaltySide;
	event: string;
	eventName: string;
	match: string;
	date: string;
}

export interface Leaders {
	minQuals: number;
	topScores: { value: number; teams: TeamRef[]; event: string; eventName: string; match: string; date: string }[];
	topOprs: OprLeader[];
	topOprsByMetric?: Record<string, OprLeader[]>;
	topPenalties?: PenaltyMatch[];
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
	max?: number | null;
	maxTeam?: TeamRef | null;
}

/** Every team's best OPR per metric: [team, name, ...per metric ([opr, eventCode] or null)]. */
export interface OprTeamsFile {
	metrics: string[];
	events: Record<string, string>;
	rows: [number, string, ...([number, string] | null)[]][];
}

/** Every match: [event, match, date, redTeams, blueTeams, redTotal, blueTotal]. */
export interface MarginMatchesFile {
	events: Record<string, string>;
	rows: [string, string, string, number[], number[], number, number][];
}

/** One advanced stat's spread across teams' best events (server/src/stats/ratings.ts). */
export interface AdvancedHistogram {
	teams: number;
	binWidth: number;
	bins: { from: number; count: number }[];
	percentiles: Record<'p1' | 'p10' | 'p25' | 'p50' | 'p75' | 'p90' | 'p99', number | null>;
	top: OprLeader[];
}

/** `{season}/{scope}/advanced.json`: RS, RP OPR, DPR, adj DPR and CWM, keyed by metric. */
export interface AdvancedSummary {
	minQuals: number;
	metrics: Record<string, AdvancedHistogram>;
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

export interface BacktestRecord {
	matches: number;
	called: number;
	accuracy: number | null;
}

export interface BacktestUpsetSide {
	teams: TeamRef[];
	predicted: number;
	actual: number;
}

/** Every played match re-predicted from only the matches before it (server/src/stats/backtest.ts). */
export interface BacktestSlice extends BacktestRecord {
	key: string;
	label: string;
	minMatches?: number;
	brier: number;
	favorite: { predicted: number; actual: number; skew: number };
	score: { bias: number; meanAbsError: number };
}

export interface Backtest extends BacktestRecord {
	ties: number;
	/** All matches vs matches where every team had played 5+ matches. Missing on older exports. */
	slices?: BacktestSlice[];
	brier: number;
	/** How sure the model was of its favorite on average vs how often the favorite won (percent). */
	favorite: { predicted: number; actual: number; skew: number };
	red: { predicted: number; actual: number | null };
	/** Predicted minus actual no-penalty alliance score. */
	score: { bias: number; meanAbsError: number };
	calibration: { from: number; to: number; matches: number; predicted: number | null; actual: number | null }[];
	byConfidence: (BacktestRecord & { confidence: 'low' | 'medium' | 'high' })[];
	byLevel: (BacktestRecord & { level: string })[];
	byWeek: (BacktestRecord & { week: string })[];
	upsets: {
		favorite: 'red' | 'blue';
		chance: number;
		red: BacktestUpsetSide;
		blue: BacktestUpsetSide;
		event: string;
		eventName: string;
		match: string;
		date: string;
	}[];
}

/**
 * The backend's totals for `season`, or null when it has no files for that season yet (a past season
 * the nightly backfill hasn't reached, or a server that only knows the current season).
 */
export function seasonSummary(meta: Meta, season: number): SeasonSummary | null {
	if (meta.seasons) return meta.seasons.find((s) => s.season === season) ?? null;
	return meta.season === season ? { season, matches: meta.matches, teams: meta.teams, events: meta.events, generatedAt: meta.generatedAt } : null;
}

/** Query proxy usage (`proxy.json`, rewritten about once a minute). Missing on servers without the proxy. */
export function fetchProxyStats(signal?: AbortSignal): Promise<ProxyStats> {
	return fetchStats<ProxyStats>('proxy.json', signal);
}
