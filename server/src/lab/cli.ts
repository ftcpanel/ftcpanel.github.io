// Engine lab: backtests prediction engines on every stored match and prints them side by side.
//
//   npm run lab -- --engines v1,v1-best-prior            # downloads the snapshot from the stats server
//   npm run lab -- --db /srv/ftcpanel/data/ftcpanel.sqlite --region USTXNO --level quals
//   npm run lab -- --list                                # engines available
//
// The data comes from the stats server's database snapshot (/api/v1/raw/ftcpanel.sqlite.gz), never
// from FTC Scout. It's cached in ~/.cache/ftcpanel and re-downloaded only when the server's copy changes.

import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { CURRENT_SEASON } from '../../../src/lib/seasons/index.ts';
import type { SnapshotManifest } from '../snapshot.ts';
import { predictSeason, type Prediction } from '../stats/backtest.ts';
import { loadSeason } from '../stats/load.ts';
import { ENGINES, engineByName } from './engines.ts';
import { compare, score, type EngineScore, type PairedDelta } from './metrics.ts';

const DEFAULT_URL = 'https://ftc.hunterdorrill.xyz/api/v1/raw/';

const { values: args } = parseArgs({
	options: {
		engines: { type: 'string', default: 'all' },
		db: { type: 'string' },
		url: { type: 'string', default: DEFAULT_URL },
		cache: { type: 'string', default: join(homedir(), '.cache', 'ftcpanel') },
		season: { type: 'string', default: String(CURRENT_SEASON) },
		region: { type: 'string' },
		level: { type: 'string', default: 'all' },
		since: { type: 'string' },
		// Only matches where every team had played at least this many matches this season.
		'min-played': { type: 'string' },
		until: { type: 'string' },
		json: { type: 'string' },
		// Paired Brier / log-loss deltas vs this engine (default: the first one listed).
		baseline: { type: 'string' },
		list: { type: 'boolean', default: false }
	}
});

/** Downloads the snapshot unless the cached copy already matches the server's manifest. */
async function snapshotPath(): Promise<string> {
	mkdirSync(args.cache!, { recursive: true });
	const dbPath = join(args.cache!, 'ftcpanel.sqlite');
	const shaPath = join(args.cache!, 'ftcpanel.sqlite.sha256');
	const base = args.url!.endsWith('/') ? args.url! : `${args.url}/`;
	const res = await fetch(`${base}snapshot.json`, { headers: { 'user-agent': 'ftcpanel-lab' } });
	if (!res.ok) throw new Error(`snapshot manifest: HTTP ${res.status} from ${base}snapshot.json`);
	const manifest = (await res.json()) as SnapshotManifest;
	if (existsSync(dbPath) && existsSync(shaPath) && readFileSync(shaPath, 'utf8') === manifest.sha256) {
		console.error(`using cached snapshot from ${manifest.generatedAt}`);
		return dbPath;
	}
	console.error(`downloading ${manifest.file} (${(manifest.bytes / 1e6).toFixed(1)} MB, ${manifest.generatedAt})…`);
	const file = await fetch(`${base}${manifest.file}`, { headers: { 'user-agent': 'ftcpanel-lab' } });
	if (!file.ok) throw new Error(`snapshot: HTTP ${file.status}`);
	const gz = Buffer.from(await file.arrayBuffer());
	if (createHash('sha256').update(gz).digest('hex') !== manifest.sha256) throw new Error('snapshot checksum mismatch, try again');
	writeFileSync(dbPath, gunzipSync(gz));
	writeFileSync(shaPath, manifest.sha256);
	return dbPath;
}

function filter(preds: Prediction[]): Prediction[] {
	return preds.filter(
		(p) =>
			(args.level === 'all' || (args.level === 'quals' ? p.level === 'Quals' : p.level !== 'Quals')) &&
			(!args.since || p.date >= args.since) &&
			(!args['min-played'] || p.minPlayed >= Number(args['min-played'])) &&
			(!args.until || p.date <= args.until)
	);
}

type ResultRow = { engine: string; ms: number; s: EngineScore; d?: PairedDelta };

function table(rows: ResultRow[], baseline: string) {
	const head = ['engine', 'matches', 'accuracy', 'brier', 'log loss', 'ECE', 'fav skew', 'score bias', 'score MAE', `Δbrier vs ${baseline}`, 'Δlog loss', 'time'];
	const delta = (x: number | undefined, ci: number | undefined) =>
		x === undefined || ci === undefined ? '–' : `${x > 0 ? '+' : ''}${x.toFixed(4)} ±${ci.toFixed(4)}`;
	const f = (n: number, d = 3) => (Number.isFinite(n) ? n.toFixed(d) : '–');
	const body = rows.map(({ engine, ms, s, d }) => [
		engine,
		String(s.decided),
		`${f(s.accuracy, 2)}%`,
		f(s.brier, 4),
		f(s.logLoss, 4),
		`${f(s.ece, 2)} pp`,
		`${s.favoriteSkew > 0 ? '+' : ''}${f(s.favoriteSkew, 2)} pp`,
		f(s.scoreBias, 2),
		f(s.scoreMae, 2),
		delta(d?.brier, d?.brierCi),
		delta(d?.logLoss, d?.logLossCi),
		`${(ms / 1000).toFixed(1)} s`
	]);
	const widths = head.map((h, i) => Math.max(h.length, ...body.map((r) => r[i].length)));
	const line = (r: string[]) => r.map((c, i) => (i === 0 ? c.padEnd(widths[i]) : c.padStart(widths[i]))).join('  ');
	console.log(line(head));
	console.log(widths.map((w) => '-'.repeat(w)).join('  '));
	for (const r of body) console.log(line(r));
}

async function main() {
	if (args.list) {
		for (const e of ENGINES) console.log(`${e.name.padEnd(16)} ${e.description}`);
		return;
	}
	const names = args.engines === 'all' ? ENGINES.map((e) => e.name) : args.engines!.split(',').map((s) => s.trim());
	const engines = names.map((n) => engineByName(n) ?? (() => { throw new Error(`unknown engine "${n}" (see --list)`); })());

	const db = new Database(args.db ?? (await snapshotPath()), { readonly: true, fileMustExist: true });
	const data = loadSeason(db, Number(args.season));
	db.close();
	console.error(`season ${args.season}: ${data.alliances.length / 2} matches, ${data.events.size} events${args.region ? `, region ${args.region}` : ''}`);

	const rows: ResultRow[] = [];
	const all: Record<string, Prediction[]> = {};
	for (const engine of engines) {
		const t = performance.now();
		const preds = filter(predictSeason(data, engine, { region: args.region }));
		rows.push({ engine: engine.name, ms: performance.now() - t, s: score(preds) });
		all[engine.name] = preds;
	}
	// Engines may skip different matches; say so, since scores on different sets aren't comparable.
	const counts = new Set(rows.map((r) => r.s.predicted));
	if (counts.size > 1) console.error('note: engines predicted different numbers of matches');
	const baseline = args.baseline ?? engines[0].name;
	if (all[baseline]) for (const r of rows) if (r.engine !== baseline) r.d = compare(all[baseline], all[r.engine]);
	table(rows, baseline);
	if (args.json) {
		writeFileSync(args.json, JSON.stringify({ args, scores: rows, predictions: all }));
		console.error(`wrote ${args.json}`);
	}
}

main().catch((err) => {
	console.error((err as Error).message);
	process.exit(1);
});
