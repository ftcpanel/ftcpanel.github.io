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

	it('stops every later request after a 429', async () => {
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
		await expect(api.query(doc, {})).rejects.toBeInstanceOf(RateLimited);
		await expect(api.query(doc, {})).rejects.toBeInstanceOf(RateLimited);
		expect(calls).toBe(1);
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
