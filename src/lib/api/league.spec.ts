import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchLeagueBoard, latestLeagueEvent, type TeamEvent } from './league.ts';

const group = (totalPointsNp: number) => ({
	totalPointsNp,
	autoPoints: 0,
	dcPoints: 0,
	dcParkPoints: 0,
	swarmRp: 0,
	pollinator1Rp: 0,
	pollinator2Rp: 0
});

const stats = (opr: number, played: number) => ({
	__typename: 'TeamEventStats2026',
	rank: 1,
	rp: 0,
	tb1: 0,
	tb2: 0,
	wins: played,
	losses: 0,
	ties: 0,
	dqs: 0,
	qualMatchesPlayed: played,
	opr: group(opr),
	avg: group(opr),
	max: { totalPointsNp: opr }
});

const team = (teamNumber: number, s: ReturnType<typeof stats> | null) => ({
	teamNumber,
	team: { name: `Team ${teamNumber}`, location: { city: 'Dallas', state: 'TX', country: 'USA' } },
	stats: s
});

// Team 23381 in NTX U-League, 2026: Meet #1 in the PM session (its best), Meet #2 in the AM session
// (its latest), Meet #3 and the tournament not played yet.
const ownEvents = [
	{ eventCode: 'USTXNONUPMM1', event: { name: 'NTX U-League Meet #1 PM Session', type: 'LeagueMeet', start: '2026-11-21' }, stats: { __typename: 'TeamEventStats2026', qualMatchesPlayed: 5 } },
	{ eventCode: 'USTXNONUPMM3', event: { name: 'NTX U-League Meet #3 PM Session', type: 'LeagueMeet', start: '2027-01-09' }, stats: null },
	{ eventCode: 'USTXNONULT', event: { name: 'NTX U-League Tournament', type: 'LeagueTournament', start: '2027-02-06' }, stats: null },
	{ eventCode: 'USTXNONUAMM2', event: { name: 'NTX U-League Meet #2 AM Session', type: 'LeagueMeet', start: '2026-12-12' }, stats: { __typename: 'TeamEventStats2026', qualMatchesPlayed: 6 } }
];

const toTeamEvents = (list: typeof ownEvents): TeamEvent[] =>
	list.map((e) => ({
		code: e.eventCode,
		name: e.event.name,
		type: e.event.type as TeamEvent['type'],
		start: e.event.start,
		played: e.stats?.qualMatchesPlayed ?? 0
	}));

describe('latestLeagueEvent', () => {
	it('picks the latest played league event, even in another league session', () => {
		expect(latestLeagueEvent(toTeamEvents(ownEvents))?.code).toBe('USTXNONUAMM2');
	});

	it('skips unplayed and non-league events', () => {
		const events: TeamEvent[] = [
			{ code: 'A', name: 'A', type: 'LeagueMeet', start: '2026-11-01', played: 5 },
			{ code: 'Q', name: 'Q', type: 'Qualifier', start: '2026-12-01', played: 6 },
			{ code: 'B', name: 'B', type: 'LeagueMeet', start: '2027-01-01', played: 0 }
		];
		expect(latestLeagueEvent(events)?.code).toBe('A');
		expect(latestLeagueEvent([])).toBeNull();
	});
});

describe('fetchLeagueBoard', () => {
	afterEach(() => vi.unstubAllGlobals());

	function stubApi(teamEvents: unknown) {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (_url: string, init: { body: string }) => {
				const { query, variables } = JSON.parse(init.body) as { query: string; variables: Record<string, unknown> };
				let data: unknown;
				if (query.includes('query RegionLeagueEvents')) {
					data = {
						meets: [
							{ code: 'USTXNONUPMM1', name: 'NTX U-League Meet #1 PM Session', leagueCode: 'NUPM', start: '2026-11-21' },
							{ code: 'USTXNONUPMM2', name: 'NTX U-League Meet #2 PM Session', leagueCode: 'NUPM', start: '2026-12-12' },
							{ code: 'USTXNONUAMM2', name: 'NTX U-League Meet #2 AM Session', leagueCode: 'NUAM', start: '2026-12-12' }
						],
						tournaments: []
					};
				} else if (query.includes('query EventTeamStats')) {
					const code = variables.code as string;
					const teams =
						code === 'USTXNONUPMM1'
							? [team(23381, stats(99.9, 5)), team(11111, stats(50, 5))]
							: code === 'USTXNONUPMM2'
								? [team(11111, stats(60, 5))]
								: [];
					data = { eventByCode: { code, name: code, teams } };
				} else if (query.includes('query TeamSeasonEvents')) {
					if (teamEvents instanceof Error) return new Response('', { status: 500 });
					data = { teamByNumber: { events: variables.number === 23381 ? teamEvents : [] } };
				}
				return new Response(JSON.stringify({ data }));
			})
		);
	}

	it('colors a team red when its latest meet was in another league session (23381 in NUPM)', async () => {
		stubApi(ownEvents);
		const { rows } = await fetchLeagueBoard(2026, 'USTXNO' as never, 'NUPM');
		const row = rows.find((r) => r.team === 23381)!;
		expect(row.event.code).toBe('USTXNONUPMM1');
		expect(row.latest.code).toBe('USTXNONUAMM2');
		expect(row.bestIsLatest).toBe(false);
		// A team whose events are all in this league is unaffected.
		expect(rows.find((r) => r.team === 11111)).toMatchObject({ bestIsLatest: true, latest: { code: 'USTXNONUPMM2' } });
	});

	it("falls back to the team's latest event in this league if its own events can't be fetched", async () => {
		stubApi(new Error());
		const { rows } = await fetchLeagueBoard(2026, 'USTXNO' as never, 'NUPM');
		expect(rows.find((r) => r.team === 23381)).toMatchObject({ bestIsLatest: true, latest: { code: 'USTXNONUPMM1' } });
	});
});
