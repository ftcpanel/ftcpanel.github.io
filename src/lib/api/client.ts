import { createClient, type Client } from 'graphql-ws';
import type { TypedDocumentString } from './gql/graphql.ts';
import { describeFailure, parseRetryAfter, retryDelay, type Failure } from './errors.ts';
import { PROXY_ORIGIN, pageKey, proxyPath } from './proxyProtocol.ts';
import { formatArgs, operationName, requestLog } from './requestLog.ts';

// GraphQL is the only FTC Scout API used by the client: it is served with `Cache-Control: no-store`,
// whereas the REST API sits behind a 120 s CDN cache.
export const GRAPHQL_HTTP = 'https://api.ftcscout.org/graphql';
export const GRAPHQL_WS = 'wss://api.ftcscout.org/graphql';
export const FTCSCOUT_HOST = 'api.ftcscout.org';
export const PROXY_HOST = new URL(PROXY_ORIGIN).host;

// Queries go through the shared cache on Hunter's server (server/src/api/) first, so FTC Scout sees one
// client however many people use the site, and the site keeps working on cached answers while FTC Scout
// is down or rate limiting. When the server can't help (down, slow, busy, or built from another commit),
// the same query goes to FTC Scout directly, and the server is skipped for a while.

/** Give up on the server and ask FTC Scout after this long (a cold answer can take FTC Scout a few seconds). */
export const PROXY_TIMEOUT_MS = 10_000;
/** After the server fails, go straight to FTC Scout for this long. */
export const PROXY_COOLDOWN_MS = 60_000;

const proxy = {
	downUntil: 0,
	/** Queries the server doesn't know in this version (409/404): FTC Scout for the rest of the visit. */
	unknown: new Set<string>()
};

/** Test hook: forget earlier server failures. */
export function resetProxyState() {
	proxy.downUntil = 0;
	proxy.unknown.clear();
}

type ProxyResult<R> = { kind: 'ok'; data: R; status: number; bytes: number } | { kind: 'graphqlError'; message: string; status: number } | { kind: 'unavailable' };

async function viaProxy<R>(op: string, source: string, variables: unknown, signal?: AbortSignal): Promise<ProxyResult<R>> {
	const timeout = AbortSignal.timeout(PROXY_TIMEOUT_MS);
	let res: Response;
	let text: string;
	try {
		const page = typeof location === 'undefined' ? undefined : pageKey(location.pathname);
		res = await fetch(PROXY_ORIGIN + proxyPath(op, source, variables, page), {
			signal: signal ? AbortSignal.any([signal, timeout]) : timeout
		});
		text = await res.text();
	} catch (err) {
		if (signal?.aborted) throw err;
		proxy.downUntil = Date.now() + PROXY_COOLDOWN_MS;
		return { kind: 'unavailable' };
	}
	if (res.status === 409 || res.status === 404) {
		proxy.unknown.add(op);
		return { kind: 'unavailable' };
	}
	if (!res.ok) {
		// 5xx: the server or FTC Scout behind it is down, or nginx is shedding load. 400: a bug; FTC Scout
		// will say what is wrong with the variables.
		if (res.status >= 500) proxy.downUntil = Date.now() + PROXY_COOLDOWN_MS;
		return { kind: 'unavailable' };
	}
	try {
		const body = JSON.parse(text) as { data?: R; errors?: { message: string }[] };
		if (body.errors?.length) return { kind: 'graphqlError', message: body.errors[0].message, status: res.status };
		if (body.data) return { kind: 'ok', data: body.data, status: res.status, bytes: new TextEncoder().encode(text).length };
	} catch {
		// Falls through.
	}
	return { kind: 'unavailable' };
}

export interface QueryOptions {
	/**
	 * Skip the server and ask FTC Scout directly. For the live event view, which already reacts to FTC
	 * Scout's push socket within a second; a cache in between could only make that slower.
	 */
	direct?: boolean;
}

export class ApiError extends Error {
	constructor(
		message: string,
		/** Set when `query()` already retried it automatically, so callers shouldn't retry again. */
		readonly retried = false
	) {
		super(message);
	}
}

export async function query<R, V>(
	doc: TypedDocumentString<R, V>,
	variables: V,
	signal?: AbortSignal,
	opts: QueryOptions = {}
): Promise<R> {
	const source = doc.toString();
	const op = operationName(source);
	const useProxy = !opts.direct && Date.now() >= proxy.downUntil && !proxy.unknown.has(op);
	const id = requestLog.begin(op, formatArgs(variables), useProxy ? PROXY_HOST : FTCSCOUT_HOST);
	if (useProxy) {
		let result: ProxyResult<R>;
		try {
			result = await viaProxy<R>(op, source, variables, signal);
		} catch (err) {
			requestLog.finish(id, { aborted: true });
			throw err;
		}
		if (result.kind === 'ok') {
			requestLog.finish(id, { status: result.status, bytes: result.bytes });
			return result.data;
		}
		if (result.kind === 'graphqlError') {
			// FTC Scout itself rejected the query; asking it again directly would get the same answer.
			const failure = describeFailure({ status: result.status, graphqlMessage: result.message });
			requestLog.finish(id, { status: result.status, error: failure.short, hint: failure.hint });
			throw new ApiError(failure.message);
		}
		requestLog.reroute(id, FTCSCOUT_HOST);
	}
	for (let attempt = 0; ; attempt++) {
		let failure: Failure;
		let res: Response | null = null;
		let text = '';
		try {
			res = await fetch(GRAPHQL_HTTP, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ query: source, variables }),
				signal
			});
			text = await res.text();
		} catch (err) {
			if (signal?.aborted) {
				requestLog.finish(id, { aborted: true });
				throw err;
			}
			res = null;
		}
		const bytes = res ? new TextEncoder().encode(text).length : undefined;
		if (res?.ok) {
			let body: { data?: R; errors?: { message: string }[] } | null = null;
			try {
				body = JSON.parse(text);
			} catch {
				// Handled below as a bad response.
			}
			if (body?.data && !body.errors?.length) {
				requestLog.finish(id, { status: res.status, bytes });
				return body.data;
			}
			const message = body?.errors?.[0]?.message ?? (body ? 'FTC Scout returned no data' : 'FTC Scout returned invalid JSON');
			failure = describeFailure({ status: res.status, graphqlMessage: message });
		} else {
			failure = describeFailure({
				status: res?.status,
				offline: typeof navigator !== 'undefined' && navigator.onLine === false,
				retryAfter: res ? parseRetryAfter(res.headers.get('retry-after')) : null
			});
		}
		const delay = retryDelay(failure, attempt);
		if (delay === null) {
			requestLog.finish(id, { status: res?.status, bytes, error: failure.short, hint: failure.hint });
			throw new ApiError(failure.message, attempt > 0);
		}
		requestLog.retrying(id, { status: res?.status ?? null, error: failure.short, delay });
		try {
			await sleep(delay, signal);
		} catch (err) {
			requestLog.finish(id, { aborted: true });
			throw err;
		}
	}
}

/** Resolves after `ms`, or rejects with the abort reason if `signal` aborts first. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(signal.reason);
		const t = setTimeout(() => {
			signal?.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(t);
			reject(signal!.reason);
		};
		signal?.addEventListener('abort', onAbort, { once: true });
	});
}

let ws: Client | null = null;
let wsConnected = false;
const wsWatchers = new Set<(connected: boolean) => void>();

function setWsConnected(connected: boolean) {
	wsConnected = connected;
	for (const watcher of wsWatchers) watcher(connected);
}

/** Calls `watcher` now and whenever the shared socket connects or closes. */
export function watchWsConnection(watcher: (connected: boolean) => void): () => void {
	wsWatchers.add(watcher);
	watcher(wsConnected);
	return () => wsWatchers.delete(watcher);
}

/** One shared WebSocket per tab; graphql-ws multiplexes every subscription over it. */
export function wsClient(): Client {
	ws ??= createClient({
		url: GRAPHQL_WS,
		lazy: true,
		lazyCloseTimeout: 3_000,
		keepAlive: 20_000,
		retryAttempts: Infinity,
		shouldRetry: () => true,
		on: {
			connected: () => setWsConnected(true),
			closed: () => setWsConnected(false)
		},
		retryWait: (retries) => {
			const { promise, resolve } = Promise.withResolvers<void>();
			setTimeout(resolve, Math.min(30_000, 1_000 * 2 ** retries) + Math.random() * 1_000);
			return promise;
		}
	});
	return ws;
}

export interface SubscriptionSink<R> {
	next(data: R): void;
	error(err: unknown): void;
}

export function subscribe<R, V>(
	doc: TypedDocumentString<R, V>,
	variables: V,
	sink: SubscriptionSink<R>
): () => void {
	return wsClient().subscribe<R>(
		{ query: doc.toString(), variables: variables as Record<string, unknown> },
		{
			next: (result) => {
				if (result.errors?.length) sink.error(new ApiError(result.errors[0].message));
				else if (result.data) sink.next(result.data);
			},
			error: sink.error,
			complete: () => {}
		}
	);
}
