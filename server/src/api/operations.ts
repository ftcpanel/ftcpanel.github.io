// The queries the proxy will run for browsers: exactly the site's own FTC Scout queries, by name, with
// how long an answer stays fresh in the shared cache.

import type { TypedDocumentString } from '../../../src/lib/api/gql/graphql.ts';
import {
	AdvancementFlowQuery,
	EventLiveQuery,
	EventMatchesQuery,
	EventTeamStatsQuery,
	EventsWindowQuery,
	LeaderboardQuery,
	MyTeamQuery,
	RegionLeagueEventsQuery,
	SeasonEventsQuery,
	TeamMatchesQuery,
	TeamScopeRanksQuery,
	TeamSearchQuery,
	TeamSeasonEventsQuery
} from '../../../src/lib/api/queries.ts';
import { docHash, operationName } from '../../../src/lib/api/proxyProtocol.ts';
import { CURRENT_SEASON } from '../../../src/lib/seasons/index.ts';

const SEC = 1000;
const MIN = 60 * SEC;
const HOUR = 60 * MIN;

/** Answers about a finished season barely change. */
export const PAST_SEASON_TTL = 6 * HOUR;

export interface Operation {
	name: string;
	source: string;
	hash: string;
	/** Fresh for this long in the current season. */
	ttlMs: number;
}

// Fresh times for the current season. A live event refreshes fastest; lists of events and search
// results barely move during a day.
const TTL: [TypedDocumentString<unknown, never>, number][] = [
	[EventLiveQuery, 15 * SEC],
	[EventMatchesQuery, 1 * MIN],
	[EventTeamStatsQuery, 2 * MIN],
	[TeamMatchesQuery, 2 * MIN],
	[MyTeamQuery, 2 * MIN],
	[TeamScopeRanksQuery, 5 * MIN],
	[TeamSeasonEventsQuery, 2 * MIN],
	[LeaderboardQuery, 5 * MIN],
	[RegionLeagueEventsQuery, 10 * MIN],
	[AdvancementFlowQuery, 10 * MIN],
	[EventsWindowQuery, 10 * MIN],
	[SeasonEventsQuery, 10 * MIN],
	[TeamSearchQuery, 1 * HOUR]
] as never;

export const OPERATIONS: ReadonlyMap<string, Operation> = new Map(
	TTL.map(([doc, ttlMs]) => {
		const source = doc.toString();
		const name = operationName(source);
		return [name, { name, source, hash: docHash(source), ttlMs }];
	})
);

/** How long this answer stays fresh: past seasons (a `season` variable below the current one) much longer. */
export function ttlFor(op: Operation, variables: Record<string, unknown>): number {
	const season = variables.season;
	return typeof season === 'number' && season < CURRENT_SEASON ? Math.max(op.ttlMs, PAST_SEASON_TTL) : op.ttlMs;
}
