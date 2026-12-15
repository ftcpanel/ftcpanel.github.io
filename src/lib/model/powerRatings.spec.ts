import { describe, expect, it } from 'vitest';
import type { MatchRow } from '#lib/types.ts';
import { seasonInfo } from '#lib/seasons/index.ts';
import { computePowerRatings } from './powerRatings.ts';

// Known per-team offense (points scored) and defense (points allowed vs an average defender;
// sums to 0, negative = good defense).
const truth: Record<number, { o: number; d: number }> = {
	1: { o: 40, d: -6 },
	2: { o: 30, d: 4 },
	3: { o: 25, d: -2 },
	4: { o: 20, d: 5 },
	5: { o: 15, d: -4 },
	6: { o: 12, d: 3 },
	7: { o: 8, d: -3 },
	8: { o: 5, d: 3 }
};
const teams = Object.keys(truth).map(Number);

/** Alliance np score = own offense + opposing defense (+ optional deterministic noise). */
function match(id: number, red: number[], blue: number[], noise = 0, level: MatchRow['level'] = 'Quals'): MatchRow {
	const score = (own: number[], opp: number[], k: number) => {
		const np = own.reduce((s, t) => s + truth[t].o, 0) + opp.reduce((s, t) => s + truth[t].d, 0) + k;
		return { total: np, np, penaltyByOpp: 0, components: {}, rp: {}, breakdown: [], tiebreakers: [] };
	};
	const side = (own: number[], opp: number[], k: number) => ({
		teams: own.map((number) => ({ number, role: 'Solo' as const, surrogate: false, noShow: false, dq: false })),
		score: score(own, opp, k)
	});
	return {
		id,
		level,
		series: 0,
		matchNum: id,
		label: `Q${id}`,
		played: true,
		scheduledAt: null,
		postedAt: null,
		red: side(red, blue, noise),
		blue: side(blue, red, -noise),
		winner: null
	};
}

/** Every distinct 2v2 matchup among the 8 teams (210 matches): a fully balanced schedule. */
function roundRobin(): MatchRow[] {
	const pairs: [number, number][] = [];
	for (let i = 0; i < teams.length; i++)
		for (let j = i + 1; j < teams.length; j++) pairs.push([teams[i], teams[j]]);
	const out: MatchRow[] = [];
	for (let a = 0; a < pairs.length; a++)
		for (let b = a + 1; b < pairs.length; b++) {
			const [r, s] = [pairs[a], pairs[b]];
			if (r.some((t) => s.includes(t))) continue;
			// Small deterministic noise so the fit is not trivially exact.
			out.push(match(out.length + 1, r, s, ((out.length * 7) % 5) - 2));
		}
	return out;
}

/** A realistic-size qualifier: 12 seeded-random matches per team, no noise. */
function sparseSchedule(perTeam: number, seed = 7): MatchRow[] {
	let x = seed;
	const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
	const out: MatchRow[] = [];
	for (let round = 0; round < (perTeam * teams.length) / 4; round++) {
		const order = [...teams].sort(() => rand() - 0.5);
		out.push(match(out.length + 1, order.slice(0, 2), order.slice(2, 4)));
	}
	return out;
}

const matches = roundRobin();
const ratings = computePowerRatings(matches, teams);
const meanOver = (f: (t: number) => number) => teams.reduce((s, t) => s + f(t), 0) / teams.length;

describe('computePowerRatings', () => {
	// In a fully balanced schedule a team faces every other team equally often but never itself,
	// so the plain fits pick up a third of the other side's term: OPR = o − d/3 and
	// DPR = d − o/3 + const. Adjusted DPR models both sides jointly and recovers d itself.
	it('recovers offense in local OPR', () => {
		for (const t of teams) expect(ratings.get(t)!.oprNp).toBeCloseTo(truth[t].o - truth[t].d / 3, 0);
	});

	it('recovers defense in DPR, up to the balanced-schedule offset', () => {
		const c = meanOver((t) => ratings.get(t)!.dpr - truth[t].d + truth[t].o / 3);
		for (const t of teams) {
			expect(ratings.get(t)!.dpr).toBeCloseTo(truth[t].d - truth[t].o / 3 + c, 0);
		}
		// Lower DPR = fewer points allowed: the best defender (team 1) beats the worst (team 4)
		// even though team 1 also has the best offense.
		expect(ratings.get(1)!.dpr).toBeLessThan(ratings.get(4)!.dpr);
	});

	it('recovers defense in adjusted DPR', () => {
		for (const t of teams) expect(Math.abs(ratings.get(t)!.adjDpr - truth[t].d)).toBeLessThan(0.3);
		expect(Math.abs(meanOver((t) => ratings.get(t)!.adjDpr))).toBeLessThan(0.1);
	});

	it('recovers adjusted DPR on a sparse, qualifier-sized schedule', () => {
		const r = computePowerRatings(sparseSchedule(12), teams);
		for (const t of teams) expect(Math.abs(r.get(t)!.adjDpr - truth[t].d)).toBeLessThan(1.5);
	});

	it('gives CCWM = OPR − DPR', () => {
		for (const t of teams) {
			const r = ratings.get(t)!;
			expect(r.ccwm).toBeCloseTo(r.oprNp - r.dpr, 6);
		}
	});

	it('counts alliance results per team', () => {
		for (const t of teams) expect(ratings.get(t)!.matches).toBe(105);
	});

	it('uses qualification matches only, like FTC Scout OPR', () => {
		const playoff = match(999, [1, 2], [7, 8], 500, 'DoubleElim');
		const withPlayoff = computePowerRatings([...matches, playoff], teams);
		expect(withPlayoff.get(1)!.oprNp).toBeCloseTo(ratings.get(1)!.oprNp, 9);
		const all = computePowerRatings([...matches, playoff], teams, 'all');
		expect(all.get(1)!.oprNp).toBeGreaterThan(ratings.get(1)!.oprNp);
	});

	it('keeps no-show teams in their alliance, like FTC Scout OPR', () => {
		const m = match(1, [1, 2], [3, 4]);
		m.red.teams[1].noShow = true;
		const r = computePowerRatings([m], [1, 2, 3, 4]);
		expect(r.get(2)!.matches).toBe(1);
		expect(Number.isFinite(r.get(2)!.oprNp)).toBe(true);
	});

	it('returns NaN for every team when no match has been played', () => {
		const unplayed = { ...match(1, [1, 2], [3, 4]), played: false };
		for (const input of [[], [unplayed]]) {
			const r = computePowerRatings(input, [1, 2, 3, 4]);
			expect(r.size).toBe(4);
			for (const v of r.values()) {
				expect(v.oprNp).toBeNaN();
				expect(v.dpr).toBeNaN();
				expect(v.ccwm).toBeNaN();
				expect(v.adjDpr).toBeNaN();
				expect(v.matches).toBe(0);
			}
		}
	});

	it('returns finite numbers after a single match', () => {
		const r = computePowerRatings([match(1, [1, 2], [3, 4])], [1, 2, 3, 4, 5]);
		for (const t of [1, 2, 3, 4]) {
			const v = r.get(t)!;
			for (const x of [v.oprNp, v.dpr, v.ccwm, v.adjDpr]) expect(Number.isFinite(x)).toBe(true);
			expect(v.matches).toBe(1);
		}
		expect(r.get(5)!.oprNp).toBeNaN();
	});
});

describe('RP OPR', () => {
	const season = seasonInfo(2026);

	it('is only computed when the season (its RP rules) is known', () => {
		const matches = roundRobin();
		expect(computePowerRatings(matches, teams).get(1)!.rpOpr).toBeNaN();
		expect(Number.isFinite(computePowerRatings(matches, teams, 'quals', undefined, season).get(1)!.rpOpr)).toBe(true);
	});

	it('credits teams that win more with more ranking points', () => {
		const r = computePowerRatings(roundRobin(), teams, 'quals', undefined, season);
		// Strongest offense wins most often; weakest least. No bonus RPs here, so only win/tie RP count.
		expect(r.get(1)!.rpOpr).toBeGreaterThan(r.get(8)!.rpOpr);
		const total = teams.reduce((s, t) => s + r.get(t)!.rpOpr, 0);
		// Every match hands out 3 RP (one win) or 2 (a tie), split between two 2-team alliances.
		expect(total / teams.length).toBeGreaterThan(0.4);
		expect(total / teams.length).toBeLessThan(0.8);
	});
});
