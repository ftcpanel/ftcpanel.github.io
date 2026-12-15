import type { Alliance2021Fragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import type { AllianceScore, TeamEventStats } from '#lib/types.ts';
import { COMPONENTS, teamStats as normalize, type Components } from './common.ts';
import type { SeasonInfo } from './types.ts';

type Stats2021 = Extract<TeamStatsFragment, { __typename: 'TeamEventStats2021Trad' | 'TeamEventStats2021Remote' }>;

export const info: SeasonInfo = {
	season: 2021,
	name: 'FREIGHT FRENZY',
	components: COMPONENTS,
	rps: [],
	// Ranked by score: FTC Scout's RS is the sum of the team's qual scores, TB1 / TB2 the sums of auto and
	// endgame points (matched 35/35 teams at one 2021 qualifier). Penalties this season come off the
	// offending alliance's own score, so penaltyByOpp (total - np) is zero or negative.
	winRp: { win: 2, tie: 1 },
	tiebreakers: ['total auto', 'total endgame'],
	scoreRanking: true
};

// Verified on every alliance of one 2021 qualifier: autoPoints + dcPoints + egPoints = totalPointsNp, and the
// breakdown rows below sum to totalPointsNp.
function components(g: Pick<Stats2021['opr'], 'autoPoints' | 'dcPoints' | 'egPoints'>): Components {
	return { auto: g.autoPoints, teleop: g.dcPoints, endgame: g.egPoints };
}

export function allianceScore(a: Alliance2021Fragment, _opp: Alliance2021Fragment): AllianceScore {
	return {
		total: a.totalPoints,
		np: a.totalPointsNp,
		penaltyByOpp: a.totalPoints - a.totalPointsNp,
		components: components(a),
		rp: {},
		breakdown: [
			['auto carousel', a.autoCarouselPoints],
			['auto nav', a.autoNavPoints],
			['auto freight', a.autoFreightPoints],
			['auto bonus', a.autoBonusPoints],
			['alliance hub', a.dcAllianceHubPoints],
			['shared hub', a.dcSharedHubPoints],
			['storage', a.dcStoragePoints],
			['ducks', a.egDuckPoints],
			['hub balanced', a.allianceBalancedPoints],
			['shared unbalanced', a.sharedUnbalancedPoints],
			['park', a.egParkPoints],
			['capping', a.cappingPoints]
		],
		tiebreakers: [a.autoPoints, a.egPoints]
	};
}

export function teamStats(s: Stats2021): TeamEventStats {
	return normalize(s, components);
}
