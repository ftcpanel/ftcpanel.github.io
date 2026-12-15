// Advanced stats (RS, RP OPR, DPR, adj DPR, CWM) for every team at every event, from the stats
// backend's `{season}/ratings.json` (server/src/stats/ratings.ts). FTC Scout only has OPR, so this is
// what lets leaderboards, team cards and the compare page show them next to OPR, with world and
// regional ranks. Pages that have an event's matches loaded (event and team pages) fit them locally
// instead; this file is for everything that would otherwise need every event's matches.
//
// The backend is optional: if it's down or older than this file, callers show "–".

import { ADV_METRICS, beats, blankAdv, type AdvKey, type AdvValues } from '#lib/model/advanced.ts';
import { nationOf } from '#lib/regions.ts';
import { fetchStats } from './stats.ts';

interface RatingsFile {
	metrics: AdvKey[];
	columns: string[];
	events: Record<string, [string, string | null, string | null]>;
	rows: (number | string | null)[][];
}

export interface TeamEventAdv {
	event: string;
	region: string | null;
	qualPlayed: number;
	values: AdvValues;
}

export interface AdvBest {
	value: number;
	event: string;
	eventName: string;
}

export interface AdvRank {
	rank: number;
	count: number;
}

/** Whether an event region belongs to a scope: null = world, else a FIRST region or a nation option. */
function inScope(region: string | null, scope: string | null): boolean {
	if (scope === null) return true;
	return region === scope || nationOf(region) === scope;
}

export class RatingsIndex {
	readonly events: Map<string, { name: string; region: string | null }>;
	private byTeam = new Map<number, TeamEventAdv[]>();
	private ranks = new Map<string, { sorted: number[]; best: Map<number, number> }>();
	private present = new Map<AdvKey, boolean>();

	constructor(file: RatingsFile) {
		this.events = new Map(Object.entries(file.events).map(([code, [name, region]]) => [code, { name, region }]));
		const col = new Map(file.columns.map((c, i) => [c, i]));
		const at = (key: string) => col.get(key) ?? -1;
		const [team, event, played] = [at('team'), at('event'), at('qualPlayed')];
		const metrics = ADV_METRICS.map((m) => [m.key, at(m.key)] as const);
		for (const r of file.rows) {
			const code = String(r[event]);
			const values = blankAdv();
			for (const [key, i] of metrics) {
				const v = i >= 0 ? r[i] : null;
				values[key] = typeof v === 'number' ? v : NaN;
			}
			const n = Number(r[team]);
			const row = { event: code, region: this.events.get(code)?.region ?? null, qualPlayed: Number(r[played]) || 0, values };
			const list = this.byTeam.get(n);
			if (list) list.push(row);
			else this.byTeam.set(n, [row]);
		}
	}

	/** A team's advanced stats at one event, or null if the backend doesn't have it. */
	get(team: number, event: string): AdvValues | null {
		return this.byTeam.get(team)?.find((r) => r.event === event)?.values ?? null;
	}

	/**
	 * A team's best value of a metric over its events this season (lowest for DPR / adj DPR).
	 * `minQuals` skips short events, as the Global Breakdown histograms do.
	 */
	best(team: number, key: AdvKey, scope: string | null = null, minQuals = 0): AdvBest | null {
		const m = ADV_METRICS.find((x) => x.key === key)!;
		let out: TeamEventAdv | null = null;
		for (const r of this.byTeam.get(team) ?? []) {
			if (!inScope(r.region, scope) || r.qualPlayed < minQuals) continue;
			if (!out ? Number.isFinite(r.values[key]) : beats(m, r.values[key], out.values[key])) out = r;
		}
		return out ? { value: out.values[key], event: out.event, eventName: this.events.get(out.event)?.name ?? out.event } : null;
	}

	/**
	 * Rank of a team's season best among every team's season best, within a scope (events in that
	 * region or nation). Ties share the better rank, as in FTC Scout's OPR ranks.
	 */
	rank(team: number, key: AdvKey, scope: string | null = null, minQuals = 0): AdvRank | null {
		const m = ADV_METRICS.find((x) => x.key === key)!;
		const id = `${key}|${scope ?? ''}|${minQuals}`;
		let entry = this.ranks.get(id);
		if (!entry) {
			const best = new Map<number, number>();
			for (const t of this.byTeam.keys()) {
				const b = this.best(t, key, scope, minQuals);
				if (b) best.set(t, m.lower ? -b.value : b.value);
			}
			entry = { best, sorted: [...best.values()].sort((a, b) => b - a) };
			this.ranks.set(id, entry);
		}
		const mine = entry.best.get(team);
		if (mine === undefined) return null;
		// First index with a value not better than mine: binary search on the descending list.
		let lo = 0;
		let hi = entry.sorted.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (entry.sorted[mid] > mine) lo = mid + 1;
			else hi = mid;
		}
		return { rank: lo + 1, count: entry.sorted.length };
	}

	/** Whether the backend has any values for a metric yet (RS / RP OPR fill in after a backfill). */
	has(key: AdvKey): boolean {
		let v = this.present.get(key);
		if (v === undefined) {
			v = [...this.byTeam.values()].some((list) => list.some((r) => Number.isFinite(r.values[key])));
			this.present.set(key, v);
		}
		return v;
	}
}

export async function fetchRatings(season: number, signal?: AbortSignal): Promise<RatingsIndex> {
	return new RatingsIndex(await fetchStats<RatingsFile>(`${season}/ratings.json`, signal));
}

/** Shared query options: one fetch per season per tab, refreshed like the backend (every few minutes). */
export const ratingsQueryOptions = (season: number) => ({
	queryKey: ['stats', season, 'ratings'],
	queryFn: ({ signal }: { signal: AbortSignal }) => fetchRatings(season, signal),
	staleTime: 5 * 60_000,
	retry: 1,
	structuralSharing: false
});

/** "top x%" text for a rank. */
export function topPercent(r: AdvRank): string {
	const top = (r.rank / r.count) * 100;
	return `top ${top < 10 ? top.toFixed(1) : Math.round(top)}%`;
}
