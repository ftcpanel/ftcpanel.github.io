// A team's no-penalty OPR after each of its qualification matches, across the season's events.
//
// Per event, OPR is the same least-squares fit FTC Scout uses (quals only, one row per alliance,
// no-show teams kept; see powerRatings.ts). After each of the team's matches the fit uses that
// event's quals played up to that match. The team's last match at an event uses every played qual,
// since later matches by other teams still move its OPR; that point equals the event OPR shown
// elsewhere. Normal equations are accumulated match by match, so each point is one small solve.

import { compareMatches } from '#lib/seasons/index.ts';
import type { MatchRow } from '#lib/types.ts';
import { solveSpd } from './linalg.ts';

const EPSILON = 1e-6;

export interface OprPoint {
	/** Event code the match belongs to. */
	event: string;
	/** Match label, e.g. "Q12". */
	label: string;
	opr: number;
	/** First of the team's matches at this event. */
	first: boolean;
}

export function oprHistory(team: number, events: { code: string; matches: MatchRow[] }[]): OprPoint[] {
	const out: OprPoint[] = [];
	for (const ev of events) {
		const quals = ev.matches
			.filter((m) => m.played && m.level === 'Quals' && m.red.score && m.blue.score)
			.sort(compareMatches);
		const mine = quals.flatMap((m, i) =>
			[...m.red.teams, ...m.blue.teams].some((t) => t.number === team) ? [i] : []
		);
		if (!mine.length) continue;

		const ids = [...new Set(quals.flatMap((m) => [...m.red.teams, ...m.blue.teams].map((t) => t.number)))];
		const index = new Map(ids.map((t, i) => [t, i]));
		const n = ids.length;
		const M = new Float64Array(n * n);
		const b = new Float64Array(n);
		for (let i = 0; i < n; i++) M[i * n + i] = EPSILON;
		const me = index.get(team)!;
		const solve = () => solveSpd(M, n, [b])[0][me];

		const last = mine.at(-1)!;
		quals.forEach((m, i) => {
			for (const side of [m.red, m.blue]) {
				const idx = side.teams.map((t) => index.get(t.number)!);
				for (const r of idx) {
					for (const c of idx) M[r * n + c] += 1;
					b[r] += side.score!.np;
				}
			}
			if (mine.includes(i) && i !== last) {
				out.push({ event: ev.code, label: m.label, opr: solve(), first: i === mine[0] });
			}
		});
		out.push({ event: ev.code, label: quals[last].label, opr: solve(), first: last === mine[0] });
	}
	return out;
}
