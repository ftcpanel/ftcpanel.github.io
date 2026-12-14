// League leaderboard: FTC Scout has no league rankings, so a league's teams are ranked by their best
// no-penalty OPR across the league's meets and tournament this season. Shared by the team page's
// "Where you stand" League card and the Teams leaderboard's League scope (same query key).

import type { EventType, RegionOption } from '#lib/api/gql/graphql.ts';
import { query } from '#lib/api/client.ts';
import { EventTeamStatsQuery, RegionLeagueEventsQuery, TeamSeasonEventsQuery } from '#lib/api/queries.ts';
import { place } from '#lib/format.ts';
import { leagueName } from '#lib/model/advancement.ts';
import { normalizeStats } from '#lib/seasons/index.ts';
import type { TeamEventStats } from '#lib/types.ts';

export interface LeagueInfo {
	code: string;
	name: string;
}

export interface LeagueEntry {
	team: number;
	name: string;
	location: string;
	/** Stats at the team's best league event (by OPR). */
	stats: TeamEventStats;
	event: { season: number; code: string; name: string };
	/**
	 * The team's most recent league event with matches played (latest start date), in any league: a
	 * team may play a meet in a sibling session (e.g. AM instead of PM).
	 */
	latest: { season: number; code: string; name: string };
	/** True when the best OPR came at that latest event (the team is at its peak now). */
	bestIsLatest: boolean;
}

/** The leagues in a region this season, by name. */
export async function fetchLeagues(season: number, region: RegionOption, signal?: AbortSignal): Promise<LeagueInfo[]> {
	const all = await query(RegionLeagueEventsQuery, { season, region }, signal);
	const names = new Map<string, string[]>();
	for (const e of [...all.tournaments, ...all.meets]) {
		if (!e.leagueCode) continue;
		names.set(e.leagueCode, [...(names.get(e.leagueCode) ?? []), e.name]);
	}
	return [...names]
		.map(([code, n]) => ({ code, name: leagueName(code, n) }))
		.sort((a, b) => a.name.localeCompare(b.name));
}

/** A league's teams with results, best OPR first. */
export async function fetchLeagueBoard(
	season: number,
	region: RegionOption,
	league: string,
	signal?: AbortSignal
): Promise<{ league: LeagueInfo; rows: LeagueEntry[] }> {
	const all = await query(RegionLeagueEventsQuery, { season, region }, signal);
	const events = [...all.tournaments, ...all.meets].filter((e) => e.leagueCode === league);
	const start = new Map(events.map((e) => [e.code, String(e.start)]));
	const best = new Map<number, Omit<LeagueEntry, 'latest' | 'bestIsLatest'> & { start: string }>();
	const latest = new Map<number, { season: number; code: string; name: string; start: string }>();
	for (const res of await Promise.all(events.map((e) => query(EventTeamStatsQuery, { season, code: e.code }, signal)))) {
		const ev = res.eventByCode;
		if (!ev) continue;
		const evStart = start.get(ev.code) ?? '';
		for (const t of ev.teams) {
			const stats = normalizeStats(t.stats);
			if (!stats || stats.played === 0 || Number.isNaN(stats.oprNp)) continue;
			const last = latest.get(t.teamNumber);
			if (!last || isLater(evStart, ev.code, last.start, last.code))
				latest.set(t.teamNumber, { season, code: ev.code, name: ev.name, start: evStart });
			const prev = best.get(t.teamNumber);
			// On an exact OPR tie the later event wins, so a team that matched its best at its latest
			// event counts as at its peak (green) rather than "scored lower" there (red).
			if (prev && prev.stats.oprNp > stats.oprNp) continue;
			if (prev && prev.stats.oprNp === stats.oprNp && !isLater(evStart, ev.code, prev.start, prev.event.code)) continue;
			best.set(t.teamNumber, {
				team: t.teamNumber,
				name: t.team.name,
				location: place(t.team.location),
				stats,
				event: { season, code: ev.code, name: ev.name },
				start: evStart
			});
		}
	}
	// Each team's own event list catches meets it played in another league session. If that lookup
	// fails, fall back to its latest event in this league.
	const teams = [...best.values()];
	const own = await Promise.allSettled(
		teams.map((r) => query(TeamSeasonEventsQuery, { number: r.team, season }, signal))
	);
	signal?.throwIfAborted();
	const rows = teams.map(({ start: _s, ...r }, i): LeagueEntry => {
		const res = own[i];
		const events =
			res.status === 'fulfilled'
				? (res.value.teamByNumber?.events ?? []).map((e) => ({
						code: e.eventCode,
						name: e.event.name,
						type: e.event.type,
						start: String(e.event.start),
						played: e.stats?.__typename === 'TeamEventStats2026' ? e.stats.qualMatchesPlayed : 0
					}))
				: [];
		const inLeague = latest.get(r.team)!;
		const found = latestLeagueEvent(events);
		const last = found && isLater(found.start, found.code, inLeague.start, inLeague.code) ? found : inLeague;
		const lastEvent = { season, code: last.code, name: last.name };
		return { ...r, latest: lastEvent, bestIsLatest: lastEvent.code === r.event.code };
	});
	return {
		league: { code: league, name: leagueName(league, events.map((e) => e.name)) },
		rows: rows.sort((a, b) => b.stats.oprNp - a.stats.oprNp || a.team - b.team)
	};
}

export interface TeamEvent {
	code: string;
	name: string;
	type: EventType;
	start: string;
	/** Qualification matches played (0 for events not played yet). */
	played: number;
}

/** A team's most recent league meet or tournament with matches played, in any league; null if none. */
export function latestLeagueEvent(events: TeamEvent[]): TeamEvent | null {
	let last: TeamEvent | null = null;
	for (const e of events) {
		if (e.played <= 0 || (e.type !== 'LeagueMeet' && e.type !== 'LeagueTournament')) continue;
		if (!last || isLater(e.start, e.code, last.start, last.code)) last = e;
	}
	return last;
}

/** Whether an event comes after another. ISO dates compare as strings; same-day ties fall back to the code. */
function isLater(start: string, code: string, otherStart: string, otherCode: string): boolean {
	return start > otherStart || (start === otherStart && code > otherCode);
}

/** Query options shared by every caller, so the league is fetched once per tab. */
export const leagueBoardOptions = (season: number, region: RegionOption | null, league: string | null) => ({
	queryKey: ['leagueBoard', season, region, league],
	queryFn: ({ signal }: { signal: AbortSignal }) => fetchLeagueBoard(season, region!, league!, signal),
	enabled: region !== null && league !== null,
	staleTime: 10 * 60_000
});

/** Rank among the league's teams (ties share the higher rank), or null if the team has no results. */
export function leagueRank(rows: LeagueEntry[], team: number): { rank: number; count: number } | null {
	const mine = rows.find((r) => r.team === team);
	if (!mine) return null;
	return { rank: rows.filter((r) => r.stats.oprNp > mine.stats.oprNp).length + 1, count: rows.length };
}
