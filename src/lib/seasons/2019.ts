import type { Alliance2019Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2019 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2019' }>;

export const info: SeasonInfo = {
	season: 2019,
	name: 'SKYSTONE',
	components: COMPONENTS,
	rps: [],
	// RS = mean of 2 win / 1 tie over quals (matched FTC Scout for 28/28 teams at one 2019 qualifier).
	// TB = mean losing-alliance score; FTC Scout drops each team's lowest one, which live standings don't.
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['avg losing score']
};

// Verified on every alliance of one 2019 qualifier: autoPoints + dcPoints + egPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2019['opr'], 'autoPoints' | 'dcPoints' | 'egPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints, endgame: g.egPoints };
}

export function allianceScore(a: Alliance2019Fragment, opp: Alliance2019Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.penaltyPointsByOpp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto nav', a.autoNavPoints],
			['repositioning', a.autoRepositioningPoints],
			['auto delivery', a.autoDeliveryPoints],
			['auto placement', a.autoPlacementPoints],
			['teleop delivery', a.dcDeliveryPoints],
			['teleop placement', a.dcPlacementPoints],
			['skyscraper bonus', a.skyscraperBonusPoints],
			['capping', a.cappingPoints],
			['park', a.egParkPoints],
			['foundation moved', a.egFoundationMovedPoints]
		],
		tiebreakers: [Math.min(a.totalPoints, opp.totalPoints)]
	};
}

export function teamStats(s: Stats2019): TeamEventStats {
	return normalize(s, components);
}
