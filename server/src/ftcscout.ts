import type { TypedDocumentString } from '../../src/lib/api/gql/graphql.ts';

export const GRAPHQL_HTTP = 'https://api.ftcscout.org/graphql';

/** FTC Scout (or Cloudflare in front of it) asked us to slow down. The run stops; the next one resumes. */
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
	fetch?: typeof fetch;
	endpoint?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * A deliberately slow GraphQL client: limited concurrency, spaced starts, a per-run budget, and a
 * full stop at the first 429 so we never keep hammering an API that asked us to back off.
 */
export class FtcScout {
	requests = 0;
	private active = 0;
	private waiting: (() => void)[] = [];
	private nextStart = 0;
	private stopped: RateLimited | null = null;
	private readonly fetch: typeof fetch;

	constructor(private readonly opts: ClientOptions) {
		this.fetch = opts.fetch ?? fetch;
	}

	async query<R, V>(doc: TypedDocumentString<R, V>, variables: V): Promise<R> {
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
					await sleep(this.opts.retryDelayMs ?? 5_000);
					continue;
				}
				throw err;
			}
			if (res.status === 429) {
				const retryAfter = Number(res.headers.get('retry-after'));
				this.stopped = new RateLimited(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null);
				throw this.stopped;
			}
			if (res.status >= 500 && attempt === 0) {
				await sleep(this.opts.retryDelayMs ?? 5_000);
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

	private async acquire() {
		if (this.active >= this.opts.concurrency) {
			// release() hands its slot straight to us, so `active` is not incremented here.
			await new Promise<void>((resolve) => this.waiting.push(resolve));
		} else {
			this.active++;
		}
		const now = Date.now();
		const start = Math.max(now, this.nextStart);
		this.nextStart = start + this.opts.spacingMs;
		if (start > now) await sleep(start - now);
	}

	private release() {
		const next = this.waiting.shift();
		if (next) next();
		else this.active--;
	}
}
