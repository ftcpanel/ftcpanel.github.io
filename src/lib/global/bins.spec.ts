import { describe, expect, it } from 'vitest';
import { binHref, inBin, parseBin, teamSpot } from './bins.ts';

describe('histogram drill-down links', () => {
	it('round-trips through the URL', () => {
		const href = binHref({ kind: 'opr', scope: 'USMI', metric: 'auto', from: 12.5, width: 0.5 });
		expect(parseBin(new URL(href, 'https://x').searchParams)).toEqual({ kind: 'opr', scope: 'USMI', metric: 'auto', from: 12.5, width: 0.5 });
	});

	it('rejects links without a bar', () => {
		expect(parseBin(new URLSearchParams('h=opr'))).toBeNull();
		expect(parseBin(new URLSearchParams('h=nope&from=0&w=10'))).toBeNull();
	});

	it('bins like the backend: [from, from + width)', () => {
		const bin = { from: 30, width: 10 };
		expect(inBin(30, bin)).toBe(true);
		expect(inBin(39.99, bin)).toBe(true);
		expect(inBin(40, bin)).toBe(false);
		expect(inBin(-0.5, { from: -0.5, width: 0.5 })).toBe(true);
		expect(inBin(0.7, { from: 0.5, width: 0.5 })).toBe(true);
	});
});

describe('teamSpot', () => {
	const file = {
		metrics: ['total', 'auto'],
		events: { A: 'Meet A', B: 'Meet B' },
		rows: [
			[1, 'one', [90, 'A'], [20, 'A']],
			[2, 'two', [120, 'B'], null],
			[3, 'three', [60, 'A'], [30, 'B']]
		] as [number, string, ...([number, string] | null)[]][]
	};

	it('finds the value, event and rank for a metric', () => {
		expect(teamSpot(file, 1)).toEqual({ value: 90, event: 'A', eventName: 'Meet A', rank: 2, of: 3 });
		expect(teamSpot(file, 3, 'auto')).toEqual({ value: 30, event: 'B', eventName: 'Meet B', rank: 1, of: 2 });
	});

	it('is null for teams or metrics without a value', () => {
		expect(teamSpot(file, 2, 'auto')).toBeNull();
		expect(teamSpot(file, 99)).toBeNull();
		expect(teamSpot(file, 1, 'endgame')).toBeNull();
	});
});
