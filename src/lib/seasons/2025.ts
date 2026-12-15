import type { Alliance2025Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2025 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2025' }>;

export const info: SeasonInfo = {
	season: 2025,
	name: 'DECODE',
	components: COMPONENTS,
	rps: [
		{ key: 'movementRp', label: 'Movement' },
		{ key: 'goalRp', label: 'Goal' },
		{ key: 'patternRp', label: 'Pattern' }
	],
	// RS = mean of 3 win / 1 tie + bonus RPs; TB1 = mean no-penalty score, TB2 = mean base points (matched
	// 19/19 teams at one 2025 qualifier). dcBasePoints already includes dcBaseBonus.
	winRp: { win: 3, tie: 1 },
	tiebreakers: ['avg score (no penalties)', 'avg endgame']
};

// Verified on every alliance of one 2025 qualifier: autoPoints + dcPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2025['opr'], 'autoPoints' | 'dcPoints' | 'dcBasePoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints - g.dcBasePoints, endgame: g.dcBasePoints };
}

export function allianceScore(a: Alliance2025Fragment, _opp: Alliance2025Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.penaltyPointsByOpp,
		components: components(a),
		rp: { movementRp: a.movementRp, goalRp: a.goalRp, patternRp: a.patternRp },
		breakdown: [
			['auto leave', a.autoLeavePoints],
			['auto artifacts', a.autoArtifactPoints],
			['auto pattern', a.autoPatternPoints],
			['teleop artifacts', a.dcArtifactPoints],
			['teleop pattern', a.dcPatternPoints],
			['depot', a.dcDepotPoints],
			['base', a.dcBasePoints]
		],
		tiebreakers: [a.totalPointsNp, a.dcBasePoints]
	};
}

export function teamStats(s: Stats2025): TeamEventStats {
	return normalize(s, components, (g) => ({ movementRp: g.movementRp, goalRp: g.goalRp, patternRp: g.patternRp }));
}
