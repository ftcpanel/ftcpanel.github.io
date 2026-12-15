import type { TypedDocumentString } from '../../src/lib/api/gql/graphql.ts';

export const GRAPHQL_HTTP = 'https://api.ftcscout.org/graphql';

/**
 * FTC Scout (or Cloudflare in front of it) kept asking us to slow down even after we waited and backed
 * off. The run stops; the next one resumes from the events it hasn't stored yet.
 */
export class RateLimited extends Error {
	constructor(readonly retryAfterSec: number | null) {
		super(`FTC Scout rate limited the ingest${retryAfterSec ? ` (Retry-After ${retryAfterSec}s)` : ''}`);
	}
}

/** This run used its request budget; remaining events wait for the next run. */
export class BudgetExhausted extends Error {
	constructor(budget: number) {
		super(`Request budget of ${budget} used up`);
	}
}

export interface ClientOptions {
	userAgent: string;
	/** Requests in flight at once. */
	concurrency: number;
	/** Minimum time between request starts. */
	spacingMs: number;
	/** Maximum requests this run. */
	budget: number;
	/** Delay before the single retry of a network error or 5xx. */
	retryDelayMs?: number;
	/**
	 * How many 429s in a row to wait out (Retry-After, else an exponential backoff) before giving up.
	 * 0 = stop at the first 429.
	 */
	rateLimitRetries?: number;
	/** Wait after a 429 without Retry-After, doubled on each 429 in a row (default 15 s). */
	rateLimitBackoffMs?: number;
	/** Longest single wait after a 429 (default 5 min). */
	maxRateLimitWaitMs?: number;
	/** Called before each rate-limit wait, for the log. */
	onRateLimit?: (info: { waitMs: number; attempt: number; spacingMs: number }) => void;
	sleep?: (ms: number) => Promise<void>;
	fetch?: typeof fetch;
	endpoint?: string;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Spacing never grows past this after repeated 429s. */
const MAX_SPACING_MS = 5_000;

/**
 * A deliberately slow GraphQL client: limited concurrency, spaced starts and a per-run budget. On a
 * 429 it pauses every request for Retry-After (or a doubling backoff), permanently doubles its spacing
 * for the rest of the run, and retries; after `rateLimitRetries` 429s in a row it stops for good, so
 * we never keep hammering an API that asked us to back off.
 */
export class FtcScout {
	requests = 0;
	/** 429s answered this run (each one waited out or ending the run). */
	rateLimits = 0;
	private active = 0;
	private waiting: (() => void)[] = [];
	private nextStart = 0;
	private spacingMs: number;
	private limitedInRow = 0;
	private stopped: RateLimited | null = null;
	private readonly fetch: typeof fetch;
	private readonly sleep: (ms: number) => Promise<void>;

	constructor(private readonly opts: ClientOptions) {
		this.fetch = opts.fetch ?? fetch;
		this.sleep = opts.sleep ?? realSleep;
		this.spacingMs = opts.spacingMs;
	}

	/** True once the client gave up on rate limits; every later query rejects at once. */
	get isStopped(): boolean {
		return this.stopped !== null;
	}

	async query<R, V>(doc: TypedDocumentString<R, V>, variables: V): Promise<R> {
		if (this.stopped) throw this.stopped;
		await this.acquire();
		try {
			return await this.send(doc.toString(), variables);
		} finally {
			this.release();
		}
	}

	private async send<R>(source: string, variables: unknown): Promise<R> {
		for (let attempt = 0; ; attempt++) {
			if (this.stopped) throw this.stopped;
			if (this.requests >= this.opts.budget) throw new BudgetExhausted(this.opts.budget);
			this.requests++;
			let res: Response;
			try {
				res = await this.fetch(this.opts.endpoint ?? GRAPHQL_HTTP, {
					method: 'POST',
					headers: { 'content-type': 'application/json', 'user-agent': this.opts.userAgent },
					body: JSON.stringify({ query: source, variables }),
					signal: AbortSignal.timeout(90_000)
				});
			} catch (err) {
				if (attempt === 0) {
					await this.sleep(this.opts.retryDelayMs ?? 5_000);
					continue;
				}
				throw err;
			}
			if (res.status === 429) {
				const header = Number(res.headers.get('retry-after'));
				const retryAfter = Number.isFinite(header) && header > 0 ? header : null;
				this.rateLimits++;
				if (this.stopped) throw this.stopped;
				if (++this.limitedInRow > (this.opts.rateLimitRetries ?? 0)) {
					this.stopped = new RateLimited(retryAfter);
					throw this.stopped;
				}
				await this.backOff(retryAfter);
				// The wait doesn't count against the 5xx retry.
				attempt--;
				continue;
			}
			this.limitedInRow = 0;
			if (res.status >= 500 && attempt === 0) {
				await this.sleep(this.opts.retryDelayMs ?? 5_000);
				continue;
			}
			if (!res.ok) throw new Error(`FTC Scout answered HTTP ${res.status}`);
			const body = (await res.json()) as { data?: R; errors?: { message: string }[] };
			if (body.errors?.length || !body.data) {
				throw new Error(`FTC Scout GraphQL error: ${body.errors?.[0]?.message ?? 'no data'}`);
			}
			return body.data;
		}
	}

	/**
	 * Waits out a 429: Retry-After when given (at least the backoff), else 15 s, 30 s, 60 s, ... capped
	 * at maxRateLimitWaitMs. Every other request waits too (nextStart moves), and the spacing doubles
	 * for the rest of the run so we settle under whatever limit we hit.
	 */
	private async backOff(retryAfterSec: number | null) {
		const backoff = (this.opts.rateLimitBackoffMs ?? 15_000) * 2 ** (this.limitedInRow - 1);
		const waitMs = Math.min(this.opts.maxRateLimitWaitMs ?? 300_000, Math.max(backoff, (retryAfterSec ?? 0) * 1000));
		this.spacingMs = Math.min(MAX_SPACING_MS, Math.max(this.spacingMs * 2, 1));
		this.nextStart = Math.max(this.nextStart, Date.now() + waitMs);
		this.opts.onRateLimit?.({ waitMs, attempt: this.limitedInRow, spacingMs: this.spacingMs });
		await this.sleep(waitMs);
	}

	private async acquire() {
		if (this.active >= this.opts.concurrency) {
			// release() hands its slot straight to us, so `active` is not incremented here.
			await new Promise<void>((resolve) => this.waiting.push(resolve));
		} else {
			this.active++;
		}
		// Gave up while we queued: fail now instead of sitting out our spacing slot first.
		if (this.stopped) {
			this.release();
			throw this.stopped;
		}
		const now = Date.now();
		const start = Math.max(now, this.nextStart);
		this.nextStart = start + this.spacingMs;
		if (start > now) await this.sleep(start - now);
	}

	private release() {
		const next = this.waiting.shift();
		if (next) next();
		else this.active--;
	}
}
