import { describe, expect, it } from 'vitest';
import type { MatchRow } from '../../src/lib/types.ts';
import { localEvents, openDb, storeEvent, upsertEvents } from './db.ts';
import { scopeFiles } from './stats/compute.ts';
import { loadSeason } from './stats/load.ts';

const score = (np: number, auto: number) => ({
	total: np,
	np,
	penaltyByOpp: 0,
	components: { auto, teleop: np - auto - 10, endgame: 10 },
	rp: {},
	breakdown: [],
	tiebreakers: []
});
const team = (number: number, noShow = false) => ({ number, role: 'Solo' as const, surrogate: false, noShow, dq: false });

const match = (id: number, red: number, blue: number): MatchRow => ({
	id,
	level: 'Quals',
	series: 0,
	matchNum: id,
	label: `Q${id}`,
	played: true,
	scheduledAt: null,
	postedAt: `2026-11-07T1${id}:00:00Z`,
	red: { teams: [team(1), team(2, true)], score: score(red, 20) },
	blue: { teams: [team(3), team(4)], score: score(blue, 25) },
	winner: red > blue ? 'red' : 'blue'
});

describe('SQLite store and load', () => {
	it('stores an event, replaces it on refetch, and feeds the stats', () => {
		const db = openDb(':memory:');
		upsertEvents(db, [
			{
				season: 2026,
				code: 'E1',
				name: 'Event One',
				type: 'Qualifier',
				regionCode: 'USTXHO',
				leagueCode: null,
				remote: false,
				start: '2026-11-07',
				end: '2026-11-07',
				ongoing: false,
				finished: true,
				hasMatches: true,
				updatedAt: 'u1'
			}
		]);
		const base = { season: 2026, code: 'E1', updatedAt: 'u1', end: '2026-11-07', fetchedAt: '2026-11-08T00:00:00Z' };
		const teams = [1, 2, 3, 4].map((n) => ({ number: n, name: `Team ${n}`, stats: null }));
		storeEvent(db, { ...base, matches: [match(1, 100, 80)], teams });
		storeEvent(db, { ...base, matches: [match(1, 100, 80), match(2, 60, 120)], teams });

		expect(localEvents(db, 2026).get('E1')).toEqual({ fetchedAt: '2026-11-08T00:00:00Z', fetchedUpdatedAt: 'u1', missingRp: false });
		expect(loadSeason(db, 2026).alliances.every((a) => a.rp !== null)).toBe(true);
		const data = loadSeason(db, 2026);
		expect(data.alliances).toHaveLength(4);
		// No-show teams are left off the alliance.
		expect(data.alliances.find((a) => a.matchId === 1 && a.color === 'red')?.teams).toEqual([1]);

		const files = scopeFiles(data, 'USTXHO') as Record<string, any>;
		expect(files['weekly.json'][0]).toMatchObject({ week: '2026-11-02', matches: 2, events: 1 });
		expect(files['margins.json']).toMatchObject({ matches: 2, redWins: 1, blueWins: 1 });
		expect(files['record-timelines.json'].matches.total.map((s: { value: number }) => s.value)).toEqual([100, 120]);
		// Drill-down rows: one per match, [event, match, date, red, blue, redTotal, blueTotal].
		expect(files['margin-matches.json'].rows).toContainEqual(['E1', 'Q2', '2026-11-07', [1], [3, 4], 60, 120]);
		expect(files['margin-matches.json'].events).toEqual({ E1: 'Event One' });
		expect(files['margins.json'].max).toBe(60);
	});
});

describe('run history', () => {
	it('counts runs, new matches and real failures', async () => {
		const { finishRun, runHistory, startRun } = await import('./db.ts');
		const db = openDb(':memory:');
		const base = { requests: 5, eventsRefreshed: 1, fetchMs: 100, computeMs: 50 };
		finishRun(db, startRun(db, 'quick', '2026-12-15T00:00:00Z'), { ...base, at: '2026-12-15T00:00:01Z', newMatches: 10, error: null });
		finishRun(db, startRun(db, 'quick', '2026-12-15T00:05:00Z'), { ...base, at: '2026-12-15T00:05:01Z', newMatches: 3, error: 'Request budget of 60 used up' });
		finishRun(db, startRun(db, 'full', '2026-12-15T00:10:00Z'), { ...base, at: '2026-12-15T00:30:00Z', newMatches: 0, error: 'boom' });
		expect(runHistory(db, '2026-12-14T00:00:00Z')).toEqual({
			runs: 3,
			failed: 1,
			newMatches: 13,
			requests: 15,
			avgRunMs: 150,
			lastFullRunAt: '2026-12-15T00:30:00Z',
			trackingSince: '2026-12-15T00:00:00Z'
		});
	});
});
