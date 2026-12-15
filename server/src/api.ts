// The query proxy service (ftcpanel-api.service): a small always-on HTTP server on localhost that nginx
// forwards /api/v1/q/ to. See src/api/proxy.ts and server/README.md.

import { statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from 'graphql-ws';
import { PROXY_PREFIX } from '../../src/lib/api/proxyProtocol.ts';
import { NewMatchesSubscription } from '../../src/lib/api/queries.ts';
import { CURRENT_SEASON } from '../../src/lib/seasons/index.ts';
import { LiveWatcher, Reingest, spawnIngest, type LiveEvent } from './api/live.ts';
import { OPERATIONS } from './api/operations.ts';
import { QueryProxy } from './api/proxy.ts';
import { cleanPage, summarize, UsageRecorder } from './api/usage.ts';
import { ongoingEvents, openDb } from './db.ts';
import { writeJson } from './export.ts';
import { log } from './log.ts';

const port = Number(process.env.FTCPANEL_API_PORT ?? 8787);
const host = process.env.FTCPANEL_API_HOST ?? '127.0.0.1';
const proxy = new QueryProxy({
	userAgent: process.env.FTCPANEL_USER_AGENT ?? 'ftcpanel-proxy (+https://ftcpanel.github.io)'
});

// The ingest's database: ongoing events come from it, usage stats go into it (proxy_requests).
const dbPath = process.env.FTCPANEL_DB ?? 'stats.db';
const out = process.env.FTCPANEL_OUT ?? 'out/v1';
const db = openDb(dbPath);
const usage = new UsageRecorder();

// Live events: one push subscription per ongoing event.
const lockFile = process.env.FTCPANEL_LOCK ?? join(dirname(dbPath), 'ingest.lock');
const self = fileURLToPath(import.meta.url);
const reingest = new Reingest(spawnIngest({ ingestJs: join(dirname(self), 'ingest.js'), lockFile }));
const ws = createClient({
	url: 'wss://api.ftcscout.org/graphql',
	webSocketImpl: WebSocket,
	lazy: true,
	keepAlive: 20_000,
	retryAttempts: Infinity,
	shouldRetry: () => true,
	retryWait: (retries) => new Promise((r) => setTimeout(r, Math.min(60_000, 1_000 * 2 ** retries) + Math.random() * 1_000)),
	on: {
		connected: () => log.info('live: push socket connected'),
		closed: () => log.info('live: push socket closed')
	}
});
const live = new LiveWatcher({
	ongoing: () => ongoingEvents(db, CURRENT_SEASON),
	subscribe: (event, onMatches) =>
		ws.subscribe<{ newMatches: { teams: { teamNumber: number }[] }[] }>(
			{ query: NewMatchesSubscription.toString(), variables: { season: event.season, code: event.code } },
			{
				next: (result) => {
					const matches = result.data?.newMatches ?? [];
					if (matches.length) onMatches([...new Set(matches.flatMap((m) => m.teams.map((t) => t.teamNumber)))]);
				},
				error: (err) => log.warn(`live: ${event.code} subscription error: ${String(err)}`),
				complete: () => {}
			}
		),
	onMatch: (event: LiveEvent, teams: number[]) => {
		const marked = proxy.invalidate(
			(_op, v) => (v.season === event.season || v.season === undefined) && (v.code === event.code || (typeof v.number === 'number' && teams.includes(v.number)))
		);
		log.info(`live: new match at ${event.code} (teams ${teams.join(', ')}); ${marked} cached answers refreshed, re-ingesting`);
		reingest.request(event.code);
	}
});
live.start(60_000);

const server = createServer(async (req, res) => {
	const url = new URL(req.url ?? '/', 'http://localhost');
	const send = (status: number, body: string, headers: Record<string, string> = {}) => {
		res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers });
		res.end(req.method === 'HEAD' ? undefined : body);
	};
	if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, '{"error":"GET only"}', { allow: 'GET, HEAD' });
	if (!url.pathname.startsWith(PROXY_PREFIX)) return send(404, '{"error":"not found"}');
	const name = url.pathname.slice(PROXY_PREFIX.length);
	if (name === '_status') {
		const status = { ...proxy.status(), live: live.watching, reingest: reingest.stats };
		return send(200, JSON.stringify(status), { 'cache-control': 'no-store' });
	}
	try {
		const res = await proxy.handle(name, url.searchParams.get('h'), url.searchParams.get('v'));
		if (res.status >= 500) log.warn(`${name}: ${res.status} ${res.body}`);
		const query = OPERATIONS.has(name) ? name : 'unknown';
		usage.record(Date.now(), cleanPage(url.searchParams.get('p')), query, res.outcome, Buffer.byteLength(res.body));
		send(res.status, res.body, res.headers);
	} catch (err) {
		log.error(`${name}: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
		send(500, '{"error":"proxy error"}', { 'cache-control': 'no-store' });
	}
});

/** Adds the counted requests to the database and rewrites proxy.json (shown on the backend card). */
function flushUsage() {
	try {
		const now = Date.now();
		usage.flush(db, now);
		const s = proxy.status();
		writeJson(
			join(out, 'proxy.json'),
			summarize(db, now, {
				cache: { entries: s.entries, bytes: s.bytes },
				live: { watching: live.watching, reingestRuns: reingest.stats.runs, lastReingestAt: reingest.stats.lastRunAt }
			})
		);
	} catch (err) {
		log.warn(`usage stats: ${(err as Error).message}`);
	}
}
flushUsage();
setInterval(flushUsage, 60_000).unref();

server.listen(port, host, () => log.info(`query proxy listening on http://${host}:${port}${PROXY_PREFIX}`));

// deploy/update.sh rebuilds this file without root, so it can't restart the service. Instead the service
// exits when its own bundle changes and systemd (Restart=always) starts the new build.
const builtAt = statSync(self).mtimeMs;
setInterval(() => {
	try {
		if (statSync(self).mtimeMs !== builtAt) {
			log.info('new build found; restarting');
			flushUsage();
			server.close(() => process.exit(0));
			setTimeout(() => process.exit(0), 5_000).unref();
		}
	} catch {
		// Mid-rebuild: the file can be missing for a moment. Check again next time.
	}
}, 30_000).unref();

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
	process.on(signal, () => {
		live.stop();
		void ws.dispose();
		flushUsage();
		server.close(() => process.exit(0));
	});
}
