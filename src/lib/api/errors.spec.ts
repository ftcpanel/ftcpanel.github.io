import { describe, expect, it } from 'vitest';
import { describeFailure, parseRetryAfter, retryDelay } from './errors.ts';

describe('describeFailure', () => {
	it('treats a bare network error as a likely rate limit, and retries it', () => {
		const f = describeFailure({});
		expect(f.kind).toBe('network');
		expect(f.retry).toBe(true);
		expect(f.message).toMatch(/rate limiting/);
		expect(f.hint).toMatch(/about a minute/);
	});

	it('says offline when the device is offline, without retrying', () => {
		const f = describeFailure({ offline: true });
		expect(f.kind).toBe('offline');
		expect(f.retry).toBe(false);
	});

	it('uses Retry-After for 429s', () => {
		const f = describeFailure({ status: 429, retryAfter: 20 });
		expect(f.short).toBe('429 rate limited');
		expect(f.hint).toMatch(/Wait 20 s/);
		expect(describeFailure({ status: 429, retryAfter: 300 }).message).toMatch(/Wait 5 min/);
	});

	it('retries gateway errors but not other HTTP or GraphQL errors', () => {
		expect(describeFailure({ status: 503 }).retry).toBe(true);
		expect(describeFailure({ status: 500 }).retry).toBe(false);
		expect(describeFailure({ status: 400 }).retry).toBe(false);
		const g = describeFailure({ status: 200, graphqlMessage: 'Unknown field' });
		expect(g).toMatchObject({ kind: 'graphql', short: 'Unknown field', retry: false });
	});
});

describe('retryDelay', () => {
	it('backs off twice, then gives up', () => {
		const f = describeFailure({});
		expect([0, 1, 2].map((n) => retryDelay(f, n))).toEqual([2000, 6000, null]);
	});

	it('waits at least Retry-After, capped at 30 s', () => {
		expect(retryDelay(describeFailure({ status: 429, retryAfter: 10 }), 0)).toBe(10_000);
		expect(retryDelay(describeFailure({ status: 429, retryAfter: 120 }), 0)).toBe(30_000);
	});

	it('never retries what is not retryable', () => {
		expect(retryDelay(describeFailure({ status: 400 }), 0)).toBeNull();
	});
});

describe('parseRetryAfter', () => {
	it('reads seconds and HTTP dates', () => {
		expect(parseRetryAfter('30')).toBe(30);
		expect(parseRetryAfter('Mon, 14 Dec 2026 22:00:30 GMT', Date.parse('2026-12-14T22:00:00Z'))).toBe(30);
		expect(parseRetryAfter(null)).toBeNull();
		expect(parseRetryAfter('soon')).toBeNull();
	});
});
