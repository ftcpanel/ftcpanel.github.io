import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import type { MatchRow } from '../../src/lib/types.ts';
import { openDb, storeEvent, upsertEvents } from './db.ts';
import { ENGINES } from './lab/engines.ts';
import { score } from './lab/metrics.ts';
import { snapshotDue, writeSnapshot } from './snapshot.ts';
import { predictSeason } from './stats/backtest.ts';
import { loadSeason } from './stats/load.ts';

const side = (teams: number[], np: number) => ({
	teams: teams.map((number) => ({ number, role: 'Solo' as const, surrogate: false, noShow: false, dq: false })),
	score: { total: np, np, penaltyByOpp: 0, components: { auto: np / 4, teleop: np / 2, endgame: np / 4 }, rp: {}, breakdown: [], tiebreakers: [] }
});

/** Twelve quals at one event; team strength = its number. */
function seed(path: string) {
	const db = openDb(path);
	upsertEvents(db, [
		{ season: 2026, code: 'E1', name: 'Event One', type: 'Qualifier', regionCode: 'USTXNO', leagueCode: null, remote: false, start: '2026-11-07', end: '2026-11-07', ongoing: false, finished: true, hasMatches: true, updatedAt: 'u1' }
	]);
	const pairs = [[1, 2, 3, 4], [5, 6, 7, 8], [1, 5, 2, 6], [3, 7, 4, 8], [1, 8, 2, 7], [3, 6, 4, 5], [1, 3, 2, 4], [5, 7, 6, 8], [1, 6, 3, 8], [2, 5, 4, 7], [1, 4, 5, 8], [2, 3, 6, 7]];
	const matches: MatchRow[] = pairs.map(([a, b, c, d], i) => {
		const red = (a + b) * 10;
		const blue = (c + d) * 10;
		return { id: i + 1, level: 'Quals', series: 0, matchNum: i + 1, label: `Q${i + 1}`, played: true, scheduledAt: null, postedAt: `2026-11-07T${String(8 + i).padStart(2, '0')}:00:00Z`, red: side([a, b], red), blue: side([c, d], blue), winner: red > blue ? 'red' : red < blue ? 'blue' : 'tie' } as MatchRow;
	});
	const teams = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ number: n, name: `Team ${n}`, stats: null }));
	storeEvent(db, { season: 2026, code: 'E1', updatedAt: 'u1', end: '2026-11-07', fetchedAt: '2026-11-08T00:00:00Z', matches, teams });
	return db;
}

describe('database snapshot and engine lab', () => {
	it('publishes a gzipped copy the lab can read back', () => {
		const dir = mkdtempSync(join(tmpdir(), 'ftcpanel-'));
		const db = seed(join(dir, 'live.sqlite'));
		const out = join(dir, 'out');
		expect(snapshotDue(out, { newMatches: 0, mode: 'quick' })).toBe(true);
		const manifest = writeSnapshot(db, out);
		expect(snapshotDue(out, { newMatches: 0, mode: 'quick' })).toBe(false);
		expect(manifest.matchesBySeason).toEqual({ '2026': 12 });

		const copy = join(dir, 'copy.sqlite');
		writeFileSync(copy, gunzipSync(readFileSync(join(out, 'raw', manifest.file))));
		const ro = new Database(copy, { readonly: true });
		const data = loadSeason(ro, 2026);
		expect(data.alliances).toHaveLength(24);
		for (const engine of ENGINES) {
			const s = score(predictSeason(data, engine));
			expect(s.decided).toBeGreaterThan(0);
			expect(s.brier).toBeLessThanOrEqual(0.25);
		}
	});
});
