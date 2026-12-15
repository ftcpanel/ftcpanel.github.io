// Query proxy usage stats: counts every request by hour, site page and query in memory, adds them to the
// proxy_requests table about once a minute, and summarizes the table as proxy.json for the Global
// Breakdown backend card.

import { PAGE_KEYS, type ProxyStats, type ProxyTotals } from '../../../src/lib/api/proxyProtocol.ts';
import type { DB } from '../db.ts';
import type { Outcome } from './proxy.ts';

/** Hours kept in the database. */
export const KEEP_DAYS = 90;

const COLUMNS = ['hits', 'misses', 'coalesced', 'stale', 'errors', 'invalid'] as const;
type Column = (typeof COLUMNS)[number];
const COLUMN: Record<Outcome, Column> = {
	hit: 'hits',
	miss: 'misses',
	coalesced: 'coalesced',
	stale: 'stale',
	error: 'errors',
	invalid: 'invalid'
};

type Counts = Record<Column | 'bytes', number>;

/** `2026-12-15T05`: the UTC hour. */
export const hourOf = (ms: number) => new Date(ms).toISOString().slice(0, 13);

/** A page label from the browser, kept only when it is one of the site's pages (so the table stays small). */
export function cleanPage(raw: string | null): string {
	if (!raw) return 'unknown';
	return PAGE_KEYS.has(raw) ? raw : 'other';
}

export class UsageRecorder {
	private pending = new Map<string, Counts>();

	record(at: number, page: string, query: string, outcome: Outcome, bytes: number) {
		const key = JSON.stringify([hourOf(at), page, query]);
		let c = this.pending.get(key);
		if (!c) this.pending.set(key, (c = { hits: 0, misses: 0, coalesced: 0, stale: 0, errors: 0, invalid: 0, bytes: 0 }));
		c[COLUMN[outcome]]++;
		c.bytes += bytes;
	}

	/** Adds what was counted since the last flush to the database, and drops hours past KEEP_DAYS. */
	flush(db: DB, now: number) {
		const rows = this.pending;
		this.pending = new Map();
		const upsert = db.prepare(`
			INSERT INTO proxy_requests (hour, page, query, hits, misses, coalesced, stale, errors, invalid, bytes)
			VALUES (@hour, @page, @query, @hits, @misses, @coalesced, @stale, @errors, @invalid, @bytes)
			ON CONFLICT (hour, page, query) DO UPDATE SET
				hits = hits + excluded.hits, misses = misses + excluded.misses, coalesced = coalesced + excluded.coalesced,
				stale = stale + excluded.stale, errors = errors + excluded.errors, invalid = invalid + excluded.invalid,
				bytes = bytes + excluded.bytes
		`);
		try {
			db.transaction(() => {
				for (const [key, c] of rows) {
					const [hour, page, query] = JSON.parse(key) as [string, string, string];
					upsert.run({ hour, page, query, ...c });
				}
				db.prepare('DELETE FROM proxy_requests WHERE hour < ?').run(hourOf(now - KEEP_DAYS * 86_400_000));
			})();
		} catch (err) {
			// Database busy or unwritable: keep the counts for the next try.
			for (const [key, c] of rows) {
				const mine = this.pending.get(key);
				if (!mine) this.pending.set(key, c);
				else for (const k of Object.keys(c) as (keyof Counts)[]) mine[k] += c[k];
			}
			throw err;
		}
	}
}

const SUMS = `SUM(hits) AS hits, SUM(misses) AS misses, SUM(coalesced) AS coalesced, SUM(stale) AS stale,
	SUM(errors) AS errors, SUM(invalid) AS invalid, SUM(bytes) AS bytes`;

type Row = Partial<Counts> & Record<string, unknown>;

function totals(r: Row | undefined): ProxyTotals {
	const v = (k: keyof Counts) => Number(r?.[k] ?? 0);
	const t = { hits: v('hits'), misses: v('misses'), coalesced: v('coalesced'), stale: v('stale'), errors: v('errors'), invalid: v('invalid'), bytes: v('bytes') };
	return { requests: t.hits + t.misses + t.coalesced + t.stale + t.errors + t.invalid, ...t };
}

/** proxy.json from the database (call after flush). */
export function summarize(
	db: DB,
	now: number,
	extra: { cache: ProxyStats['cache']; live: ProxyStats['live'] }
): ProxyStats {
	const since = (hours: number) => hourOf(now - (hours - 1) * 3_600_000);
	const sum = (from: string) => totals(db.prepare(`SELECT ${SUMS} FROM proxy_requests WHERE hour >= ?`).get(from) as Row);
	const grouped = (col: 'page' | 'query', from: string) =>
		(db.prepare(`SELECT ${col} AS name, ${SUMS} FROM proxy_requests WHERE hour >= ? GROUP BY ${col}`).all(from) as Row[])
			.map((r) => ({ name: String(r.name), ...totals(r) }))
			.sort((a, b) => b.requests - a.requests || a.name.localeCompare(b.name));
	const week = since(24 * 7);

	const hours = new Map(
		(db.prepare(`SELECT hour, ${SUMS} FROM proxy_requests WHERE hour >= ? GROUP BY hour`).all(since(24)) as Row[]).map((r) => [String(r.hour), totals(r)])
	);
	const hourly = Array.from({ length: 24 }, (_, i) => {
		const hour = hourOf(now - (23 - i) * 3_600_000);
		const t = hours.get(hour);
		return { hour, requests: t?.requests ?? 0, misses: t?.misses ?? 0 };
	});
	const first = db.prepare('SELECT MIN(hour) AS hour FROM proxy_requests').get() as { hour: string | null };

	return {
		generatedAt: new Date(now).toISOString(),
		trackingSince: first.hour ? `${first.hour}:00:00Z` : null,
		last24h: sum(since(24)),
		last7d: sum(week),
		allTime: sum(''),
		byPage: grouped('page', week).map(({ name, ...t }) => ({ page: name, ...t })),
		byQuery: grouped('query', week).map(({ name, ...t }) => ({ query: name, ...t })),
		hourly,
		...extra
	};
}
