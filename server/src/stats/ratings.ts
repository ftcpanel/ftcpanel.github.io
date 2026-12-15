// Advanced stats per team per event (RS, RP OPR, DPR, adjusted DPR, CCWM), fitted with the site's own
// model (src/lib/model/powerRatings.ts) so the leaderboards, team pages and Global Breakdown agree with
// the event pages. Quals only, like FTC Scout's OPR.
//
// Two differences from the event page, both small: no-show teams are not stored, so they are left out
// of their alliance's row here; and RP OPR needs RP flags, which rows stored before they were kept lack
// (those events get RP OPR null until the nightly full run refetches them).

import { ADV_METRICS, beats, type AdvKey } from '../../../src/lib/model/advanced.ts';
import { computePowerRatings } from '../../../src/lib/model/powerRatings.ts';
import { seasonInfo } from '../../../src/lib/seasons/index.ts';
import { toMatchRows } from './backtest.ts';
import { histogram, niceWidth, round, summary } from './math.ts';
import { MIN_QUALS } from './records.ts';
import type { AllianceRow, SeasonData, TeamEventRow, TeamRef } from './types.ts';

/** One team's advanced stats at one event; null where unknown. */
export interface TeamEventAdv {
	team: number;
	event: string;
	region: string | null;
	end: string;
	qualPlayed: number;
	oprNp: number;
	values: Record<AdvKey, number | null>;
}

const finite = (v: number | undefined | null, digits: number) => (v != null && Number.isFinite(v) ? round(v, digits) : null);

/** Every stored team-event with its advanced stats. */
export function teamEventAdv(data: SeasonData): TeamEventAdv[] {
	const season = seasonInfo(data.season);
	const byEvent = new Map<string, AllianceRow[]>();
	for (const a of data.alliances) {
		const list = byEvent.get(a.event);
		if (list) list.push(a);
		else byEvent.set(a.event, [a]);
	}
	const fits = new Map<string, ReturnType<typeof computePowerRatings>>();
	for (const [code, rows] of byEvent) {
		// RP OPR only when every alliance has its RP flags, else it would count missing flags as zero.
		const hasRp = rows.every((r) => r.rp !== null);
		fits.set(code, computePowerRatings(toMatchRows(rows), [], 'quals', undefined, hasRp ? season : undefined));
	}
	const out: TeamEventAdv[] = [];
	for (const t of data.teamEvents) {
		if (t.qualPlayed <= 0) continue;
		const r = fits.get(t.event)?.get(t.team);
		out.push({
			team: t.team,
			event: t.event,
			region: t.region,
			end: t.end,
			qualPlayed: t.qualPlayed,
			oprNp: t.oprNp,
			values: {
				rs: finite(t.rs, 2),
				rpOpr: finite(r?.rpOpr, 2),
				dpr: finite(r?.dpr, 2),
				adjDpr: finite(r?.adjDpr, 2),
				ccwm: finite(r?.ccwm, 2)
			}
		});
	}
	return out;
}

/**
 * `{season}/ratings.json`: every team-event's advanced stats, for the site's leaderboards, team cards
 * and compare page. Arrays instead of objects keep it small (~20k rows by the end of a season).
 */
export function ratingsFile(data: SeasonData, rows: TeamEventAdv[]) {
	const used = new Set(rows.map((r) => r.event));
	return {
		metrics: ADV_METRICS.map((m) => m.key),
		columns: ['team', 'event', 'qualPlayed', 'oprNp', ...ADV_METRICS.map((m) => m.key)],
		/** code: [name, region, end date] */
		events: Object.fromEntries(
			[...used].sort().map((code) => {
				const e = data.events.get(code);
				return [code, [e?.name ?? code, e?.region ?? null, e?.end ?? null]];
			})
		),
		rows: rows.map((r) => [r.team, r.event, r.qualPlayed, round(r.oprNp, 2), ...ADV_METRICS.map((m) => r.values[m.key])])
	};
}

const LEADERS = 10;

/**
 * `{season}/{scope}/advanced.json`: per metric, each team's best event (lowest DPR / adj DPR, highest
 * otherwise; events with at least MIN_QUALS quals), as a histogram with percentiles, plus the top 10.
 */
export function advancedSummary(data: SeasonData, rows: TeamEventAdv[]) {
	const ref = (n: number): TeamRef => ({ number: n, name: data.teamNames.get(n) ?? '' });
	const eventName = (code: string) => data.events.get(code)?.name ?? code;
	const qualifying = rows.filter((r) => r.qualPlayed >= MIN_QUALS);
	const metrics = Object.fromEntries(
		ADV_METRICS.map((m) => {
			const best = new Map<number, TeamEventAdv>();
			for (const r of qualifying) {
				const v = r.values[m.key];
				if (v === null) continue;
				const cur = best.get(r.team);
				if (!cur || beats(m, v, cur.values[m.key]!)) best.set(r.team, r);
			}
			const list = [...best.values()];
			const values = list.map((r) => r.values[m.key]!);
			const width = niceWidth(values, 30, m.digits >= 2 ? 0.05 : 0.5);
			const sorted = [...list].sort((a, b) => (m.lower ? a.values[m.key]! - b.values[m.key]! : b.values[m.key]! - a.values[m.key]!));
			return [
				m.key,
				{
					teams: values.length,
					binWidth: width,
					bins: histogram(values, width),
					percentiles: summary(values, [0.01, 0.1, 0.25, 0.5, 0.75, 0.9, 0.99], m.digits),
					top: sorted.slice(0, LEADERS).map((r) => ({
						value: r.values[m.key]!,
						team: ref(r.team),
						event: r.event,
						eventName: eventName(r.event),
						date: r.end
					}))
				}
			];
		})
	);
	return { minQuals: MIN_QUALS, metrics };
}
