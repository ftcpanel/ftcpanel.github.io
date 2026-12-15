// The query proxy: answers the site's own FTC Scout queries from a shared in-memory cache, so FTC Scout
// sees one polite client however many people use the site.
//
// - Fresh answer in the cache: served without asking FTC Scout.
// - Many browsers asking the same thing at once: one upstream request, everyone gets its answer.
// - FTC Scout down, slow or rate limiting us: the last good answer (up to a day old) is served instead.
// - Upstream requests go through a small limiter (a few at a time, spaced), and a 429 pauses them all.

import { canonicalJson } from '../../../src/lib/api/proxyProtocol.ts';
import { GRAPHQL_HTTP } from '../ftcscout.ts';
import { OPERATIONS, ttlFor, type Operation } from './operations.ts';

export interface ProxyOptions {
	userAgent: string;
	/** Upstream requests in flight at once. */
	concurrency: number;
	/** Minimum time between upstream request starts. */
	spacingMs: number;
	/** Requests waiting for an upstream slot before new ones are turned away. */
	maxQueue: number;
	/** Cache size limit (bytes of JSON); least recently used answers go first. */
	maxBytes: number;
	/** Oldest answer still served when FTC Scout can't be asked. */
	maxStaleMs: number;
	/** Upstream request timeout. */
	timeoutMs: number;
	/** Pause after a 429 that carries no Retry-After. */
	defaultCooldownMs: number;
	fetch?: typeof fetch;
	endpoint?: string;
	now?: () => number;
}

export const DEFAULT_OPTIONS: Omit<ProxyOptions, 'userAgent'> = {
	concurrency: 4,
	spacingMs: 100,
	maxQueue: 300,
	maxBytes: 200 * 1024 * 1024,
	maxStaleMs: 24 * 60 * 60_000,
	timeoutMs: 20_000,
	defaultCooldownMs: 30_000
};

export type Outcome = 'hit' | 'miss' | 'coalesced' | 'stale' | 'error' | 'invalid';

export interface ProxyResponse {
	status: number;
	body: string;
	headers: Record<string, string>;
	/** For the usage stats (src/api/usage.ts). */
	outcome: Outcome;
}

interface Entry {
	/** `{"data":...}`, ready to send. */
	body: string;
	fetchedAt: number;
	freshUntil: number;
}

type Upstream =
	| { kind: 'ok'; body: string; cacheable: boolean }
	| { kind: 'rateLimited'; retryAfterMs: number }
	| { kind: 'failed'; message: string };

const MAX_VARIABLES_LENGTH = 2000;

export class QueryProxy {
	readonly stats = { hits: 0, misses: 0, stale: 0, coalesced: 0, upstream: 0, upstreamErrors: 0, rateLimited: 0, rejected: 0, invalidated: 0 };
	private readonly cache = new Map<string, Entry>();
	private bytes = 0;
	private readonly inflight = new Map<string, Promise<Upstream>>();
	private active = 0;
	private readonly waiting: (() => void)[] = [];
	private nextStart = 0;
	private cooldownUntil = 0;
	/** Recent invalidate() calls, so an answer fetched while one happened isn't stored as fresh. */
	private recentInvalidations: { at: number; match: Matcher }[] = [];
	private readonly opts: ProxyOptions;
	private readonly now: () => number;

	constructor(opts: Partial<ProxyOptions> & { userAgent: string }) {
		this.opts = { ...DEFAULT_OPTIONS, ...opts };
		this.now = opts.now ?? Date.now;
	}

	/** One browser request: `/api/v1/q/<name>?h=<hash>&v=<variables>`. */
	async handle(name: string, hash: string | null, rawVariables: string | null): Promise<ProxyResponse> {
		const op = OPERATIONS.get(name);
		if (!op) return error(404, `unknown query ${name.slice(0, 60)}`);
		if (hash !== op.hash) return error(409, `query ${name} changed; the site and the server run different versions`);
		const variables = parseVariables(rawVariables);
		if (!variables) return error(400, 'v must be a JSON object');

		const key = `${name} ${canonicalJson(variables)}`;
		const now = this.now();
		const cached = this.cache.get(key);
		if (cached && cached.freshUntil > now) {
			this.stats.hits++;
			this.touch(key, cached);
			return this.reply(cached, 'HIT');
		}

		if (now < this.cooldownUntil) {
			return this.fallback(key, cached, 503, 'FTC Scout asked us to slow down', this.cooldownUntil - now);
		}

		let pending = this.inflight.get(key);
		const joined = !!pending;
		if (pending) this.stats.coalesced++;
		else {
			if (this.waiting.length >= this.opts.maxQueue) {
				this.stats.rejected++;
				return this.fallback(key, cached, 503, 'the server is busy', 5_000);
			}
			this.stats.misses++;
			pending = this.fetchUpstream(op, variables).finally(() => this.inflight.delete(key));
			this.inflight.set(key, pending);
		}
		const result = await pending;

		if (result.kind === 'ok') {
			const outcome: Outcome = joined ? 'coalesced' : 'miss';
			if (!result.cacheable) {
				return { outcome, status: 200, body: result.body, headers: { 'cache-control': 'no-store', 'x-cache': 'MISS' } };
			}
			// Coalesced requests find the entry the first one stored.
			const entry = this.cache.get(key);
			if (entry) return this.reply(entry, 'MISS', outcome);
			return { outcome, status: 200, body: result.body, headers: { 'cache-control': 'no-store', 'x-cache': 'MISS' } };
		}
		if (result.kind === 'rateLimited') {
			return this.fallback(key, cached, 503, 'FTC Scout asked us to slow down', result.retryAfterMs);
		}
		return this.fallback(key, cached, 502, result.message, null);
	}

	/**
	 * Marks cached answers stale (still usable when FTC Scout fails) for which `match(operation, variables)`
	 * is true. Used when FTC Scout pushes a new match from a live event. Returns how many were marked.
	 */
	invalidate(match: Matcher): number {
		const now = this.now();
		this.recentInvalidations = this.recentInvalidations.filter((i) => now - i.at < this.opts.timeoutMs * 2);
		this.recentInvalidations.push({ at: now, match });
		let n = 0;
		for (const [key, entry] of this.cache) {
			if (entry.freshUntil <= now) continue;
			const { op, variables } = splitKey(key);
			if (!match(op, variables)) continue;
			entry.freshUntil = now;
			n++;
		}
		this.stats.invalidated += n;
		return n;
	}

	/** For /api/v1/q/_status. */
	status() {
		const now = this.now();
		return {
			entries: this.cache.size,
			bytes: this.bytes,
			inflight: this.inflight.size,
			queued: this.waiting.length,
			cooldownSec: Math.max(0, Math.ceil((this.cooldownUntil - now) / 1000)),
			...this.stats
		};
	}

	private reply(entry: Entry, source: 'HIT' | 'MISS' | 'STALE', outcome: Outcome = source === 'HIT' ? 'hit' : source === 'MISS' ? 'miss' : 'stale'): ProxyResponse {
		const maxAge = Math.max(0, Math.floor((entry.freshUntil - this.now()) / 1000));
		return {
			outcome,
			status: 200,
			body: entry.body,
			headers: {
				'cache-control': `public, max-age=${maxAge}`,
				'x-cache': source,
				'x-fetched-at': new Date(entry.fetchedAt).toISOString()
			}
		};
	}

	/** A stale answer when there is one young enough, otherwise the error. */
	private fallback(key: string, cached: Entry | undefined, status: number, message: string, retryAfterMs: number | null) {
		const entry = cached ?? this.cache.get(key);
		if (entry && this.now() - entry.fetchedAt <= this.opts.maxStaleMs) {
			this.stats.stale++;
			return this.reply(entry, 'STALE');
		}
		const res = error(status, message);
		if (retryAfterMs !== null) res.headers['retry-after'] = String(Math.max(1, Math.ceil(retryAfterMs / 1000)));
		return res;
	}

	private async fetchUpstream(op: Operation, variables: Record<string, unknown>): Promise<Upstream> {
		await this.acquire();
		try {
			const now = this.now();
			if (now < this.cooldownUntil) return { kind: 'rateLimited', retryAfterMs: this.cooldownUntil - now };
			this.stats.upstream++;
			const startedAt = now;
			let res: Response;
			let text: string;
			try {
				res = await (this.opts.fetch ?? fetch)(this.opts.endpoint ?? GRAPHQL_HTTP, {
					method: 'POST',
					headers: { 'content-type': 'application/json', 'user-agent': this.opts.userAgent },
					body: JSON.stringify({ query: op.source, variables }),
					signal: AbortSignal.timeout(this.opts.timeoutMs)
				});
				text = await res.text();
			} catch (err) {
				this.stats.upstreamErrors++;
				const timedOut = err instanceof Error && err.name === 'TimeoutError';
				return { kind: 'failed', message: timedOut ? 'FTC Scout timed out' : 'FTC Scout could not be reached' };
			}
			if (res.status === 429) {
				this.stats.rateLimited++;
				const retryAfter = Number(res.headers.get('retry-after'));
				const pause = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : this.opts.defaultCooldownMs;
				this.cooldownUntil = Math.max(this.cooldownUntil, this.now() + pause);
				return { kind: 'rateLimited', retryAfterMs: pause };
			}
			if (!res.ok) {
				this.stats.upstreamErrors++;
				return { kind: 'failed', message: `FTC Scout answered HTTP ${res.status}` };
			}
			let body: { data?: unknown; errors?: unknown[] };
			try {
				body = JSON.parse(text);
			} catch {
				this.stats.upstreamErrors++;
				return { kind: 'failed', message: 'FTC Scout returned invalid JSON' };
			}
			if (!body.data || (Array.isArray(body.errors) && body.errors.length)) {
				// A GraphQL error (bad variables, say) goes to the browser as FTC Scout sent it, uncached.
				return { kind: 'ok', body: text, cacheable: false };
			}
			const out = JSON.stringify({ data: body.data });
			const fetchedAt = this.now();
			// FTC Scout pushed a new match while this was in flight: keep the answer, but only as a stale fallback.
			const outdated = this.recentInvalidations.some((i) => i.at >= startedAt && i.match(op.name, variables));
			const freshUntil = outdated ? fetchedAt : fetchedAt + ttlFor(op, variables);
			this.store(`${op.name} ${canonicalJson(variables)}`, { body: out, fetchedAt, freshUntil });
			return { kind: 'ok', body: out, cacheable: true };
		} finally {
			this.release();
		}
	}

	private store(key: string, entry: Entry) {
		const old = this.cache.get(key);
		if (old) {
			this.bytes -= old.body.length;
			this.cache.delete(key);
		}
		this.cache.set(key, entry);
		this.bytes += entry.body.length;
		for (const [k, e] of this.cache) {
			if (this.bytes <= this.opts.maxBytes || k === key) break;
			this.cache.delete(k);
			this.bytes -= e.body.length;
		}
	}

	/** Most recently used goes last, so eviction (oldest first in Map order) drops cold answers. */
	private touch(key: string, entry: Entry) {
		this.cache.delete(key);
		this.cache.set(key, entry);
	}

	private async acquire() {
		if (this.active >= this.opts.concurrency) {
			// release() hands its slot straight to us, so `active` is not incremented here.
			await new Promise<void>((resolve) => this.waiting.push(resolve));
		} else {
			this.active++;
		}
		const now = this.now();
		const start = Math.max(now, this.nextStart);
		this.nextStart = start + this.opts.spacingMs;
		if (start > now) await new Promise((r) => setTimeout(r, start - now));
	}

	private release() {
		const next = this.waiting.shift();
		if (next) next();
		else this.active--;
	}
}

export type Matcher = (operation: string, variables: Record<string, unknown>) => boolean;

function splitKey(key: string): { op: string; variables: Record<string, unknown> } {
	const space = key.indexOf(' ');
	return { op: key.slice(0, space), variables: JSON.parse(key.slice(space + 1)) };
}

function parseVariables(raw: string | null): Record<string, unknown> | null {
	if (raw === null || raw === '') return {};
	if (raw.length > MAX_VARIABLES_LENGTH) return null;
	try {
		const v: unknown = JSON.parse(raw);
		return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

function error(status: number, message: string): ProxyResponse {
	return {
		outcome: status >= 500 ? 'error' : 'invalid',
		status,
		body: JSON.stringify({ error: message }),
		headers: { 'cache-control': 'no-store' }
	};
}
