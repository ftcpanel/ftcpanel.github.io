import type { Alliance2024Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2024 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2024' }>;

export const info: SeasonInfo = {
	season: 2024,
	name: 'INTO THE DEEP',
	components: COMPONENTS,
	rps: [],
	// RS = mean of 2 win / 1 tie; TB1 / TB2 = mean auto / ascent points (matched 17/17 teams at one 2024 qualifier).
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['avg auto', 'avg endgame']
};

// Verified on every alliance of one 2024 qualifier: autoPoints + dcPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2024['opr'], 'autoPoints' | 'dcPoints' | 'dcParkPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints - g.dcParkPoints, endgame: g.dcParkPoints };
}

export function allianceScore(a: Alliance2024Fragment, _opp: Alliance2024Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.penaltyPointsByOpp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto park', a.autoParkPoints],
			['auto samples', a.autoSamplePoints],
			['auto specimens', a.autoSpecimenPoints],
			['teleop samples', a.dcSamplePoints],
			['teleop specimens', a.dcSpecimenPoints],
			['ascent', a.dcParkPoints]
		],
		tiebreakers: [a.autoPoints, a.dcParkPoints]
	};
}

export function teamStats(s: Stats2024): TeamEventStats {
	return normalize(s, components);
}
