import { describe, expect, it } from 'vitest';
import { matchRecordTimeline, oprRecordTimeline, progression } from './records.ts';
import type { AllianceRow, SeasonData, TeamEventRow } from './types.ts';

const data = (): SeasonData => ({
	season: 2026,
	components: [
		{ key: 'auto', label: 'Auto' },
		{ key: 'teleop', label: 'Teleop' },
		{ key: 'endgame', label: 'Endgame' }
	],
	alliances: [],
	teamEvents: [],
	events: new Map([
		['E1', { name: 'Event One', region: 'R', start: '2026-11-01', end: '2026-11-01' }],
		['E2', { name: 'Event Two', region: 'R', start: '2026-11-08', end: '2026-11-08' }]
	]),
	teamNames: new Map([
		[1, 'Alpha'],
		[2, 'Bravo'],
		[3, 'Charlie']
	])
});

const alliance = (over: Partial<AllianceRow>): AllianceRow => ({
	event: 'E1',
	matchId: 1,
	color: 'red',
	level: 'Quals',
	label: 'Q1',
	playedAt: '2026-11-01T15:00:00Z',
	teams: [1, 2],
	total: 0,
	np: 0,
	penaltyByOpp: 0,
	components: { auto: 0, teleop: 0, endgame: 0 },
	oppTotal: 0,
	region: 'R',
	rp: {},
	...over
});

describe('progression', () => {
	it('keeps only new highs in date order and lists ties under the current step', () => {
		const steps = progression([
			{ value: 50, date: '2026-11-08', order: 'b', item: { id: 'later-high' } },
			{ value: 40, date: '2026-11-01', order: 'a', item: { id: 'first' } },
			{ value: 30, date: '2026-11-02', order: 'a', item: { id: 'lower' } },
			{ value: 40, date: '2026-11-03', order: 'a', item: { id: 'tie' } }
		]);
		expect(steps.map((s) => [s.id, s.value])).toEqual([
			['first', 40],
			['later-high', 50]
		]);
		expect(steps[0].ties).toEqual([{ id: 'tie', date: '2026-11-03' }]);
	});
});

describe('match record timeline', () => {
	it('tracks the season-high alliance score per component with team names', () => {
		const rows = [
			alliance({ np: 100, components: { auto: 30, teleop: 50, endgame: 20 } }),
			alliance({ matchId: 2, label: 'Q2', playedAt: '2026-11-01T16:00:00Z', teams: [3, 1], np: 90, components: { auto: 31, teleop: 40, endgame: 19 } }),
			alliance({ event: 'E2', label: 'Q1', playedAt: '2026-11-08T15:00:00Z', teams: [2, 3], np: 120, components: { auto: 20, teleop: 80, endgame: 20 } })
		];
		const total = matchRecordTimeline(data(), rows, 'total');
		expect(total.map((s) => [s.value, s.teams.map((t) => t.name), s.eventName])).toEqual([
			[100, ['Alpha', 'Bravo'], 'Event One'],
			[120, ['Bravo', 'Charlie'], 'Event Two']
		]);
		const auto = matchRecordTimeline(data(), rows, 'auto');
		expect(auto.map((s) => [s.value, s.match])).toEqual([
			[30, 'Q1'],
			[31, 'Q2']
		]);
	});
});

describe('OPR record timeline', () => {
	const te = (over: Partial<TeamEventRow>): TeamEventRow => ({
		team: 1,
		event: 'E1',
		end: '2026-11-01',
		region: 'R',
		qualPlayed: 6,
		oprNp: 0,
		opr: { auto: 0, teleop: 0, endgame: 0 },
		rs: null,
		...over
	});

	it('ignores events where the team played too few quals', () => {
		const steps = oprRecordTimeline(
			data(),
			[
				te({ oprNp: 40 }),
				te({ team: 2, oprNp: 90, qualPlayed: 2 }),
				te({ team: 3, event: 'E2', end: '2026-11-08', oprNp: 55 })
			],
			'total'
		);
		expect(steps.map((s) => [s.team.number, s.value, s.date])).toEqual([
			[1, 40, '2026-11-01'],
			[3, 55, '2026-11-08']
		]);
	});
});
