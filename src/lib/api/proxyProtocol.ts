// Shared by the site (client.ts) and the query proxy on Hunter's server (server/src/api/): how a
// browser asks the proxy for one of the site's own FTC Scout queries.
//
//   GET https://ftc.hunterdorrill.xyz/api/v1/q/<OperationName>?h=<doc hash>&v=<JSON variables>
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

export function proxyPath(operation: string, source: string, variables: unknown): string {
	const v = encodeURIComponent(canonicalJson(variables ?? {}));
	return `${PROXY_PREFIX}${operation}?h=${docHash(source)}&v=${v}`;
}
