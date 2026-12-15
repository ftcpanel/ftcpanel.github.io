// Every team-page stat after each of a team's qualification matches, across the season's events:
// OPR (total and per scoring component), RS, RP OPR, DPR, adjusted DPR and CWM. Drives the team
// page's header chart, which can switch between them.
//
// Per event, after each of the team's matches the fits use that event's
// quals played up to that match, and the team's last match at an event uses every played qual, so
// that point equals the event value shown elsewhere. Power ratings come from computePowerRatings on
// the same prefix; RS is the running average of the ranking points the team earned (surrogate
// matches don't count, a DQ earns 0), which matches FTC Scout except for referee-awarded RP.

import { compareMatches, type SeasonInfo } from '#lib/seasons/index.ts';
import type { MatchRow } from '#lib/types.ts';
import { computePowerRatings } from './powerRatings.ts';
import { allianceRp } from './rankings.ts';

export interface StatPoint {
	event: string;
	label: string;
	/** First of the team's matches at this event. */
	first: boolean;
	/** Keyed by 'total', each season component key, and the advanced stat keys (rs, rpOpr, dpr, adjDpr, ccwm). */
	values: Record<string, number>;
}

export function statHistory(team: number, events: { code: string; matches: MatchRow[] }[], season: SeasonInfo): StatPoint[] {
	const out: StatPoint[] = [];
	for (const ev of events) {
		const quals = ev.matches.filter((m) => m.played && m.level === 'Quals' && m.red.score && m.blue.score).sort(compareMatches);
		const mine = quals.flatMap((m, i) => ([...m.red.teams, ...m.blue.teams].some((t) => t.number === team) ? [i] : []));
		if (!mine.length) continue;

		// Running RS: the team's own ranking points in its counted matches so far.
		let rpSum = 0;
		let rpN = 0;
		const point = (upTo: number, rs: number): Record<string, number> => {
			const prefix = quals.slice(0, upTo + 1);
			const r = computePowerRatings(prefix, [], 'quals', undefined, season).get(team);
			const values: Record<string, number> = {
				total: r?.oprNp ?? NaN,
				rs,
				rpOpr: r?.rpOpr ?? NaN,
				dpr: r?.dpr ?? NaN,
				adjDpr: r?.adjDpr ?? NaN,
				ccwm: r?.ccwm ?? NaN
			};
			for (const c of season.components) values[c.key] = componentOpr(prefix, team, c.key);
			return values;
		};

		const last = mine.at(-1)!;
		for (const i of mine) {
			const m = quals[i];
			const side = m.red.teams.some((t) => t.number === team) ? m.red : m.blue;
			const opp = side === m.red ? m.blue : m.red;
			const me = side.teams.find((t) => t.number === team)!;
			if (!me.surrogate) {
				rpSum += me.dq ? 0 : allianceRp(side.score!, opp.score!, season);
				rpN++;
			}
			const rs = rpN ? rpSum / rpN : NaN;
			// The last point fits every played qual (later matches by others still move the team's ratings).
			out.push({ event: ev.code, label: m.label, first: i === mine[0], values: point(i === last ? quals.length - 1 : i, rs) });
		}
	}
	return out;
}

/** OPR on one scoring component, same fit as total OPR. */
function componentOpr(matches: MatchRow[], team: number, key: string): number {
	// Reuse the power-rating fit by swapping each alliance's np for the component's points.
	const swapped = matches.map((m) => ({
		...m,
		red: { ...m.red, score: m.red.score && { ...m.red.score, np: m.red.score.components[key] ?? 0 } },
		blue: { ...m.blue, score: m.blue.score && { ...m.blue.score, np: m.blue.score.components[key] ?? 0 } }
	}));
	return computePowerRatings(swapped, []).get(team)?.oprNp ?? NaN;
}
