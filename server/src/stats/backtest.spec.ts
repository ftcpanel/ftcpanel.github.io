import { describe, expect, it } from 'vitest';
import { backtestSummary, predictSeason } from './backtest.ts';
import type { AllianceRow, SeasonData } from './types.ts';

/** One event where team strength is exactly its number / 10 per component, so the model learns it fast. */
function season(): SeasonData {
	const teams = [10, 20, 30, 40, 50, 60, 70, 80];
	const strength = (t: number) => t / 10;
	const alliances: AllianceRow[] = [];
	let id = 0;
	for (let round = 0; round < 6; round++) {
		for (let k = 0; k < 2; k++) {
			const shuffled = [...teams].sort((a, b) => ((a * (round + 3) + k) % 7) - ((b * (round + 3) + k) % 7));
			const red = shuffled.slice(0, 2);
			const blue = shuffled.slice(2, 4);
			const score = (ts: number[]) => ts.reduce((s, t) => s + strength(t), 0);
			const comp = (ts: number[]) => ({ auto: score(ts), teleop: score(ts), endgame: score(ts) });
			const np = (ts: number[]) => score(ts) * 3;
			id++;
			const at = `2026-11-0${1 + Math.floor(round / 3)}T1${round}:0${k}:00Z`;
			for (const [color, mine, theirs] of [
				['red', red, blue],
				['blue', blue, red]
			] as const) {
				alliances.push({
					event: 'E1',
					matchId: id,
					color,
					level: 'Quals',
					label: `Q${id}`,
					playedAt: at,
					teams: mine,
					total: np(mine),
					np: np(mine),
					penaltyByOpp: 0,
					components: comp(mine),
					oppTotal: np(theirs),
					region: 'R1',
					rp: {}
				});
			}
		}
	}
	return {
		season: 2026,
		components: [
			{ key: 'auto', label: 'auto' },
			{ key: 'teleop', label: 'teleop' },
			{ key: 'endgame', label: 'endgame' }
		],
		alliances,
		teamEvents: [],
		events: new Map([['E1', { name: 'Event One', region: 'R1', start: '2026-11-01', end: '2026-11-02' }]]),
		teamNames: new Map(teams.map((t) => [t, `team ${t}`]))
	};
}

describe('prediction backtest', () => {
	it('predicts each match only from the matches before it', () => {
		const preds = predictSeason(season());
		// The first match has no earlier matches and no priors, so it is skipped.
		expect(preds).toHaveLength(11);
		expect(preds[0].label).toBe('Q2');
	});

	it('summarizes accuracy, calibration and skew', () => {
		const data = season();
		const s = backtestSummary(data, predictSeason(data));
		expect(s.matches + s.ties).toBe(11);
		expect(s.accuracy).toBeGreaterThan(50);
		expect(s.calibration.reduce((n, b) => n + b.matches, 0)).toBe(s.matches);
		expect(s.favorite.skew).toBeCloseTo(s.favorite.predicted - s.favorite.actual, 1);
		expect(s.byLevel[0]).toMatchObject({ level: 'quals', matches: s.matches });
		expect(s.upsets.every((u) => u.chance >= 50)).toBe(true);
		const [all, experienced] = s.slices;
		expect(all).toMatchObject({ key: 'all', matches: s.matches, called: s.called });
		expect(experienced.key).toBe('experienced');
		expect(experienced.matches).toBeLessThanOrEqual(s.matches);
	});

	it('counts how many matches the least-played team had before each match', () => {
		const data = season();
		const preds = predictSeason(data);
		expect(preds.every((p) => p.minPlayed >= 0)).toBe(true);
		// Played counts only go up through an event.
		expect(preds.at(-1)!.minPlayed).toBeGreaterThanOrEqual(preds[0].minPlayed);
	});
});
