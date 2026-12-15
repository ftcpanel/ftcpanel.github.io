import { describe, expect, it } from 'vitest';
import { histogram, niceWidth, quantile, weekStart } from './math.ts';

describe('math', () => {
	it('interpolates quantiles', () => {
		expect(quantile([0, 10, 20, 30], 0.5)).toBe(15);
		expect(quantile([5], 0.9)).toBe(5);
		expect(quantile([], 0.5)).toBeNaN();
	});
	it('bins values into fixed-width buckets, keeping empty middle bins', () => {
		expect(histogram([1, 9, 31, -2], 10)).toEqual([
			{ from: -10, count: 1 },
			{ from: 0, count: 2 },
			{ from: 10, count: 0 },
			{ from: 20, count: 0 },
			{ from: 30, count: 1 }
		]);
	});
	it('maps dates to the Monday of their week', () => {
		expect(weekStart('2026-12-14')).toBe('2026-12-14'); // Monday
		expect(weekStart('2026-12-20T23:00:00Z')).toBe('2026-12-14'); // Sunday
		expect(weekStart('2026-12-12T15:00:00Z')).toBe('2026-12-07'); // Saturday
	});
	it('picks round bin widths', () => {
		expect(niceWidth(Array.from({ length: 100 }, (_, i) => i * 2))).toBe(10);
		expect(niceWidth([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe(0.5);
		expect(niceWidth([])).toBe(1);
	});
});
