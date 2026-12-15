import type { Alliance2022Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2022 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2022' }>;

export const info: SeasonInfo = {
	season: 2022,
	name: 'POWERPLAY',
	components: COMPONENTS,
	rps: [],
	// RS = mean of 2 win / 1 tie; TB1 / TB2 = mean auto / endgame points (matched 12/12 teams at one 2022 qualifier).
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['avg auto', 'avg endgame']
};

// Verified on every alliance of one 2022 qualifier: autoPoints + dcPoints + egPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2022['opr'], 'autoPoints' | 'dcPoints' | 'egPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints, endgame: g.egPoints };
}

export function allianceScore(a: Alliance2022Fragment, _opp: Alliance2022Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.penaltyPointsByOpp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto nav', a.autoNavPoints],
			['auto cones', a.autoConePoints],
			['teleop cones', a.dcPoints],
			['endgame nav', a.egNavPoints],
			['ownership', a.ownershipPoints],
			['circuit', a.circuitPoints]
		],
		tiebreakers: [a.autoPoints, a.egPoints]
	};
}

export function teamStats(s: Stats2022): TeamEventStats {
	return normalize(s, components);
}
