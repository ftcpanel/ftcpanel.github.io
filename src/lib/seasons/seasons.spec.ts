import { describe, expect, it } from 'vitest';
import type { MatchFieldsFragment, TeamStatsFragment } from '#lib/api/gql/graphql.ts';
import { allianceRp } from '#lib/model/rankings.ts';
import { SEASONS, seasonInfo, normalizeMatch, normalizeStats } from './index.ts';
// One real played match (with penalties where the event had any) and one team's stats per past season,
// copied from FTC Scout and trimmed to the fields the fragments ask for.
import fixtures from './fixtures/past-seasons.json';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('season adapters', () => {
	it('cover every FTC Scout season, newest first', () => {
		expect(SEASONS).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019]);
		for (const s of SEASONS) expect(seasonInfo(s).components.map((c) => c.key)).toEqual(['auto', 'teleop', 'endgame']);
	});

	for (const [season, f] of Object.entries(fixtures)) {
		it(`normalize ${season} matches and stats`, () => {
			const m = normalizeMatch(f.match as unknown as MatchFieldsFragment);
			for (const side of [m.red, m.blue]) {
				const s = side.score!;
				expect(s).not.toBeNull();
				expect(sum(Object.values(s.components))).toBe(s.np);
				expect(sum(s.breakdown.map(([, v]) => v))).toBe(s.np);
				expect(s.np + s.penaltyByOpp).toBe(s.total);
				expect(s.tiebreakers).toHaveLength(seasonInfo(Number(season)).tiebreakers.length);
			}
			expect(m.winner).not.toBeNull();

			const st = normalizeStats(f.stats as unknown as TeamStatsFragment)!;
			expect(st).not.toBeNull();
			expect(sum(Object.values(st.opr))).toBeCloseTo(st.oprNp, 6);
			expect(Object.keys(st.rpRate)).toEqual(seasonInfo(Number(season)).rps.map((r) => r.key));
		});
	}

	it('rank 2020 and 2021 by score', () => {
		const m = normalizeMatch(fixtures['2021'].match as unknown as MatchFieldsFragment);
		expect(allianceRp(m.red.score!, m.blue.score!, seasonInfo(2021))).toBe(m.red.score!.total);
	});
});
