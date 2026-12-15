import type { Alliance2020Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2020 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2020Trad' | 'TeamEventStats2020Remote' }>;

export const info: SeasonInfo = {
	season: 2020,
	name: 'ULTIMATE GOAL',
	components: COMPONENTS,
	rps: [],
	// Ranked by score: FTC Scout's RS is the sum of the team's qual scores, TB1 / TB2 the sums of auto and
	// endgame points (matched 15/15 teams at one traditional 2020 event). FTC Scout's totalPoints
	// carries no penalties this season, so penaltyByOpp is usually 0.
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['total auto', 'total endgame'],
	scoreRanking: true
};

// Verified on every alliance of one 2020 qualifier: autoPoints + dcPoints + egPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2020['opr'], 'autoPoints' | 'dcPoints' | 'egPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints, endgame: g.egPoints };
}

export function allianceScore(a: Alliance2020Fragment, _opp: Alliance2020Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.totalPoints - a.totalPointsNp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto nav', a.autoNavPoints],
			['auto tower', a.autoTowerPoints],
			['auto wobble', a.autoWobblePoints],
			['auto powershots', a.autoPowershotPoints],
			['teleop tower', a.dcPoints],
			['endgame wobble', a.egWobblePoints],
			['endgame powershots', a.egPowershotPoints],
			['wobble rings', a.egWobbleRingPoints]
		],
		tiebreakers: [a.autoPoints, a.egPoints]
	};
}

export function teamStats(s: Stats2020): TeamEventStats {
	return normalize(s, components);
}
