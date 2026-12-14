// Plain-language descriptions of failed FTC Scout requests, for page error messages and the loading
// screen.
//
// FTC Scout doesn't publish a rate limit; its API docs only ask clients not to abuse the API. The API
// sits behind Cloudflare, and a blocked or rate-limited response there usually carries no CORS header,
// so the browser can't read it and `fetch` rejects with a bare "Failed to fetch". That is why a network
// error is treated as a likely rate limit (unless the device is offline), and why waits are suggested
// in the order of a minute: rate-limit windows are typically counted per minute.

export type FailureKind = 'offline' | 'network' | 'rate-limit' | 'server' | 'http' | 'graphql';

export interface Failure {
	kind: FailureKind;
	/** One-line label for the terminal, e.g. `429 rate limited`. */
	short: string;
	/** Full sentence for page error messages. */
	message: string;
	/** What to do about it. */
	hint: string;
	/** Worth retrying automatically after `retryDelay(attempt)`. */
	retry: boolean;
	/** Seconds the server asked us to wait (`Retry-After`), when it said. */
	retryAfter: number | null;
}

/** Suggested wait before trying again by hand when the server didn't say. */
export const MANUAL_WAIT_S = 60;

/** Automatic retries in `query()`: after 2 s, then 6 s (or `Retry-After`, up to 30 s). */
export const AUTO_RETRY_DELAYS_MS = [2_000, 6_000];

export function describeFailure(f: {
	status?: number;
	offline?: boolean;
	retryAfter?: number | null;
	graphqlMessage?: string;
}): Failure {
	const retryAfter = f.retryAfter ?? null;
	const wait = retryAfter !== null ? formatWait(retryAfter) : 'about a minute';
	if (f.status === undefined) {
		if (f.offline)
			return {
				kind: 'offline',
				short: 'offline',
				message: "You're offline. Reconnect and try again.",
				hint: "This device is offline. Reconnect, then press Retry.",
				retry: false,
				retryAfter
			};
		return {
			kind: 'network',
			short: 'no response (Failed to fetch)',
			message: `FTC Scout didn't respond. It may be rate limiting this browser after a burst of requests; wait ${wait} and try again.`,
			hint: `FTC Scout didn't respond. This usually means it is rate limiting this browser after a burst of requests (its limit isn't published), or the connection dropped. Wait ${wait}, then press Retry.`,
			retry: true,
			retryAfter
		};
	}
	if (f.status === 429)
		return {
			kind: 'rate-limit',
			short: '429 rate limited',
			message: `FTC Scout is rate limiting this browser. Wait ${wait} and try again.`,
			hint: `FTC Scout is rate limiting this browser (HTTP 429). Wait ${wait}, then press Retry.`,
			retry: true,
			retryAfter
		};
	if (f.status >= 500)
		return {
			kind: 'server',
			short: `${f.status} server error`,
			message: `FTC Scout is having trouble (HTTP ${f.status}). Try again in a few minutes.`,
			hint: `FTC Scout is having trouble (HTTP ${f.status}). Try again in a few minutes; ftcscout.org shows whether it is down for everyone.`,
			retry: f.status === 502 || f.status === 503 || f.status === 504,
			retryAfter
		};
	if (f.graphqlMessage !== undefined)
		return {
			kind: 'graphql',
			short: f.graphqlMessage,
			message: f.graphqlMessage,
			hint: `FTC Scout rejected the query: ${f.graphqlMessage}`,
			retry: false,
			retryAfter
		};
	return {
		kind: 'http',
		short: `HTTP ${f.status}`,
		message: `FTC Scout returned HTTP ${f.status}.`,
		hint: `FTC Scout returned HTTP ${f.status}.`,
		retry: false,
		retryAfter
	};
}

/** Milliseconds before automatic retry number `attempt` (0-based), or null when out of retries. */
export function retryDelay(failure: Failure, attempt: number): number | null {
	if (!failure.retry || attempt >= AUTO_RETRY_DELAYS_MS.length) return null;
	const base = AUTO_RETRY_DELAYS_MS[attempt];
	return failure.retryAfter !== null ? Math.min(30_000, Math.max(base, failure.retryAfter * 1000)) : base;
}

/** `Retry-After` as seconds: either a number of seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
	if (!value) return null;
	if (/^\d+$/.test(value.trim())) return Number(value.trim());
	const at = Date.parse(value);
	return Number.isNaN(at) ? null : Math.max(0, Math.ceil((at - now) / 1000));
}

function formatWait(seconds: number): string {
	if (seconds < 90) return `${seconds} s`;
	return `${Math.round(seconds / 60)} min`;
}
