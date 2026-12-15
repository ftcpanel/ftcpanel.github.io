// Read-only copy of the SQLite database, published next to the JSON as /api/v1/raw/ftcpanel.sqlite.gz,
// so engine experiments (src/lab) can replay every stored match without touching FTC Scout.
// Only public FTC data lives in the database (events, teams, alliance scores, event stats, run log).

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { DB } from './db.ts';
import { writeJson } from './export.ts';

export const SNAPSHOT_FILE = 'ftcpanel.sqlite.gz';

export interface SnapshotManifest {
	generatedAt: string;
	file: string;
	/** Gzipped size, as served. */
	bytes: number;
	sha256: string;
	/** Schema migration count (PRAGMA user_version), so readers can tell layouts apart. */
	schemaVersion: number;
	matchesBySeason: Record<string, number>;
}

/** Whether this run should republish the snapshot: new data, a nightly run, or no snapshot yet. */
export function snapshotDue(out: string, opts: { newMatches: number; mode: string }): boolean {
	return opts.newMatches > 0 || opts.mode === 'full' || !existsSync(join(out, 'raw', SNAPSHOT_FILE));
}

export function writeSnapshot(db: DB, out: string, now = new Date()): SnapshotManifest {
	const dir = join(out, 'raw');
	mkdirSync(dir, { recursive: true });
	// VACUUM INTO writes a consistent, compacted copy even while the database is open.
	const tmpDb = join(dir, `.snapshot-${process.pid}.sqlite`);
	rmSync(tmpDb, { force: true });
	db.prepare('VACUUM INTO ?').run(tmpDb);
	const gz = gzipSync(readFileSync(tmpDb), { level: 9 });
	rmSync(tmpDb, { force: true });
	const tmpGz = join(dir, `.${SNAPSHOT_FILE}.tmp-${process.pid}`);
	writeFileSync(tmpGz, gz);
	renameSync(tmpGz, join(dir, SNAPSHOT_FILE));

	const seasons = db.prepare("SELECT season, COUNT(*) / 2 AS n FROM alliances GROUP BY season").all() as { season: number; n: number }[];
	const manifest: SnapshotManifest = {
		generatedAt: now.toISOString(),
		file: SNAPSHOT_FILE,
		bytes: statSync(join(dir, SNAPSHOT_FILE)).size,
		sha256: createHash('sha256').update(gz).digest('hex'),
		schemaVersion: db.pragma('user_version', { simple: true }) as number,
		matchesBySeason: Object.fromEntries(seasons.map((s) => [String(s.season), s.n]))
	};
	writeJson(join(dir, 'snapshot.json'), manifest);
	return manifest;
}
