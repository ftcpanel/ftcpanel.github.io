import type { Alliance2023Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2023 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2023' }>;

export const info: SeasonInfo = {
	season: 2023,
	name: 'CENTERSTAGE',
	components: COMPONENTS,
	rps: [],
	// RS = mean of 2 win / 1 tie; TB1 / TB2 = mean auto / endgame points (matched 19/20 and 20/20 teams at one
	// 2023 qualifier; the odd one out likely had a DQ).
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['avg auto', 'avg endgame']
};

// Verified on every alliance of one 2023 qualifier: autoPoints + dcPoints + egPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2023['opr'], 'autoPoints' | 'dcPoints' | 'egPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints, endgame: g.egPoints };
}

export function allianceScore(a: Alliance2023Fragment, _opp: Alliance2023Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.penaltyPointsByOpp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto nav', a.autoNavPoints],
			['purple pixel', a.purplePoints],
			['yellow pixel', a.yellowPoints],
			['auto pixels', a.autoPixelPoints],
			['teleop pixels', a.dcPoints - a.mosaicPoints - a.setLinePoints],
			['mosaics', a.mosaicPoints],
			['set lines', a.setLinePoints],
			['drone', a.dronePoints],
			['endgame park', a.egNavPoints]
		],
		tiebreakers: [a.autoPoints, a.egPoints]
	};
}

export function teamStats(s: Stats2023): TeamEventStats {
	return normalize(s, components);
}
