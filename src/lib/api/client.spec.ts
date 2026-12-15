import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FTCSCOUT_HOST, PROXY_COOLDOWN_MS, PROXY_HOST, query, resetProxyState } from './client.ts';
import { TeamSearchQuery } from './queries.ts';

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;

function mockFetch(handler: Handler) {
	const calls: string[] = [];
	vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
		calls.push(new URL(url).host);
		return handler(url, init);
	});
	return calls;
}

const data = { teamsSearch: [{ number: 23381, name: 'the marksmen', location: null }] };
const ok = () => new Response(JSON.stringify({ data }));

beforeEach(() => resetProxyState());
afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

describe('query() via the server', () => {
	it('asks the server first, with the query name, hash and sorted variables', async () => {
		let asked = '';
		const calls = mockFetch((url) => ((asked = url), ok()));
		expect(await query(TeamSearchQuery, { text: '23381' })).toEqual(data);
		expect(calls).toEqual([PROXY_HOST]);
		expect(asked).toMatch(/\/api\/v1\/q\/TeamSearch\?h=[0-9a-f]{8}&v=%7B%22text%22%3A%2223381%22%7D$/);
	});

	it('falls back to FTC Scout when the server is down, and skips the server for a while', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		const calls = mockFetch((url) => {
			if (new URL(url).host === PROXY_HOST) throw new TypeError('Failed to fetch');
			return ok();
		});
		expect(await query(TeamSearchQuery, { text: 'a' })).toEqual(data);
		expect(calls).toEqual([PROXY_HOST, FTCSCOUT_HOST]);
		await query(TeamSearchQuery, { text: 'b' });
		expect(calls.slice(2)).toEqual([FTCSCOUT_HOST]);
		vi.setSystemTime(Date.now() + PROXY_COOLDOWN_MS + 1);
		await query(TeamSearchQuery, { text: 'c' });
		expect(calls.slice(3, 4)).toEqual([PROXY_HOST]);
	});

	it('falls back on 5xx (server or FTC Scout behind it failing)', async () => {
		const calls = mockFetch((url) => (new URL(url).host === PROXY_HOST ? new Response('{"error":"x"}', { status: 502 }) : ok()));
		expect(await query(TeamSearchQuery, { text: 'a' })).toEqual(data);
		expect(calls).toEqual([PROXY_HOST, FTCSCOUT_HOST]);
	});

	it('stops asking the server for a query it does not know (409, other version)', async () => {
		const calls = mockFetch((url) => (new URL(url).host === PROXY_HOST ? new Response('{}', { status: 409 }) : ok()));
		await query(TeamSearchQuery, { text: 'a' });
		await query(TeamSearchQuery, { text: 'b' });
		expect(calls).toEqual([PROXY_HOST, FTCSCOUT_HOST, FTCSCOUT_HOST]);
	});

	it('does not repeat a GraphQL error against FTC Scout', async () => {
		const calls = mockFetch(() => new Response('{"errors":[{"message":"bad input"}]}'));
		await expect(query(TeamSearchQuery, { text: 'a' })).rejects.toThrow(/bad input/);
		expect(calls).toEqual([PROXY_HOST]);
	});

	it('goes straight to FTC Scout with direct', async () => {
		const calls = mockFetch(ok);
		await query(TeamSearchQuery, { text: 'a' }, undefined, { direct: true });
		expect(calls).toEqual([FTCSCOUT_HOST]);
	});
});
