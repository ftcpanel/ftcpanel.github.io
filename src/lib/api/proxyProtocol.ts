// Shared by the site (client.ts) and the query proxy on Hunter's server (server/src/api/): how a
// browser asks the proxy for one of the site's own FTC Scout queries.
//
//   GET https://ftc.hunterdorrill.xyz/api/v1/q/<OperationName>?h=<doc hash>&v=<JSON variables>&p=<page>
//
// The proxy only runs queries it knows by name, so it can't be used as an open relay to FTC Scout.
// `h` is a hash of the query text: when the site and the server were built from different commits and
// the query changed, the proxy answers 409 and the site asks FTC Scout directly instead.

export const PROXY_ORIGIN = 'https://ftc.hunterdorrill.xyz';
export const PROXY_PREFIX = '/api/v1/q/';

/** `MyTeam` for `query MyTeam(...)`. */
export function operationName(source: string): string {
	return /\b(?:query|mutation|subscription)\s+(\w+)/.exec(source)?.[1] ?? 'query';
}

/** FNV-1a (32-bit) of the query text, as 8 hex digits. Not for security, only to spot a mismatch. */
export function docHash(source: string): string {
	let h = 0x811c9dc5;
	for (let i = 0; i < source.length; i++) {
		h ^= source.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return (h >>> 0).toString(16).padStart(8, '0');
}

/** JSON with object keys sorted, so equal variables always give the same URL (and cache entry). */
export function canonicalJson(value: unknown): string {
	return JSON.stringify(value, (_key, v) =>
		v && typeof v === 'object' && !Array.isArray(v)
			? Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]]))
			: v
	);
}

/** `page` (a `pageKey()`) only feeds the proxy's usage stats; the cache ignores it. */
export function proxyPath(operation: string, source: string, variables: unknown, page?: string): string {
	const v = encodeURIComponent(canonicalJson(variables ?? {}));
	return `${PROXY_PREFIX}${operation}?h=${docHash(source)}&v=${v}${page ? `&p=${encodeURIComponent(page)}` : ''}`;
}

const STATIC_PAGES = new Set(['/', '/global', '/global/bin', '/teams', '/stats', '/events', '/settings', '/compare']);

/** Every label pageKey() can return. */
export const PAGE_KEYS: ReadonlySet<string> = new Set([
	...STATIC_PAGES,
	'/teams/[number]',
	'/events/[season]/[code]',
	'/events/[season]/[code]/matchup',
	'other'
]);

/**
 * The site page a query was made from, as a route pattern (`/teams/[number]`), for the proxy's usage
 * stats. Team numbers and event codes are left out so the stats stay a short list of pages.
 */
export function pageKey(pathname: string): string {
	const path = pathname.replace(/\/+$/, '') || '/';
	if (STATIC_PAGES.has(path)) return path;
	if (/^\/teams\/\d+$/.test(path)) return '/teams/[number]';
	if (/^\/events\/\d{4}\/[^/]+\/matchup$/.test(path)) return '/events/[season]/[code]/matchup';
	if (/^\/events\/\d{4}\/[^/]+$/.test(path)) return '/events/[season]/[code]';
	return 'other';
}

/** Counts for one slice of proxied requests. */
export interface ProxyTotals {
	/** Every request the proxy answered (hits + misses + coalesced + stale + errors + invalid). */
	requests: number;
	/** Fresh answer from the cache: FTC Scout not asked. */
	hits: number;
	/** Asked FTC Scout (one upstream request each). */
	misses: number;
	/** Waited on an identical request already asking FTC Scout. */
	coalesced: number;
	/** FTC Scout failed or rate limited us; an older cached answer was served. */
	stale: number;
	/** FTC Scout failed with nothing cached (the site then asked FTC Scout itself). */
	errors: number;
	/** Unknown query, other version, or bad variables (the site then asked FTC Scout itself). */
	invalid: number;
	/** Response bytes sent to browsers (before gzip). */
	bytes: number;
}

/** `proxy.json`, written by the query proxy about once a minute. */
export interface ProxyStats {
	generatedAt: string;
	/** Oldest hour in the database (rows are kept forever). */
	trackingSince: string | null;
	last24h: ProxyTotals;
	last7d: ProxyTotals;
	allTime: ProxyTotals;
	/** Last 7 days, most requests first. */
	byPage: (ProxyTotals & { page: string })[];
	byQuery: (ProxyTotals & { query: string })[];
	/** Last 24 hours, oldest first (`2026-12-15T05` = 05:00-05:59 UTC). */
	hourly: { hour: string; requests: number; misses: number }[];
	cache: { entries: number; bytes: number };
	live: { watching: string[]; reingestRuns: number; lastReingestAt: string | null };
}
