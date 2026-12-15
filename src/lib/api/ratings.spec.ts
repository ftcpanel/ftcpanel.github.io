import { describe, expect, it } from 'vitest';
import { RatingsIndex, topPercent } from './ratings.ts';

const columns = ['team', 'event', 'qualPlayed', 'oprNp', 'rs', 'rpOpr', 'dpr', 'adjDpr', 'ccwm'];
const index = () =>
	new RatingsIndex({
		metrics: ['rs', 'rpOpr', 'dpr', 'adjDpr', 'ccwm'],
		columns,
		events: { A: ['Alpha', 'USTXNO', '2026-11-01'], B: ['Beta', 'USTXNO', '2026-11-08'], C: ['Gamma', 'KZ', '2026-11-08'] },
		rows: [
			[1, 'A', 6, 50, 2, 1.1, 30, -2, 20],
			[1, 'B', 6, 60, 3, null, 25, 1, 35],
			[2, 'A', 6, 40, 1, 0.5, 20, -5, 10],
			[3, 'C', 6, 90, 4, 2.0, 40, 3, 50]
		]
	});

describe('RatingsIndex', () => {
	it('reads a team-event row', () => {
		expect(index().get(1, 'B')).toEqual({ rs: 3, rpOpr: NaN, dpr: 25, adjDpr: 1, ccwm: 35 });
		expect(index().get(1, 'C')).toBeNull();
	});

	it('takes the season best in the right direction, skipping missing values', () => {
		const i = index();
		expect(i.best(1, 'ccwm')).toMatchObject({ value: 35, event: 'B', eventName: 'Beta' });
		expect(i.best(1, 'dpr')).toMatchObject({ value: 25, event: 'B' });
		expect(i.best(1, 'rpOpr')).toMatchObject({ value: 1.1, event: 'A' });
	});

	it('ranks season bests worldwide and within a region or nation', () => {
		const i = index();
		expect(i.rank(3, 'ccwm')).toEqual({ rank: 1, count: 3 });
		expect(i.rank(1, 'ccwm')).toEqual({ rank: 2, count: 3 });
		// Lower DPR is better: team 2 (20) beats team 1 (25) and team 3 (40).
		expect(i.rank(2, 'dpr')).toEqual({ rank: 1, count: 3 });
		expect(i.rank(1, 'ccwm', 'USTXNO')).toEqual({ rank: 1, count: 2 });
		expect(i.rank(1, 'ccwm', 'UnitedStates')).toEqual({ rank: 1, count: 2 });
		expect(i.rank(3, 'ccwm', 'USTXNO')).toBeNull();
	});

	it('skips events with too few quals when asked', () => {
		const i = new RatingsIndex({
			metrics: ['rs', 'rpOpr', 'dpr', 'adjDpr', 'ccwm'],
			columns,
			events: { A: ['Alpha', 'USTXNO', null], B: ['Beta', 'USTXNO', null] },
			rows: [
				[1, 'A', 6, 50, 2, 1, 30, 0, 20],
				[1, 'B', 3, 60, 3, 2, 25, 0, 90],
				[2, 'A', 6, 40, 1, 1, 20, 0, 40]
			]
		});
		expect(i.best(1, 'ccwm')).toMatchObject({ value: 90, event: 'B' });
		expect(i.best(1, 'ccwm', null, 5)).toMatchObject({ value: 20, event: 'A' });
		expect(i.rank(1, 'ccwm', null, 5)).toEqual({ rank: 2, count: 2 });
	});

	it('formats top percent', () => {
		expect(topPercent({ rank: 5, count: 100 })).toBe('top 5.0%');
		expect(topPercent({ rank: 30, count: 100 })).toBe('top 30%');
	});
});
