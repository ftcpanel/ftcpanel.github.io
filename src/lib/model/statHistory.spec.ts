import { describe, expect, it } from 'vitest';
import type { MatchRow } from '#lib/types.ts';
import { seasonInfo } from '#lib/seasons/index.ts';
import { statHistory } from './statHistory.ts';
import { computePowerRatings } from './powerRatings.ts';

const strength: Record<number, number> = { 1: 40, 2: 30, 3: 25, 4: 20, 5: 15, 6: 10 };

function match(id: number, red: number[], blue: number[], level: MatchRow['level'] = 'Quals', played = true): MatchRow {
	const side = (teams: number[], k: number) => {
		const np = teams.reduce((s, t) => s + strength[t], 0) + k;
		return {
			teams: teams.map((number) => ({ number, role: 'Solo' as const, surrogate: false, noShow: false, dq: false })),
			score: played ? { total: np, np, penaltyByOpp: 0, components: { auto: Math.round(np / 4) }, rp: {}, breakdown: [], tiebreakers: [] } : null
		};
	};
	return {
		id,
		level,
		series: 0,
		matchNum: id,
		label: `Q${id}`,
		played,
		scheduledAt: null,
		postedAt: null,
		red: side(red, (id % 3) - 1),
		blue: side(blue, 1 - (id % 3)),
		winner: null
	};
}

// Two events; team 1 plays 4 quals at A (plus a playoff and an unplayed match), 3 at B.
const eventA = [
	match(1, [1, 2], [3, 4]),
	match(2, [5, 6], [1, 3]),
	match(3, [2, 4], [5, 6]),
	match(4, [1, 5], [2, 6]),
	match(5, [3, 6], [4, 5]),
	match(6, [1, 4], [2, 3]),
	match(7, [2, 5], [3, 6]),
	match(8, [1, 2], [5, 6], 'DoubleElim'),
	match(9, [1, 6], [2, 4], 'Quals', false)
];
const eventB = [
	match(1, [1, 6], [2, 5]),
	match(2, [3, 4], [1, 2]),
	match(3, [5, 6], [3, 4]),
	match(4, [1, 3], [4, 6]),
	match(5, [2, 3], [5, 6])
];

const season = seasonInfo(2026);

describe('statHistory', () => {
	const points = statHistory(
		1,
		[
			{ code: 'A', matches: eventA },
			{ code: 'B', matches: eventB },
			{ code: 'C', matches: [match(1, [2, 3], [4, 5])] }
		],
		season
	);

	it('has one point per played qual of the team, in event order', () => {
		expect(points.map((p) => `${p.event}:${p.label}`)).toEqual(['A:Q1', 'A:Q2', 'A:Q4', 'A:Q6', 'B:Q1', 'B:Q2', 'B:Q4']);
		expect(points.map((p) => p.first)).toEqual([true, false, false, false, true, false, false]);
	});

	it("ends each event at that event's full qualification ratings", () => {
		const fullA = computePowerRatings(eventA, [1, 2, 3, 4, 5, 6], 'quals', undefined, season).get(1)!;
		const fullB = computePowerRatings(eventB, [1, 2, 3, 4, 5, 6], 'quals', undefined, season).get(1)!;
		for (const k of ['oprNp', 'dpr', 'adjDpr', 'ccwm', 'rpOpr'] as const) {
			expect(points[3].values[k === 'oprNp' ? 'total' : k]).toBeCloseTo(fullA[k], 6);
			expect(points[6].values[k === 'oprNp' ? 'total' : k]).toBeCloseTo(fullB[k], 6);
		}
	});

	it('uses only the quals played so far for earlier points', () => {
		const sofar = computePowerRatings(eventA.slice(0, 4), [1, 2, 3, 4, 5, 6]).get(1)!.oprNp;
		expect(points[2].values.total).toBeCloseTo(sofar, 6);
		for (const p of points) for (const v of Object.values(p.values)) expect(Number.isFinite(v)).toBe(true);
	});

	it('tracks RS as the running average of ranking points earned', () => {
		// Team 1's first match: red 1+2 (70) beats blue 3+4 (45).
		const rp = (own: number, opp: number) => (own > opp ? season.winRp.win : own === opp ? season.winRp.tie : 0);
		expect(points[0].values.rs).toBe(rp(70 + 0, 45 + 0));
	});

	it('fits component OPRs too', () => {
		expect(points[3].values.auto).toBeGreaterThan(0);
	});

	it('returns nothing for a team with no played quals', () => {
		expect(statHistory(99, [{ code: 'A', matches: eventA }], season)).toEqual([]);
	});
});
