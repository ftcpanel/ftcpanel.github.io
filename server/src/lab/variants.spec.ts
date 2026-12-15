import { describe, expect, it } from 'vitest';
import type { MatchRow } from '../../../src/lib/types.ts';
import type { TeamEventRow } from '../stats/types.ts';
import type { EventContext } from './engine.ts';
import { engineByName } from './engines.ts';
import { kalmanEngine, parseEngine, ridgeEngine } from './variants.ts';

// A small synthetic event: 12 teams of known strength, 3 per alliance, 20 matches, plus earlier
// events for most teams.
function fixture() {
	let seed = 7;
	const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
	const teams = Array.from({ length: 12 }, (_, i) => 100 + i);
	const strength = new Map(teams.map((t, i) => [t, 10 + 3 * i]));
	const side = (ts: number[]) => {
		const auto = ts.reduce((s, t) => s + strength.get(t)! * 0.3, 0) + 6 * (rand() - 0.5);
		const teleop = ts.reduce((s, t) => s + strength.get(t)! * 0.7, 0) + 10 * (rand() - 0.5);
		const components = { auto, teleop, endgame: 0 };
		const np = auto + teleop;
		return { teams: ts.map((number) => ({ number, noShow: false, surrogate: false, dq: false })), score: { total: np, np, components } };
	};
	const matches = Array.from({ length: 20 }, (_, i) => {
		const shuffled = [...teams].sort(() => rand() - 0.5);
		const red = side(shuffled.slice(0, 3));
		const blue = side(shuffled.slice(3, 6));
		return { id: i, level: i < 16 ? 'Quals' : 'DoubleElim', label: `Q${i}`, played: true, red, blue } as unknown as MatchRow;
	});
	const history = (team: number): TeamEventRow[] =>
		team % 4 === 0
			? []
			: [1, 2].map((k) => ({
					team,
					event: `E${k}`,
					end: `2026-11-0${k}`,
					region: null,
					qualPlayed: 5,
					oprNp: strength.get(team)! * (0.8 + 0.1 * k),
					opr: { auto: strength.get(team)! * 0.3, teleop: strength.get(team)! * 0.6, endgame: 0 },
					rs: null
				}));
	const ctx: EventContext = {
		season: 2026,
		event: 'X',
		start: '2026-12-01',
		region: null,
		components: ['auto', 'teleop', 'endgame'],
		teams,
		history
	};
	return { ctx, matches };
}

function replay(name: string) {
	const { ctx, matches } = fixture();
	const engine = engineByName(name)!;
	const predict = engine.forEvent(ctx);
	return matches.map((m, i) => predict(matches.slice(0, i), m.red.teams.map((t) => t.number), m.blue.teams.map((t) => t.number)));
}

describe('variant engines', () => {
	it('ridge with default options reproduces v1', () => {
		const a = replay('v1');
		const b = replay('ridge:lambda=1.5');
		expect(b).toHaveLength(a.length);
		a.forEach((p, i) => {
			expect(b[i]!.pRed).toBeCloseTo(p!.pRed, 10);
			expect(b[i]!.red).toBeCloseTo(p!.red, 8);
			expect(b[i]!.blue).toBeCloseTo(p!.blue, 8);
		});
	});

	it('every registered variant returns valid probabilities', () => {
		for (const name of ['m1-quals-fit', 'm3-blend-prior', 'm5-rookie-prior', 'm8-preq-sigma', 'm9-posterior', 'm10-kalman', 'v2']) {
			for (const p of replay(name)) {
				expect(p).not.toBeNull();
				expect(p!.pRed).toBeGreaterThan(0);
				expect(p!.pRed).toBeLessThan(1);
				expect(Number.isFinite(p!.red + p!.blue)).toBe(true);
			}
		}
	});

	it('recentering moves scores but not the favorite', () => {
		const { ctx, matches } = fixture();
		const plain = ridgeEngine('a', '', {}).forEvent(ctx);
		const centered = ridgeEngine('b', '', { recenter: true }).forEvent(ctx);
		const red = [100, 101, 102];
		const blue = [109, 110, 111];
		const p = plain(matches.slice(0, 15), red, blue)!;
		const q = centered(matches.slice(0, 15), red, blue)!;
		expect(q.red - q.blue).toBeCloseTo(p.red - p.blue, 6);
		expect(q.pRed < 0.5).toBe(p.pRed < 0.5);
	});

	it('parses ad-hoc specs', () => {
		expect(parseEngine('ridge:lambda=2,qualsOnly=1')?.name).toBe('ridge:lambda=2,qualsOnly=1');
		expect(parseEngine('kalman:q=0.1')).toBeDefined();
		expect(parseEngine('nope')).toBeUndefined();
		expect(kalmanEngine('k', '').name).toBe('k');
	});
});
