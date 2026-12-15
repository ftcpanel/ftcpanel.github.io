import { round } from './math.ts';
import type { AllianceRow, SeasonData, TeamEventRow, TeamRef } from './types.ts';

/** A team's event OPR counts toward records and distributions only with at least this many quals played. */
export const MIN_QUALS = 5;

/** The metric a timeline tracks: 'total' (no-penalty) or a season component key such as 'auto'. */
export type Metric = string;

interface Candidate<T> {
	value: number;
	date: string;
	/** Final tie-break for equal date and value, so output is stable. */
	order: string;
	item: T;
}

export type Step<T> = T & { value: number; date: string; ties: (T & { date: string })[] };

/**
 * Walks items in date order and keeps each one that beats the best value so far: the season-high
 * progression. An item that only equals the current record is listed under that step's `ties`.
 */
export function progression<T>(candidates: Candidate<T>[]): Step<T>[] {
	// Items at the same moment (both alliances of one match, or one event's OPRs) count highest first.
	const sorted = [...candidates].sort(
		(a, b) => a.date.localeCompare(b.date) || b.value - a.value || a.order.localeCompare(b.order)
	);
	const steps: Step<T>[] = [];
	for (const c of sorted) {
		const best = steps.at(-1);
		if (!best || c.value > best.value) {
			steps.push({ ...c.item, value: c.value, date: c.date, ties: [] });
		} else if (c.value === best.value) {
			best.ties.push({ ...c.item, date: c.date });
		}
	}
	return steps;
}

export interface MatchRecordItem {
	event: string;
	eventName: string;
	match: string;
	teams: TeamRef[];
}

export interface TeamRecordItem {
	event: string;
	eventName: string;
	team: TeamRef;
}

function metricValue(row: { np: number; components: Record<string, number> }, metric: Metric) {
	return metric === 'total' ? row.np : (row.components[metric] ?? 0);
}

function teamRef(data: SeasonData, number: number): TeamRef {
	return { number, name: data.teamNames.get(number) ?? '' };
}

export function matchRecordTimeline(
	data: SeasonData,
	alliances: AllianceRow[],
	metric: Metric
): Step<MatchRecordItem>[] {
	return progression(
		alliances.map((a) => ({
			value: metricValue(a, metric),
			date: a.playedAt,
			order: `${a.event}/${String(a.matchId).padStart(6, '0')}/${a.color}`,
			item: {
				event: a.event,
				eventName: data.events.get(a.event)?.name ?? a.event,
				match: a.label,
				teams: a.teams.map((t) => teamRef(data, t))
			}
		}))
	);
}

export function oprRecordTimeline(
	data: SeasonData,
	teamEvents: TeamEventRow[],
	metric: Metric
): Step<TeamRecordItem>[] {
	return progression(
		teamEvents
			.filter((t) => t.qualPlayed >= MIN_QUALS)
			.map((t) => ({
				value: round(metric === 'total' ? t.oprNp : (t.opr[metric] ?? 0), 2),
				date: t.end,
				order: `${t.event}/${String(t.team).padStart(6, '0')}`,
				item: {
					event: t.event,
					eventName: data.events.get(t.event)?.name ?? t.event,
					team: teamRef(data, t.team)
				}
			}))
	);
}

/** Season-high progressions for alliance scores and team OPR, for 'total' and each component. */
export function recordTimelines(data: SeasonData, alliances: AllianceRow[], teamEvents: TeamEventRow[]) {
	const metrics: Metric[] = ['total', ...data.components.map((c) => c.key)];
	return {
		minQuals: MIN_QUALS,
		metrics: [{ key: 'total', label: 'Total' }, ...data.components],
		matches: Object.fromEntries(metrics.map((m) => [m, matchRecordTimeline(data, alliances, m)])),
		opr: Object.fromEntries(metrics.map((m) => [m, oprRecordTimeline(data, teamEvents, m)]))
	};
}
