import { describe, expect, it } from 'vitest';
import { advancedSummary, ratingsFile, teamEventAdv } from './ratings.ts';
import type { AllianceRow, SeasonData, TeamEventRow } from './types.ts';

// Six teams, every pairing of two vs two once: team strength = its number × 10 points.
const teams = [1, 2, 3, 4, 5, 6];
function season(withRp: boolean): SeasonData {
	const alliances: AllianceRow[] = [];
	let id = 0;
	const pairs = teams.flatMap((a, i) => teams.slice(i + 1).map((b) => [a, b]));
	for (const red of pairs) {
		for (const blue of pairs) {
			if (red.some((t) => blue.includes(t)) || red[0] > blue[0]) continue;
			id++;
			const np = (ts: number[]) => ts.reduce((s, t) => s + t * 10, 0);
			for (const [color, own, opp] of [
				['red', red, blue],
				['blue', blue, red]
			] as const) {
				alliances.push({
					event: 'E1',
					matchId: id,
					color,
					level: 'Quals',
					label: `Q${id}`,
					playedAt: `2026-11-07T15:${String(id % 60).padStart(2, '0')}:00Z`,
					teams: [...own],
					total: np(own),
					np: np(own),
					penaltyByOpp: 0,
					components: { auto: 0, teleop: np(own), endgame: 0 },
					oppTotal: np(opp),
					region: 'R',
					rp: withRp ? {} : null
				});
			}
		}
	}
	const teamEvents: TeamEventRow[] = teams.map((t) => ({
		team: t,
		event: 'E1',
		end: '2026-11-07',
		region: 'R',
		qualPlayed: 10,
		oprNp: t * 10,
		opr: { auto: 0, teleop: t * 10, endgame: 0 },
		rs: t / 2
	}));
	return {
		season: 2026,
		components: [],
		alliances,
		teamEvents,
		events: new Map([['E1', { name: 'Event 1', region: 'R', start: '2026-11-07', end: '2026-11-07' }]]),
		teamNames: new Map(teams.map((t) => [t, `Team ${t}`]))
	};
}

describe('teamEventAdv', () => {
	it('fits CCWM, DPR and RP OPR per team-event, and keeps FTC Scout RS', () => {
		const rows = teamEventAdv(season(true));
		const by = new Map(rows.map((r) => [r.team, r.values]));
		expect(by.get(6)!.ccwm!).toBeGreaterThan(by.get(1)!.ccwm!);
		expect(by.get(6)!.rpOpr!).toBeGreaterThan(by.get(1)!.rpOpr!);
		expect(by.get(3)!.rs).toBe(1.5);
		for (const r of rows) expect(r.values.ccwm).toBeCloseTo(r.oprNp - r.values.dpr!, 0);
	});

	it('leaves RP OPR empty when the event has rows without RP flags', () => {
		for (const r of teamEventAdv(season(false))) {
			expect(r.values.rpOpr).toBeNull();
			expect(r.values.ccwm).not.toBeNull();
		}
	});
});

describe('advancedSummary', () => {
	it('ranks DPR lowest first and CCWM highest first', () => {
		const data = season(true);
		const rows = teamEventAdv(data);
		const s = advancedSummary(data, rows);
		const dpr = s.metrics.dpr.top.map((r) => r.value);
		expect(dpr).toEqual([...dpr].sort((a, b) => a - b));
		expect(s.metrics.ccwm.top[0].team.number).toBe(6);
		expect(s.metrics.ccwm.teams).toBe(6);
	});
});

describe('ratingsFile', () => {
	it('writes one row per team-event in column order', () => {
		const data = season(true);
		const f = ratingsFile(data, teamEventAdv(data));
		expect(f.rows).toHaveLength(6);
		expect(f.columns.slice(0, 4)).toEqual(['team', 'event', 'qualPlayed', 'oprNp']);
		expect(f.events.E1[0]).toBe('Event 1');
	});
});
