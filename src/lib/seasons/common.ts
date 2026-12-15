// Shared pieces of the season adapters. Every season maps to the same three components
// (auto / teleop / endgame) so the site's tables, charts and the stats backend work across games.

import type { TeamEventStats } from '#lib/types.ts';
import type { ComponentInfo } from './types.ts';

export const COMPONENTS: ComponentInfo[] = [
	{ key: 'auto', label: 'auto', short: 'A' },
	{ key: 'teleop', label: 'teleop', short: 'T' },
	{ key: 'endgame', label: 'endgame', short: 'E' }
];

export type Components = { auto: number; teleop: number; endgame: number };

/** The season-independent parts of FTC Scout's TeamEventStats20XX types. */
interface RawStats<G> {
	rank: number;
	rp: number;
	tb1: number;
	tb2?: number;
	wins?: number;
	losses?: number;
	ties?: number;
	qualMatchesPlayed: number;
	opr: G;
	avg: G;
	max: { totalPointsNp: number };
}

/**
 * Normalizes one team's event stats. Remote events (2020, 2021) have no win/loss record, so those
 * read 0; 2019 has a single tiebreaker, so tb2 reads 0.
 */
export function teamStats<G extends { totalPointsNp: number }>(
	s: RawStats<G>,
	components: (g: G) => Components,
	rpRate: (g: G) => Record<string, number> = () => ({})
): TeamEventStats {
	return {
		rank: s.rank,
		rs: s.rp,
		tb1: s.tb1,
		tb2: s.tb2 ?? 0,
		wins: s.wins ?? 0,
		losses: s.losses ?? 0,
		ties: s.ties ?? 0,
		played: s.qualMatchesPlayed,
		oprNp: s.opr.totalPointsNp,
		opr: components(s.opr),
		avgNp: s.avg.totalPointsNp,
		avg: components(s.avg),
		maxNp: s.max.totalPointsNp,
		rpRate: rpRate(s.avg)
	};
}
