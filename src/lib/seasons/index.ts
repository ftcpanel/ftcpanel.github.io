import type { MatchFieldsFragment, TeamStatsFragment, TournamentLevel } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, MatchAlliance, MatchRow, TeamEventStats } from '#lib/types.ts';
import * as s2019 from './2019.ts';
import * as s2020 from './2020.ts';
import * as s2021 from './2021.ts';
import * as s2022 from './2022.ts';
import * as s2023 from './2023.ts';
import * as s2024 from './2024.ts';
import * as s2025 from './2025.ts';
import * as s2026 from './2026.ts';
import type { SeasonInfo } from './types.ts';

export type { SeasonInfo } from './types.ts';

export const CURRENT_SEASON = 2026;

const seasons: Record<number, SeasonInfo> = {
	2019: s2019.info,
	2020: s2020.info,
	2021: s2021.info,
	2022: s2022.info,
	2023: s2023.info,
	2024: s2024.info,
	2025: s2025.info,
	2026: s2026.info
};

/** Every season with an adapter, newest first: all the seasons FTC Scout has data for. */
export const SEASONS: number[] = Object.keys(seasons)
	.map(Number)
	.sort((a, b) => b - a);

export function seasonInfo(season: number): SeasonInfo {
	const info = seasons[season];
	if (!info) throw new Error(`Season ${season} is not supported`);
	return info;
}

export function isSupportedSeason(season: number): boolean {
	return season in seasons;
}

export function normalizeStats(stats: TeamStatsFragment | null): TeamEventStats | null {
	switch (stats?.__typename) {
		case 'TeamEventStats2019':
			return s2019.teamStats(stats);
		case 'TeamEventStats2020Trad':
		case 'TeamEventStats2020Remote':
			return s2020.teamStats(stats);
		case 'TeamEventStats2021Trad':
		case 'TeamEventStats2021Remote':
			return s2021.teamStats(stats);
		case 'TeamEventStats2022':
			return s2022.teamStats(stats);
		case 'TeamEventStats2023':
			return s2023.teamStats(stats);
		case 'TeamEventStats2024':
			return s2024.teamStats(stats);
		case 'TeamEventStats2025':
			return s2025.teamStats(stats);
		case 'TeamEventStats2026':
			return s2026.teamStats(stats);
		default:
			return null;
	}
}

type Scores = NonNullable<MatchFieldsFragment['scores']>;

/**
 * Both alliances' normalized scores. Remote matches (2020, 2021) have one team and no opponent, so
 * they come back null and show as scoreless; their event stats still normalize.
 */
function allianceScores(s: Scores): { red: AllianceScore; blue: AllianceScore } | null {
	const pair = <A>(fn: (a: A, opp: A) => AllianceScore, x: { red: A; blue: A }) => ({ red: fn(x.red, x.blue), blue: fn(x.blue, x.red) });
	switch (s.__typename) {
		case 'MatchScores2019':
			return pair(s2019.allianceScore, s);
		case 'MatchScores2020Trad':
			return pair(s2020.allianceScore, s);
		case 'MatchScores2021Trad':
			return pair(s2021.allianceScore, s);
		case 'MatchScores2022':
			return pair(s2022.allianceScore, s);
		case 'MatchScores2023':
			return pair(s2023.allianceScore, s);
		case 'MatchScores2024':
			return pair(s2024.allianceScore, s);
		case 'MatchScores2025':
			return pair(s2025.allianceScore, s);
		case 'MatchScores2026':
			return pair(s2026.allianceScore, s);
		default:
			return null;
	}
}

const levelOrder: Record<TournamentLevel, number> = { Quals: 0, Semis: 1, DoubleElim: 1, Finals: 2 };

/** Play order: quals, then playoffs (semis / double-elim), then finals. */
export function compareMatches(a: MatchRow, b: MatchRow): number {
	return (
		levelOrder[a.level] - levelOrder[b.level] || a.series - b.series || a.matchNum - b.matchNum
	);
}

export function normalizeMatch(m: MatchFieldsFragment): MatchRow {
	const alliance = (color: 'Red' | 'Blue'): MatchAlliance => ({
		teams: m.teams
			.filter((t) => t.alliance === color)
			.sort((a, b) => a.station.localeCompare(b.station))
			.map((t) => ({ number: t.teamNumber, role: t.allianceRole, surrogate: t.surrogate, noShow: t.noShow, dq: t.dq })),
		score: null
	});
	const red = alliance('Red');
	const blue = alliance('Blue');
	const scores = m.hasBeenPlayed && m.scores ? allianceScores(m.scores) : null;
	if (scores) {
		red.score = scores.red;
		blue.score = scores.blue;
	}
	let winner: MatchRow['winner'] = null;
	if (red.score && blue.score) {
		winner =
			red.score.total > blue.score.total ? 'red' : red.score.total < blue.score.total ? 'blue' : 'tie';
	}
	return {
		id: m.id,
		level: m.tournamentLevel,
		series: m.series,
		matchNum: m.matchNum,
		label: m.description.replace('-', '') || `#${m.id}`,
		played: m.hasBeenPlayed,
		scheduledAt: m.scheduledStartTime,
		postedAt: m.postResultTime,
		red,
		blue,
		winner
	};
}
