import { histogram, mean, round, summary, weekStart } from './math.ts';
import { MIN_QUALS, recordTimelines } from './records.ts';
import type { AllianceRow, SeasonData, TeamEventRow, TeamRef } from './types.ts';

const matchKey = (a: AllianceRow) => `${a.event}/${a.matchId}`;

/** Per-week score trend, point sources, penalties and activity. Weeks start Monday (UTC). */
export function weekly(data: SeasonData, alliances: AllianceRow[]) {
	const byWeek = new Map<string, AllianceRow[]>();
	for (const a of alliances) {
		const w = weekStart(a.playedAt);
		const list = byWeek.get(w);
		if (list) list.push(a);
		else byWeek.set(w, [a]);
	}
	return [...byWeek.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([week, rows]) => {
			const quals = rows.filter((r) => r.level === 'Quals');
			const np = rows.map((r) => r.np);
			return {
				week,
				matches: new Set(rows.map(matchKey)).size,
				events: new Set(rows.map((r) => r.event)).size,
				teams: new Set(rows.flatMap((r) => r.teams)).size,
				np: { ...summary(np, [0.25, 0.5, 0.75, 0.9]), max: np.reduce((a, b) => Math.max(a, b)), mean: round(mean(np)) },
				qualsNp: quals.length ? summary(quals.map((r) => r.np), [0.5]) : null,
				components: Object.fromEntries(
					data.components.map((c) => [c.key, round(mean(rows.map((r) => r.components[c.key] ?? 0)))])
				),
				penaltyAvg: round(mean(rows.map((r) => r.penaltyByOpp)))
			};
		});
}

/** Best no-penalty OPR per team over events with at least MIN_QUALS quals. */
export function bestOprs(teamEvents: TeamEventRow[]): Map<number, TeamEventRow> {
	const best = new Map<number, TeamEventRow>();
	for (const t of teamEvents) {
		if (t.qualPlayed < MIN_QUALS) continue;
		const cur = best.get(t.team);
		if (!cur || t.oprNp > cur.oprNp) best.set(t.team, t);
	}
	return best;
}

export function oprDistribution(teamEvents: TeamEventRow[]) {
	const best = [...bestOprs(teamEvents).values()].map((t) => t.oprNp);
	const byMonth = new Map<string, number[]>();
	for (const t of teamEvents) {
		if (t.qualPlayed < MIN_QUALS) continue;
		const month = t.end.slice(0, 7);
		const list = byMonth.get(month);
		if (list) list.push(t.oprNp);
		else byMonth.set(month, [t.oprNp]);
	}
	return {
		minQuals: MIN_QUALS,
		teams: best.length,
		binWidth: 10,
		bins: histogram(best, 10),
		percentiles: summary(best, [0.1, 0.25, 0.5, 0.75, 0.9, 0.99]),
		// Every qualifying team-event that month, so it shows how the field moves through the season.
		byMonth: [...byMonth.entries()]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([month, values]) => ({ month, n: values.length, ...summary(values) }))
	};
}

/** Win margins (total points, penalties included since they decide the result) and red/blue balance. */
export function margins(alliances: AllianceRow[]) {
	const red = alliances.filter((a) => a.color === 'red');
	const diffs = red.map((a) => Math.abs(a.total - a.oppTotal));
	const redWins = red.filter((a) => a.total > a.oppTotal).length;
	const blueWins = red.filter((a) => a.total < a.oppTotal).length;
	return {
		matches: red.length,
		binWidth: 10,
		bins: histogram(diffs, 10),
		median: summary(diffs, [0.5]).p50,
		redWins,
		blueWins,
		ties: red.length - redWins - blueWins,
		redWinRate: redWins + blueWins ? round(redWins / (redWins + blueWins), 3) : null
	};
}

const LEADERS = 10;

/** Top alliance scores, top team OPRs, and the biggest OPR gains from a team's first to latest event. */
export function leaders(data: SeasonData, alliances: AllianceRow[], teamEvents: TeamEventRow[]) {
	const ref = (n: number): TeamRef => ({ number: n, name: data.teamNames.get(n) ?? '' });
	const eventName = (code: string) => data.events.get(code)?.name ?? code;

	const topScores = [...alliances]
		.sort((a, b) => b.np - a.np || a.playedAt.localeCompare(b.playedAt))
		.slice(0, LEADERS)
		.map((a) => ({
			value: a.np,
			components: a.components,
			teams: a.teams.map(ref),
			event: a.event,
			eventName: eventName(a.event),
			match: a.label,
			date: a.playedAt
		}));

	const topOprs = [...bestOprs(teamEvents).values()]
		.sort((a, b) => b.oprNp - a.oprNp)
		.slice(0, LEADERS)
		.map((t) => ({
			value: round(t.oprNp, 2),
			components: Object.fromEntries(Object.entries(t.opr).map(([k, v]) => [k, round(v, 2)])),
			team: ref(t.team),
			event: t.event,
			eventName: eventName(t.event),
			date: t.end
		}));

	const byTeam = new Map<number, TeamEventRow[]>();
	for (const t of teamEvents) {
		if (t.qualPlayed < MIN_QUALS) continue;
		const list = byTeam.get(t.team);
		if (list) list.push(t);
		else byTeam.set(t.team, [t]);
	}
	const biggestGains = [...byTeam.entries()]
		.filter(([, evs]) => evs.length >= 2)
		.map(([team, evs]) => {
			evs.sort((a, b) => a.end.localeCompare(b.end) || a.event.localeCompare(b.event));
			const first = evs[0];
			const latest = evs.at(-1)!;
			return {
				team: ref(team),
				gain: round(latest.oprNp - first.oprNp, 2),
				first: { value: round(first.oprNp, 2), event: first.event, eventName: eventName(first.event), date: first.end },
				latest: { value: round(latest.oprNp, 2), event: latest.event, eventName: eventName(latest.event), date: latest.end }
			};
		})
		.sort((a, b) => b.gain - a.gain)
		.slice(0, LEADERS);

	return { minQuals: MIN_QUALS, topScores, topOprs, biggestGains };
}

/** Region comparison over each region's own events (a team can appear in several regions). */
export function regions(data: SeasonData) {
	const codes = new Set(data.teamEvents.map((t) => t.region).filter((r): r is string => !!r));
	return [...codes]
		.map((region) => {
			const best = [...bestOprs(data.teamEvents.filter((t) => t.region === region)).values()].map((t) => t.oprNp);
			const events = [...data.events.values()].filter((e) => e.region === region).length;
			const { p50, p90 } = summary(best, [0.5, 0.9]);
			return { region, teams: best.length, events, p50, p90 };
		})
		.filter((r) => r.teams > 0)
		.sort((a, b) => b.p50 - a.p50);
}

/** Every per-scope file, keyed by file name. Scope 'all' is the whole season; others are one region. */
export function scopeFiles(data: SeasonData, region: string | null): Record<string, unknown> {
	const alliances = region ? data.alliances.filter((a) => a.region === region) : data.alliances;
	const teamEvents = region ? data.teamEvents.filter((t) => t.region === region) : data.teamEvents;
	return {
		'weekly.json': weekly(data, alliances),
		'opr-distribution.json': oprDistribution(teamEvents),
		'margins.json': margins(alliances),
		'leaders.json': leaders(data, alliances, teamEvents),
		'record-timelines.json': recordTimelines(data, alliances, teamEvents)
	};
}
