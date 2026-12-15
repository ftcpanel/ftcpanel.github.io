import Database from 'better-sqlite3';
import type { MatchRow, TeamEventStats } from '../../src/lib/types.ts';

export type DB = Database.Database;

/**
 * Schema migrations, applied in order; `PRAGMA user_version` records how many have run.
 * Only ever append to this list. Season-specific scoring components (auto / teleop / endgame in
 * 2026) are stored as JSON keyed by the season's component keys, so a new game needs no migration.
 */
const MIGRATIONS = [
	`
	CREATE TABLE events (
		season INTEGER NOT NULL,
		code TEXT NOT NULL,
		name TEXT NOT NULL,
		type TEXT NOT NULL,
		region_code TEXT,
		league_code TEXT,
		remote INTEGER NOT NULL,
		start TEXT NOT NULL,
		end TEXT NOT NULL,
		ongoing INTEGER NOT NULL,
		finished INTEGER NOT NULL,
		has_matches INTEGER NOT NULL,
		updated_at TEXT NOT NULL,
		-- When we last stored this event's matches, and its FTC Scout updatedAt at that time.
		fetched_at TEXT,
		fetched_updated_at TEXT,
		PRIMARY KEY (season, code)
	);
	CREATE TABLE teams (
		number INTEGER PRIMARY KEY,
		name TEXT NOT NULL
	);
	-- One row per alliance of each played match.
	CREATE TABLE alliances (
		season INTEGER NOT NULL,
		event_code TEXT NOT NULL,
		match_id INTEGER NOT NULL,
		color TEXT NOT NULL,
		level TEXT NOT NULL,
		label TEXT NOT NULL,
		played_at TEXT NOT NULL,
		teams TEXT NOT NULL,        -- JSON array of team numbers on the field (no-shows excluded)
		total INTEGER NOT NULL,
		np INTEGER NOT NULL,
		penalty_by_opp INTEGER NOT NULL,
		components TEXT NOT NULL,   -- JSON {auto, teleop, endgame} for 2026
		opp_total INTEGER NOT NULL,
		PRIMARY KEY (season, event_code, match_id, color)
	);
	CREATE TABLE team_event_stats (
		season INTEGER NOT NULL,
		event_code TEXT NOT NULL,
		team INTEGER NOT NULL,
		rank INTEGER NOT NULL,
		wins INTEGER NOT NULL,
		losses INTEGER NOT NULL,
		ties INTEGER NOT NULL,
		qual_played INTEGER NOT NULL,
		opr_np REAL NOT NULL,
		opr_components TEXT NOT NULL,
		avg_np REAL NOT NULL,
		PRIMARY KEY (season, event_code, team)
	);
	CREATE TABLE ingest_runs (
		id INTEGER PRIMARY KEY,
		mode TEXT NOT NULL,
		started_at TEXT NOT NULL,
		finished_at TEXT,
		requests INTEGER NOT NULL DEFAULT 0,
		events_refreshed INTEGER NOT NULL DEFAULT 0,
		error TEXT
	);
	`,
	`
	ALTER TABLE ingest_runs ADD COLUMN new_matches INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE ingest_runs ADD COLUMN fetch_ms INTEGER NOT NULL DEFAULT 0;
	ALTER TABLE ingest_runs ADD COLUMN compute_ms INTEGER NOT NULL DEFAULT 0;
	`,
	// RP flags per alliance (JSON keyed by the season's RP keys) and FTC Scout's ranking score, for
	// RP OPR and RS. NULL on rows stored before this migration; full runs refetch those events.
	`
	ALTER TABLE alliances ADD COLUMN rp TEXT;
	ALTER TABLE team_event_stats ADD COLUMN rs REAL;
	`,
	// Query proxy usage (src/api/usage.ts): request counts per hour (UTC, `2026-12-15T05`), site page
	// (route pattern) and query. Kept forever (at most ~200 rows an hour: pages x queries).
	`
	CREATE TABLE proxy_requests (
		hour TEXT NOT NULL,
		page TEXT NOT NULL,
		query TEXT NOT NULL,
		hits INTEGER NOT NULL DEFAULT 0,
		misses INTEGER NOT NULL DEFAULT 0,
		coalesced INTEGER NOT NULL DEFAULT 0,
		stale INTEGER NOT NULL DEFAULT 0,
		errors INTEGER NOT NULL DEFAULT 0,
		invalid INTEGER NOT NULL DEFAULT 0,
		bytes INTEGER NOT NULL DEFAULT 0,
		PRIMARY KEY (hour, page, query)
	);
	`
];

export function openDb(path: string): DB {
	const db = new Database(path);
	db.pragma('journal_mode = WAL');
	db.pragma('synchronous = NORMAL');
	db.pragma('foreign_keys = ON');
	const version = db.pragma('user_version', { simple: true }) as number;
	for (let v = version; v < MIGRATIONS.length; v++) {
		db.transaction(() => {
			db.exec(MIGRATIONS[v]);
			db.pragma(`user_version = ${v + 1}`);
		})();
	}
	return db;
}

export interface EventInfo {
	season: number;
	code: string;
	name: string;
	type: string;
	regionCode: string | null;
	leagueCode: string | null;
	remote: boolean;
	start: string;
	end: string;
	ongoing: boolean;
	finished: boolean;
	hasMatches: boolean;
	updatedAt: string;
}

export interface LocalEvent {
	fetchedAt: string | null;
	fetchedUpdatedAt: string | null;
	/** Stored before RP flags / ranking score were kept (refetched once by a full run). */
	missingRp?: boolean;
}

export function localEvents(db: DB, season: number): Map<string, LocalEvent> {
	const rows = db
		.prepare(
			`SELECT code, fetched_at, fetched_updated_at,
			   EXISTS (SELECT 1 FROM alliances a WHERE a.season = e.season AND a.event_code = e.code AND a.rp IS NULL) AS missing_rp
			 FROM events e WHERE season = ?`
		)
		.all(season) as { code: string; fetched_at: string | null; fetched_updated_at: string | null; missing_rp: number }[];
	return new Map(
		rows.map((r) => [r.code, { fetchedAt: r.fetched_at, fetchedUpdatedAt: r.fetched_updated_at, missingRp: !!r.missing_rp }])
	);
}

export function upsertEvents(db: DB, events: EventInfo[]) {
	const stmt = db.prepare(`
		INSERT INTO events (season, code, name, type, region_code, league_code, remote, start, end, ongoing, finished, has_matches, updated_at)
		VALUES (@season, @code, @name, @type, @regionCode, @leagueCode, @remote, @start, @end, @ongoing, @finished, @hasMatches, @updatedAt)
		ON CONFLICT (season, code) DO UPDATE SET
			name = excluded.name, type = excluded.type, region_code = excluded.region_code,
			league_code = excluded.league_code, remote = excluded.remote, start = excluded.start, end = excluded.end,
			ongoing = excluded.ongoing, finished = excluded.finished, has_matches = excluded.has_matches,
			updated_at = excluded.updated_at
	`);
	db.transaction(() => {
		for (const e of events) {
			stmt.run({
				...e,
				remote: +e.remote,
				ongoing: +e.ongoing,
				finished: +e.finished,
				hasMatches: +e.hasMatches
			});
		}
	})();
}

interface EventRow {
	season: number;
	code: string;
	name: string;
	type: string;
	region_code: string | null;
	league_code: string | null;
	remote: number;
	start: string;
	end: string;
	ongoing: number;
	finished: number;
	has_matches: number;
	updated_at: string;
}

function eventInfo(r: EventRow): EventInfo {
	return {
		season: r.season,
		code: r.code,
		name: r.name,
		type: r.type,
		regionCode: r.region_code,
		leagueCode: r.league_code,
		remote: !!r.remote,
		start: r.start,
		end: r.end,
		ongoing: !!r.ongoing,
		finished: !!r.finished,
		hasMatches: !!r.has_matches,
		updatedAt: r.updated_at
	};
}

/** Stored events with these codes (codes the database doesn't know are left out). */
export function eventsByCode(db: DB, season: number, codes: string[]): EventInfo[] {
	const stmt = db.prepare('SELECT * FROM events WHERE season = ? AND code = ?');
	return codes.flatMap((code) => {
		const row = stmt.get(season, code) as EventRow | undefined;
		return row ? [eventInfo(row)] : [];
	});
}

/** Events FTC Scout called ongoing at the last ingest (in-person only: remote events have no live matches). */
export function ongoingEvents(db: DB, season: number): EventInfo[] {
	return (db.prepare('SELECT * FROM events WHERE season = ? AND ongoing = 1 AND remote = 0').all(season) as EventRow[]).map(eventInfo);
}

export interface EventData {
	season: number;
	code: string;
	/** FTC Scout updatedAt of the event when fetched. */
	updatedAt: string;
	/** Used as the match date when FTC Scout has no result time. */
	end: string;
	matches: MatchRow[];
	teams: { number: number; name: string; stats: TeamEventStats | null }[];
	fetchedAt: string;
}

/** Replaces everything stored for one event in a single transaction. */
export function storeEvent(db: DB, e: EventData) {
	const delAlliances = db.prepare('DELETE FROM alliances WHERE season = ? AND event_code = ?');
	const delStats = db.prepare('DELETE FROM team_event_stats WHERE season = ? AND event_code = ?');
	const insAlliance = db.prepare(`
		INSERT INTO alliances (season, event_code, match_id, color, level, label, played_at, teams, total, np, penalty_by_opp, components, opp_total, rp)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`);
	const insStats = db.prepare(`
		INSERT INTO team_event_stats (season, event_code, team, rank, wins, losses, ties, qual_played, opr_np, opr_components, avg_np, rs)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`);
	const upTeam = db.prepare(
		'INSERT INTO teams (number, name) VALUES (?, ?) ON CONFLICT (number) DO UPDATE SET name = excluded.name'
	);
	const markFetched = db.prepare(
		'UPDATE events SET fetched_at = ?, fetched_updated_at = ? WHERE season = ? AND code = ?'
	);

	db.transaction(() => {
		delAlliances.run(e.season, e.code);
		delStats.run(e.season, e.code);
		for (const m of e.matches) {
			if (!m.played || !m.red.score || !m.blue.score) continue;
			const playedAt = m.postedAt ?? m.scheduledAt ?? `${e.end}T23:59:59Z`;
			for (const color of ['red', 'blue'] as const) {
				const own = m[color];
				const opp = m[color === 'red' ? 'blue' : 'red'];
				const s = own.score!;
				insAlliance.run(
					e.season,
					e.code,
					m.id,
					color,
					m.level,
					m.label,
					playedAt,
					JSON.stringify(own.teams.filter((t) => !t.noShow).map((t) => t.number)),
					s.total,
					s.np,
					s.penaltyByOpp,
					JSON.stringify(s.components),
					opp.score!.total,
					JSON.stringify(s.rp)
				);
			}
		}
		for (const t of e.teams) {
			upTeam.run(t.number, t.name);
			if (!t.stats) continue;
			const s = t.stats;
			insStats.run(
				e.season,
				e.code,
				t.number,
				s.rank,
				s.wins,
				s.losses,
				s.ties,
				s.played,
				s.oprNp,
				JSON.stringify(s.opr),
				s.avgNp,
				Number.isFinite(s.rs) ? s.rs : null
			);
		}
		markFetched.run(e.fetchedAt, e.updatedAt, e.season, e.code);
	})();
}

export function startRun(db: DB, mode: string, at: string): number {
	return Number(db.prepare('INSERT INTO ingest_runs (mode, started_at) VALUES (?, ?)').run(mode, at).lastInsertRowid);
}

export interface RunResult {
	at: string;
	requests: number;
	eventsRefreshed: number;
	newMatches: number;
	fetchMs: number;
	computeMs: number;
	error: string | null;
}

export function finishRun(db: DB, id: number, r: RunResult) {
	db.prepare(
		`UPDATE ingest_runs SET finished_at = ?, requests = ?, events_refreshed = ?, new_matches = ?, fetch_ms = ?,
		 compute_ms = ?, error = ? WHERE id = ?`
	).run(r.at, r.requests, r.eventsRefreshed, r.newMatches, r.fetchMs, r.computeMs, r.error, id);
}

/** Seasons with at least one stored played match, newest first. */
export function storedSeasons(db: DB): number[] {
	return (db.prepare('SELECT DISTINCT season FROM alliances ORDER BY season DESC').all() as { season: number }[]).map((r) => r.season);
}

/** Played matches stored (both alliances count as one match); all seasons when `season` is omitted. */
export function matchCount(db: DB, season?: number): number {
	const where = season === undefined ? '' : 'WHERE season = ?';
	const row = db
		.prepare(`SELECT COUNT(*) AS n FROM alliances ${where}`)
		.get(...(season === undefined ? [] : [season])) as { n: number };
	return row.n / 2;
}

/** Finished runs since `since` (ISO), for the status card. Budget cuts and rate limits don't count as failures. */
export function runHistory(db: DB, since: string) {
	const r = db
		.prepare(
			`SELECT COUNT(*) AS runs, SUM(error IS NOT NULL AND error NOT LIKE '%budget%' AND error NOT LIKE '%rate limited%') AS failed, COALESCE(SUM(new_matches), 0) AS newMatches,
			        COALESCE(SUM(requests), 0) AS requests, AVG(fetch_ms + compute_ms) AS avgMs
			 FROM ingest_runs WHERE finished_at IS NOT NULL AND started_at >= ?`
		)
		.get(since) as { runs: number; failed: number | null; newMatches: number; requests: number; avgMs: number | null };
	const lastFull = db
		.prepare(`SELECT finished_at FROM ingest_runs WHERE mode = 'full' AND finished_at IS NOT NULL ORDER BY id DESC LIMIT 1`)
		.get() as { finished_at: string } | undefined;
	const first = db.prepare('SELECT MIN(started_at) AS at FROM ingest_runs').get() as { at: string | null };
	return {
		runs: r.runs,
		failed: r.failed ?? 0,
		newMatches: r.newMatches,
		requests: r.requests,
		avgRunMs: r.avgMs === null ? null : Math.round(r.avgMs),
		lastFullRunAt: lastFull?.finished_at ?? null,
		trackingSince: first.at
	};
}
