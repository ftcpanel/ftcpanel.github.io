import { describe, expect, it } from 'vitest';
import { BudgetExhausted, FtcScout, RateLimited } from './ftcscout.ts';

const doc = { toString: () => 'query { x }' } as never;
const ok = () => new Response(JSON.stringify({ data: { x: 1 } }), { status: 200 });

describe('FtcScout client', () => {
	it('never runs more requests at once than its concurrency', async () => {
		let inFlight = 0;
		let peak = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 2,
			spacingMs: 0,
			budget: 100,
			fetch: async () => {
				peak = Math.max(peak, ++inFlight);
				await new Promise((r) => setTimeout(r, 5));
				inFlight--;
				return ok();
			}
		});
		await Promise.all(Array.from({ length: 8 }, () => api.query(doc, {})));
		expect(peak).toBe(2);
		expect(api.requests).toBe(8);
	});

	it('stops at the first 429 when no retries are allowed, and fails queued requests at once', async () => {
		let calls = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 1,
			spacingMs: 0,
			budget: 100,
			fetch: async () => {
				calls++;
				return new Response('', { status: 429, headers: { 'retry-after': '60' } });
			}
		});
		const results = await Promise.allSettled(Array.from({ length: 5 }, () => api.query(doc, {})));
		expect(results.every((r) => r.status === 'rejected' && r.reason instanceof RateLimited)).toBe(true);
		expect(calls).toBe(1);
		expect(api.isStopped).toBe(true);
	});

	it('waits out Retry-After, slows down and keeps going', async () => {
		const waits: number[] = [];
		let calls = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 1,
			spacingMs: 1000,
			budget: 100,
			rateLimitRetries: 3,
			sleep: async (ms) => void waits.push(ms),
			fetch: async () => (++calls === 2 ? new Response('', { status: 429, headers: { 'retry-after': '40' } }) : ok())
		});
		expect(await api.query(doc, {})).toEqual({ x: 1 });
		expect(await api.query(doc, {})).toEqual({ x: 1 });
		expect(calls).toBe(3);
		expect(api.rateLimits).toBe(1);
		expect(waits).toContain(40_000);
	});

	it('backs off 15 s, 30 s, 60 s without Retry-After and gives up after the allowed 429s in a row', async () => {
		const backoffs: number[] = [];
		let calls = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 1,
			spacingMs: 0,
			budget: 100,
			rateLimitRetries: 3,
			sleep: async () => {},
			onRateLimit: ({ waitMs }) => backoffs.push(waitMs),
			fetch: async () => {
				calls++;
				return new Response('', { status: 429 });
			}
		});
		await expect(api.query(doc, {})).rejects.toBeInstanceOf(RateLimited);
		expect(backoffs).toEqual([15_000, 30_000, 60_000]);
		expect(calls).toBe(4);
		await expect(api.query(doc, {})).rejects.toBeInstanceOf(RateLimited);
		expect(calls).toBe(4);
	});

	it('resets the 429 count after a success', async () => {
		let calls = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 1,
			spacingMs: 0,
			budget: 100,
			rateLimitRetries: 1,
			sleep: async () => {},
			// 429, ok, 429, ok: never two in a row, so it never gives up.
			fetch: async () => (++calls % 2 === 1 ? new Response('', { status: 429 }) : ok())
		});
		for (let i = 0; i < 3; i++) expect(await api.query(doc, {})).toEqual({ x: 1 });
		expect(api.rateLimits).toBe(3);
	});

	it('enforces the request budget', async () => {
		const api = new FtcScout({ userAgent: 't', concurrency: 1, spacingMs: 0, budget: 1, fetch: async () => ok() });
		await api.query(doc, {});
		await expect(api.query(doc, {})).rejects.toBeInstanceOf(BudgetExhausted);
	});

	it('retries a 5xx once', async () => {
		let calls = 0;
		const api = new FtcScout({
			userAgent: 't',
			concurrency: 1,
			spacingMs: 0,
			budget: 10,
			retryDelayMs: 1,
			fetch: async () => (++calls === 1 ? new Response('', { status: 502 }) : ok())
		});
		expect(await api.query(doc, {})).toEqual({ x: 1 });
		expect(calls).toBe(2);
	});
});
