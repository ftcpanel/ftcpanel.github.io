import { seasonInfo } from '../../../src/lib/seasons/index.ts';
import type { DB } from '../db.ts';
import type { AllianceRow, EventMeta, SeasonData, TeamEventRow } from './types.ts';

/** Everything the statistics need for one season, read from SQLite into memory (a season is tens of MB at most). */
export function loadSeason(db: DB, season: number): SeasonData {
	const info = seasonInfo(season);

	const events = new Map<string, EventMeta>();
	for (const e of db
		.prepare('SELECT code, name, region_code, start, end FROM events WHERE season = ?')
		.all(season) as { code: string; name: string; region_code: string | null; start: string; end: string }[]) {
		events.set(e.code, { name: e.name, region: e.region_code, start: e.start, end: e.end });
	}

	const alliances: AllianceRow[] = (
		db
			.prepare(
				`SELECT a.*, e.region_code FROM alliances a
				 JOIN events e ON e.season = a.season AND e.code = a.event_code
				 WHERE a.season = ? AND e.remote = 0`
			)
			.all(season) as Record<string, never>[]
	).map((r) => ({
		event: r.event_code,
		matchId: r.match_id,
		color: r.color,
		level: r.level,
		label: r.label,
		playedAt: r.played_at,
		teams: JSON.parse(r.teams),
		total: r.total,
		np: r.np,
		penaltyByOpp: r.penalty_by_opp,
		components: JSON.parse(r.components),
		oppTotal: r.opp_total,
		region: r.region_code,
		rp: r.rp == null ? null : JSON.parse(r.rp)
	}));

	const teamEvents: TeamEventRow[] = (
		db
			.prepare(
				`SELECT s.*, e.end, e.region_code FROM team_event_stats s
				 JOIN events e ON e.season = s.season AND e.code = s.event_code
				 WHERE s.season = ? AND e.remote = 0`
			)
			.all(season) as Record<string, never>[]
	).map((r) => ({
		team: r.team,
		event: r.event_code,
		end: r.end,
		region: r.region_code,
		qualPlayed: r.qual_played,
		oprNp: r.opr_np,
		opr: JSON.parse(r.opr_components),
		rs: r.rs ?? null
	}));

	const teamNames = new Map<number, string>();
	for (const t of db.prepare('SELECT number, name FROM teams').all() as { number: number; name: string }[]) {
		teamNames.set(t.number, t.name);
	}

	return {
		season,
		components: info.components.map((c) => ({ key: c.key, label: c.label })),
		alliances,
		teamEvents,
		events,
		teamNames
	};
}
