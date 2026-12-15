import { describe, expect, it } from 'vitest';
import { binHref, inBin, parseBin } from './bins.ts';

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
