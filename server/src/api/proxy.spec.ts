import { describe, expect, it } from 'vitest';
import { canonicalJson, docHash } from '../../../src/lib/api/proxyProtocol.ts';
import { CURRENT_SEASON } from '../../../src/lib/seasons/index.ts';
import { OPERATIONS, PAST_SEASON_TTL, ttlFor } from './operations.ts';
import { QueryProxy } from './proxy.ts';

const myTeam = OPERATIONS.get('MyTeam')!;
const vars = (number = 23381, season = CURRENT_SEASON) => JSON.stringify({ number, season });

function setup(respond: (body: { query: string; variables: unknown }) => Response | Promise<Response>) {
	let clock = 1_000_000;
	const calls: { query: string; variables: unknown }[] = [];
	const fetch = (async (_url: string, init: RequestInit) => {
		const body = JSON.parse(String(init.body));
		calls.push(body);
		return respond(body);
	}) as unknown as typeof globalThis.fetch;
	const proxy = new QueryProxy({ userAgent: 'test', fetch, spacingMs: 0, now: () => clock });
	return { proxy, calls, advance: (ms: number) => (clock += ms) };
}

const ok = (data: unknown) => () => new Response(JSON.stringify({ data }), { status: 200 });

describe('QueryProxy', () => {
	it('knows every browser query, and none of the ingest ones', () => {
		expect([...OPERATIONS.keys()].sort()).toEqual(
			[
				'AdvancementFlow',
				'EventLive',
				'EventMatches',
				'EventTeamStats',
				'EventsWindow',
				'Leaderboard',
				'MyTeam',
				'RegionLeagueEvents',
				'SeasonEvents',
				'TeamMatches',
				'TeamScopeRanks',
				'TeamSearch',
				'TeamSeasonEvents'
			].sort()
		);
	});

	it('rejects unknown queries, stale hashes and bad variables without asking FTC Scout', async () => {
		const { proxy, calls } = setup(ok({}));
		expect((await proxy.handle('IngestEvent', 'x', '{}')).status).toBe(404);
		expect((await proxy.handle('MyTeam', 'deadbeef', vars())).status).toBe(409);
		expect((await proxy.handle('MyTeam', myTeam.hash, '[1]')).status).toBe(400);
		expect((await proxy.handle('MyTeam', myTeam.hash, 'not json')).status).toBe(400);
		expect((await proxy.handle('MyTeam', myTeam.hash, '"' + 'a'.repeat(3000) + '"')).status).toBe(400);
		expect(calls).toHaveLength(0);
	});

	it('sends the stored query text, and serves repeats from the cache until they go stale', async () => {
		const { proxy, calls, advance } = setup(ok({ teamByNumber: { number: 23381 } }));
		const first = await proxy.handle('MyTeam', myTeam.hash, vars());
		expect(first.status).toBe(200);
		expect(first.headers['x-cache']).toBe('MISS');
		expect(JSON.parse(first.body)).toEqual({ data: { teamByNumber: { number: 23381 } } });
		expect(calls[0].query).toBe(myTeam.source);

		// Same variables in another key order hit the same entry.
		const again = await proxy.handle('MyTeam', myTeam.hash, JSON.stringify({ season: CURRENT_SEASON, number: 23381 }));
		expect(again.headers['x-cache']).toBe('HIT');
		expect(calls).toHaveLength(1);

		advance(myTeam.ttlMs + 1);
		expect((await proxy.handle('MyTeam', myTeam.hash, vars())).headers['x-cache']).toBe('MISS');
		expect(calls).toHaveLength(2);
	});

	it('sends one upstream request for many simultaneous identical asks', async () => {
		let resolve!: () => void;
		const gate = new Promise<void>((r) => (resolve = r));
		const { proxy, calls } = setup(async () => {
			await gate;
			return new Response(JSON.stringify({ data: { x: 1 } }));
		});
		const all = Promise.all(Array.from({ length: 20 }, () => proxy.handle('MyTeam', myTeam.hash, vars())));
		await new Promise((r) => setTimeout(r, 0));
		resolve();
		const results = await all;
		expect(calls).toHaveLength(1);
		expect(results.every((r) => r.status === 200 && JSON.parse(r.body).data.x === 1)).toBe(true);
		expect(proxy.stats.coalesced).toBe(19);
	});

	it('serves the last good answer when FTC Scout fails, and an error when there is none', async () => {
		let fail = false;
		const { proxy, advance } = setup(() => (fail ? new Response('oops', { status: 502 }) : new Response('{"data":{"x":1}}')));
		await proxy.handle('MyTeam', myTeam.hash, vars());
		fail = true;
		advance(myTeam.ttlMs + 1);
		const stale = await proxy.handle('MyTeam', myTeam.hash, vars());
		expect(stale.status).toBe(200);
		expect(stale.headers['x-cache']).toBe('STALE');
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(1))).status).toBe(502);
	});

	it('pauses every upstream request after a 429, for Retry-After', async () => {
		let limited = true;
		const { proxy, calls, advance } = setup(() =>
			limited ? new Response('', { status: 429, headers: { 'retry-after': '10' } }) : new Response('{"data":{"x":1}}')
		);
		const res = await proxy.handle('MyTeam', myTeam.hash, vars());
		expect(res.status).toBe(503);
		expect(res.headers['retry-after']).toBe('10');
		limited = false;
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(2))).status).toBe(503);
		expect(calls).toHaveLength(1);
		advance(10_001);
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(2))).status).toBe(200);
	});

	it('passes GraphQL errors through without caching them', async () => {
		const { proxy, calls } = setup(() => new Response('{"errors":[{"message":"bad"}]}'));
		const res = await proxy.handle('MyTeam', myTeam.hash, vars());
		expect(res.status).toBe(200);
		expect(JSON.parse(res.body).errors[0].message).toBe('bad');
		await proxy.handle('MyTeam', myTeam.hash, vars());
		expect(calls).toHaveLength(2);
	});

	it('drops the least recently used answers past the size limit', async () => {
		let clock = 0;
		const fetch = (async () => new Response(JSON.stringify({ data: { pad: 'x'.repeat(100) } }))) as unknown as typeof globalThis.fetch;
		const proxy = new QueryProxy({ userAgent: 't', fetch, spacingMs: 0, maxBytes: 300, now: () => clock });
		for (const n of [1, 2, 3]) await proxy.handle('MyTeam', myTeam.hash, vars(n));
		await proxy.handle('MyTeam', myTeam.hash, vars(1)); // touch 1, so 2 is the oldest
		await proxy.handle('MyTeam', myTeam.hash, vars(4));
		expect(proxy.status().entries).toBe(2);
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(1))).headers['x-cache']).toBe('HIT');
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(2))).headers['x-cache']).toBe('MISS');
		clock++;
	});
});

describe('ttlFor', () => {
	it('keeps past seasons much longer', () => {
		expect(ttlFor(myTeam, { season: CURRENT_SEASON })).toBe(myTeam.ttlMs);
		expect(ttlFor(myTeam, { season: CURRENT_SEASON - 1 })).toBe(PAST_SEASON_TTL);
		expect(ttlFor(OPERATIONS.get('TeamSearch')!, { text: 'x' })).toBe(OPERATIONS.get('TeamSearch')!.ttlMs);
	});
});

describe('proxyProtocol', () => {
	it('hashes stably and sorts keys', () => {
		expect(docHash('query A { a }')).toBe(docHash('query A { a }'));
		expect(docHash('query A { a }')).not.toBe(docHash('query A { b }'));
		expect(canonicalJson({ b: 1, a: { d: 2, c: [3, { f: 1, e: 0 }] } })).toBe('{"a":{"c":[3,{"e":0,"f":1}],"d":2},"b":1}');
	});
});

describe('QueryProxy.invalidate', () => {
	it('marks matching answers stale so the next ask refetches, and keeps them as a fallback', async () => {
		let fail = false;
		const { proxy, calls } = setup(() => (fail ? new Response('', { status: 502 }) : new Response('{"data":{"x":1}}')));
		const live = OPERATIONS.get('EventLive')!;
		const ev = JSON.stringify({ season: CURRENT_SEASON, code: 'USTXCMP' });
		await proxy.handle('EventLive', live.hash, ev);
		await proxy.handle('MyTeam', myTeam.hash, vars(23381));
		await proxy.handle('MyTeam', myTeam.hash, vars(5));
		const n = proxy.invalidate((_op, v) => v.code === 'USTXCMP' || v.number === 23381);
		expect(n).toBe(2);
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(5))).headers['x-cache']).toBe('HIT');
		expect((await proxy.handle('MyTeam', myTeam.hash, vars(23381))).headers['x-cache']).toBe('MISS');
		fail = true;
		expect((await proxy.handle('EventLive', live.hash, ev)).headers['x-cache']).toBe('STALE');
		expect(calls).toHaveLength(5);
	});

	it("doesn't store an answer as fresh when a push came in while it was being fetched", async () => {
		let resolve!: () => void;
		const gate = new Promise<void>((r) => (resolve = r));
		const { proxy, calls } = setup(async () => {
			await gate;
			return new Response('{"data":{"x":1}}');
		});
		const first = proxy.handle('MyTeam', myTeam.hash, vars());
		await new Promise((r) => setTimeout(r, 0));
		proxy.invalidate((_op, v) => v.number === 23381);
		resolve();
		expect((await first).status).toBe(200);
		expect((await proxy.handle('MyTeam', myTeam.hash, vars())).headers['x-cache']).toBe('MISS');
		expect(calls).toHaveLength(2);
	});
});
