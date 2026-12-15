import { describe, expect, it } from 'vitest';
import { phi } from './matchup.ts';
import { allianceCount, bestOf3, draft, planPicks, replayLive, titleOdds, type DraftInput } from './allianceSelection.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('allianceCount', () => {
	it('follows the manual table', () => {
		expect([4, 10, 11, 20, 21, 40, 41, 64].map(allianceCount)).toEqual([2, 2, 4, 4, 6, 6, 8, 8]);
	});
});

describe('titleOdds', () => {
	const strengths = (n: number) => Array.from({ length: n }, (_, i) => [100 - i * 7, 50 - i * 3]);
	const model = (r: number[], b: number[]) => phi((sum(r) - sum(b)) / 30);

	it.each([2, 4, 6, 8])('is a probability distribution with %i alliances', (n) => {
		const odds = titleOdds(strengths(n), model);
		expect(sum(odds)).toBeCloseTo(1, 10);
		// Stronger seeds win more often here, since strength falls with seed.
		for (let i = 1; i < n; i++) expect(odds[i]).toBeLessThan(odds[i - 1]);
	});

	it('gives every alliance an equal shot in a 4-alliance coin-flip bracket', () => {
		const odds = titleOdds(strengths(4), () => 0.5);
		odds.forEach((p) => expect(p).toBeCloseTo(0.25, 10));
	});

	it('rewards the 6-alliance byes', () => {
		const odds = titleOdds(strengths(6), () => 0.5);
		expect(odds[0]).toBeGreaterThan(odds[3]);
		expect(odds[0]).toBeCloseTo(odds[1], 10);
	});

	it('crowns an unbeatable alliance', () => {
		const odds = titleOdds(strengths(8), (r, b) => (r[0] === 100 ? 1 : b[0] === 100 ? 0 : 0.5));
		expect(odds[0]).toBeCloseTo(1, 10);
	});

	it('uses best of 3 with 2 alliances', () => {
		expect(titleOdds([[1], [2]], () => 0.6)[0]).toBeCloseTo(bestOf3(0.6), 10);
		expect(bestOf3(0.6)).toBeCloseTo(0.648, 10);
	});
});

describe('draft', () => {
	// Team number = rank; strength set per test.
	const input = (me: number, strength: Record<number, number>, count = 2, seed: number | null = null): DraftInput => ({
		order: Object.keys(strength).map(Number),
		strength: (t) => strength[t],
		count,
		me,
		seed
	});

	it('promotes us when a lead above us is picked', () => {
		// Rank 1 takes rank 2 (strongest), so rank 3 leads alliance 2.
		const d = draft(input(3, { 1: 10, 2: 50, 3: 20, 4: 5, 5: 1 }), 4)!;
		expect(d.alliances).toEqual([
			[1, 2],
			[3, 4]
		]);
		expect(d.mySeed).toBe(2);
		expect(d.naturalLead).toBe(true);
	});

	it('keeps our candidate away from leads ahead of us', () => {
		// Rank 1 would take 4 (strongest) but we assume it's still there, so rank 1 takes 2 instead.
		const d = draft(input(3, { 1: 10, 2: 5, 3: 20, 4: 50, 5: 1 }), 4)!;
		expect(d.alliances).toEqual([
			[1, 2],
			[3, 4]
		]);
	});

	it("can't pick a team that leads before our turn", () => {
		expect(draft(input(3, { 1: 10, 2: 5, 3: 20, 4: 1, 5: 1 }), 2)).toBeNull();
	});

	it('forces us into the last seed when we rank too low to lead', () => {
		const d = draft(input(5, { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1 }), 6)!;
		expect(d.mySeed).toBe(2);
		expect(d.naturalLead).toBe(false);
		expect(d.alliances[1]).toEqual([5, 6]);
	});

	it('honors a fixed seed', () => {
		const d = draft(input(4, { 1: 9, 2: 8, 3: 7, 4: 6, 5: 5, 6: 4, 7: 3, 8: 2 }, 4, 1), 8)!;
		expect(d.mySeed).toBe(1);
		expect(d.alliances[0]).toEqual([4, 8]);
	});
});

describe('planPicks', () => {
	it('ranks the strongest available partner first and flags teams likely gone', () => {
		const strength: Record<number, number> = { 1: 30, 2: 28, 3: 26, 4: 25, 5: 40, 6: 10, 7: 9, 8: 8, 9: 7, 10: 6, 11: 5, 12: 4 };
		const order = Object.keys(strength).map(Number);
		const plan = planPicks(
			{ order, strength: (t) => strength[t], count: 4, me: 3, seed: null },
			(r, b) => phi((sum(r.map((t) => strength[t])) - sum(b.map((t) => strength[t]))) / 15)
		)!;
		expect(plan.mySeed).toBe(3);
		expect(plan.options[0].team).toBe(5);
		// Lead 1 takes 5 (strongest) in the greedy projection.
		expect(plan.options[0].goneTo).toBe(1);
		// Leads ahead of us can't be picked.
		expect(plan.options.some((o) => o.team === 1 || o.team === 2)).toBe(false);
		expect(plan.options.find((o) => o.team === 4)!.goneTo).toBe(2);
		expect(plan.options.find((o) => o.goneTo === null)!.team).toBe(6);
	});
});

describe('live selection', () => {
	const strength: Record<number, number> = { 1: 30, 2: 28, 3: 26, 4: 25, 5: 40, 6: 10, 7: 9, 8: 8, 9: 7, 10: 6, 11: 5, 12: 4 };
	const order = Object.keys(strength).map(Number);
	const wp = (r: number[], b: number[]) => phi((sum(r.map((t) => strength[t])) - sum(b.map((t) => strength[t]))) / 15);

	it('replays picks with lead promotion and drops invalid actions', () => {
		const s = replayLive(order, 4, [
			{ kind: 'decline', team: 5 },
			{ kind: 'pick', team: 5 }, // declined: can't be picked
			{ kind: 'pick', team: 2 }, // lead 1 takes lead 2, so 3 leads alliance 2
			{ kind: 'pick', team: 1 } // already on an alliance
		]);
		expect(s.formed).toEqual([[1, 2]]);
		expect(s.declined).toEqual(new Set([5]));
		expect(s.actions).toHaveLength(2);
		expect(s.onClock).toBe(3);
		expect(s.pickable).not.toContain(5);
	});

	it('re-ranks with locked picks and declines', () => {
		// Lead 1 picked 4 for real and 5 declined: 5 can't be our partner, and lead 2 is projected to take 6.
		const plan = planPicks(
			{ order, strength: (t) => strength[t], count: 4, me: 3, seed: null, locked: [4], declined: new Set([5]) },
			wp
		)!;
		expect(plan.mySeed).toBe(3);
		expect(plan.ahead[0]).toEqual([1, 4]);
		expect(plan.options.some((o) => o.team === 5 || o.team === 4)).toBe(false);
		expect(plan.options[0].team).toBe(6);
		expect(plan.options[0].goneTo).toBe(2);
	});

	it('reports our alliance once our pick is in', () => {
		const plan = planPicks({ order, strength: (t) => strength[t], count: 4, me: 3, seed: null, locked: [5, 4, 6] }, wp)!;
		expect(plan.done).toBe(true);
		expect(plan.options).toEqual([]);
		expect(plan.projected[2]).toEqual([3, 6]);
		expect(plan.odds).toBeGreaterThan(0);
	});
});
