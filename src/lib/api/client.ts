import { createClient, type Client } from 'graphql-ws';
import type { TypedDocumentString } from './gql/graphql.ts';
import { describeFailure, parseRetryAfter, retryDelay, type Failure } from './errors.ts';
import { formatArgs, operationName, requestLog } from './requestLog.ts';

// GraphQL is the only FTC Scout API used by the client: it is served with `Cache-Control: no-store`,
// whereas the REST API sits behind a 120 s CDN cache.
export const GRAPHQL_HTTP = 'https://api.ftcscout.org/graphql';
export const GRAPHQL_WS = 'wss://api.ftcscout.org/graphql';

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
	signal?: AbortSignal
): Promise<R> {
	const source = doc.toString();
	const id = requestLog.begin(operationName(source), formatArgs(variables));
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
