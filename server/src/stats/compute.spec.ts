import { describe, expect, it } from 'vitest';
import { leaders, oprDistribution } from './compute.ts';
import type { AllianceRow, SeasonData, TeamEventRow } from './types.ts';

const data: SeasonData = {
	season: 2026,
	components: [
		{ key: 'auto', label: 'Auto' },
		{ key: 'teleop', label: 'Teleop' },
		{ key: 'endgame', label: 'Endgame' }
	],
	alliances: [],
	teamEvents: [],
	events: new Map([['E1', { name: 'Event One', region: 'R', start: '2026-11-07', end: '2026-11-07' }]]),
	teamNames: new Map([1, 2, 3, 4].map((n) => [n, `Team ${n}`]))
};

const alliance = (matchId: number, color: 'red' | 'blue', teams: number[], penaltyByOpp: number): AllianceRow => ({
	event: 'E1',
	matchId,
	color,
	level: 'Quals',
	label: `Q${matchId}`,
	playedAt: '2026-11-07T15:00:00Z',
	teams,
	total: 50 + penaltyByOpp,
	np: 50,
	penaltyByOpp,
	components: { auto: 10, teleop: 30, endgame: 10 },
	oppTotal: 50,
	region: 'R',
	rp: {}
});

const te = (team: number, oprNp: number, auto: number, qualPlayed = 6): TeamEventRow => ({
	team,
	event: 'E1',
	end: '2026-11-07',
	region: 'R',
	qualPlayed,
	oprNp,
	opr: { auto, teleop: oprNp - auto, endgame: 0 },
	rs: null
});

describe('leaders', () => {
	it('ranks matches by penalty points from both alliances', () => {
		const rows = [alliance(1, 'red', [1, 2], 10), alliance(1, 'blue', [3, 4], 25), alliance(2, 'red', [1, 3], 0), alliance(2, 'blue', [2, 4], 5)];
		const { topPenalties } = leaders(data, rows, []);
		expect(topPenalties.map((m) => m.value)).toEqual([35, 5]);
		// Red was awarded 10 for blue's fouls, so blue committed 10.
		expect(topPenalties[0].blue.committed).toBe(10);
		expect(topPenalties[0].red.committed).toBe(25);
	});

	it('ranks OPR per metric, skipping events with too few quals', () => {
		const { topOprsByMetric } = leaders(data, [], [te(1, 100, 20), te(2, 90, 40), te(3, 200, 90, 2)]);
		expect(topOprsByMetric.total.map((t) => t.team.number)).toEqual([1, 2]);
		expect(topOprsByMetric.auto.map((t) => t.team.number)).toEqual([2, 1]);
	});
});

describe('OPR distribution', () => {
	it('has a histogram and best team for every metric', () => {
		const d = oprDistribution(data, [te(1, 100, 20), te(2, 90, 40)]);
		expect(Object.keys(d.byMetric)).toEqual(['total', 'auto', 'teleop', 'endgame']);
		expect(d.byMetric.auto.best).toMatchObject({ value: 40, team: { number: 2 } });
		expect(d.byWeek).toEqual([expect.objectContaining({ week: '2026-11-02', n: 2, max: 100 })]);
	});
});
