import { histogram, mean, niceWidth, round, summary, weekStart } from './math.ts';
import { MIN_QUALS, recordTimelines } from './records.ts';
import type { AllianceRow, SeasonData, TeamEventRow, TeamRef } from './types.ts';

const matchKey = (a: AllianceRow) => `${a.event}/${a.matchId}`;

function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
	const out = new Map<string, T[]>();
	for (const item of items) {
		const k = key(item);
		const list = out.get(k);
		if (list) list.push(item);
		else out.set(k, [item]);
	}
	return out;
}

const maxOf = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);

/** 'total' plus the season's component keys: the metrics OPR stats are split by. */
export const metricsOf = (data: SeasonData) => [{ key: 'total', label: 'Total' }, ...data.components];

/** A team-event's no-penalty OPR for a metric. */
export const oprOf = (t: TeamEventRow, metric: string) => (metric === 'total' ? t.oprNp : (t.opr[metric] ?? 0));

/** Per-week score trend, point sources, penalties and activity. Weeks start Monday (UTC). */
export function weekly(data: SeasonData, alliances: AllianceRow[]) {
	return [...groupBy(alliances, (a) => weekStart(a.playedAt)).entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([week, rows]) => {
			const quals = rows.filter((r) => r.level === 'Quals');
			const np = rows.map((r) => r.np);
			return {
				week,
				matches: new Set(rows.map(matchKey)).size,
				events: new Set(rows.map((r) => r.event)).size,
				teams: new Set(rows.flatMap((r) => r.teams)).size,
				np: { ...summary(np, [0.25, 0.5, 0.75, 0.9]), max: maxOf(np), mean: round(mean(np)) },
				qualsNp: quals.length ? summary(quals.map((r) => r.np), [0.5]) : null,
				components: Object.fromEntries(
					data.components.map((c) => [c.key, round(mean(rows.map((r) => r.components[c.key] ?? 0)))])
				),
				penaltyAvg: round(mean(rows.map((r) => r.penaltyByOpp)))
			};
		});
}

const qualifying = (teamEvents: TeamEventRow[]) => teamEvents.filter((t) => t.qualPlayed >= MIN_QUALS);

/** Each team's best event for a metric, over events with at least MIN_QUALS quals. */
export function bestBy(teamEvents: TeamEventRow[], metric = 'total'): Map<number, TeamEventRow> {
	const best = new Map<number, TeamEventRow>();
	for (const t of qualifying(teamEvents)) {
		const cur = best.get(t.team);
		if (!cur || oprOf(t, metric) > oprOf(cur, metric)) best.set(t.team, t);
	}
	return best;
}

/** Each team's best total OPR. */
export const bestOprs = (teamEvents: TeamEventRow[]) => bestBy(teamEvents, 'total');

function topOf(rows: TeamEventRow[], metric: string): TeamEventRow | null {
	return rows.reduce<TeamEventRow | null>((a, t) => (!a || oprOf(t, metric) > oprOf(a, metric) ? t : a), null);
}

export function oprDistribution(data: SeasonData, teamEvents: TeamEventRow[]) {
	const ref = (n: number): TeamRef => ({ number: n, name: data.teamNames.get(n) ?? '' });
	const byMetric = Object.fromEntries(
		metricsOf(data).map(({ key }) => {
			const rows = [...bestBy(teamEvents, key).values()];
			const values = rows.map((t) => oprOf(t, key));
			const width = niceWidth(values);
			const top = topOf(rows, key);
			return [
				key,
				{
					teams: values.length,
					binWidth: width,
					bins: histogram(values, width),
					percentiles: summary(values, [0.1, 0.25, 0.5, 0.75, 0.9, 0.99]),
					best: top
						? {
								value: round(oprOf(top, key), 2),
								team: ref(top.team),
								event: top.event,
								eventName: data.events.get(top.event)?.name ?? top.event
							}
						: null
				}
			];
		})
	);
	// Every qualifying team-event, in the week its event ended: how the whole field moves.
	const byWeek = [...groupBy(qualifying(teamEvents), (t) => weekStart(t.end)).entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([week, rows]) => {
			const values = rows.map((t) => t.oprNp);
			const top = topOf(rows, 'total')!;
			return { week, n: values.length, ...summary(values), max: round(top.oprNp, 1), maxTeam: ref(top.team) };
		});
	const total = byMetric.total;
	return {
		minQuals: MIN_QUALS,
		metrics: metricsOf(data),
		byMetric,
		byWeek,
		// Total-OPR fields at the top level, as in the first version of this file.
		teams: total.teams,
		binWidth: total.binWidth,
		bins: total.bins,
		percentiles: total.percentiles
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
		max: diffs.length ? maxOf(diffs) : null,
		redWins,
		blueWins,
		ties: red.length - redWins - blueWins,
		redWinRate: redWins + blueWins ? round(redWins / (redWins + blueWins), 3) : null
	};
}

/** Both alliances of each played match. */
function matchesOf(alliances: AllianceRow[]) {
	const out: { red: AllianceRow; blue: AllianceRow }[] = [];
	for (const rows of groupBy(alliances, matchKey).values()) {
		const red = rows.find((r) => r.color === 'red');
		const blue = rows.find((r) => r.color === 'blue');
		if (red && blue) out.push({ red, blue });
	}
	return out;
}

const LEADERS = 10;

/** Top alliance scores, top team OPRs per metric, most penalties, and the biggest OPR gains. */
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

	const topOprsFor = (metric: string) =>
		[...bestBy(teamEvents, metric).values()]
			.sort((a, b) => oprOf(b, metric) - oprOf(a, metric))
			.slice(0, LEADERS)
			.map((t) => ({
				value: round(oprOf(t, metric), 2),
				components: Object.fromEntries(Object.entries(t.opr).map(([k, v]) => [k, round(v, 2)])),
				team: ref(t.team),
				event: t.event,
				eventName: eventName(t.event),
				date: t.end
			}));
	const topOprsByMetric = Object.fromEntries(metricsOf(data).map(({ key }) => [key, topOprsFor(key)]));

	// Penalty points in one match, both alliances' fouls together. `penaltyByOpp` is what an alliance
	// was awarded for its opponent's fouls, so each side committed what the other side was awarded.
	const topPenalties = matchesOf(alliances)
		.map(({ red, blue }) => ({ red, blue, value: red.penaltyByOpp + blue.penaltyByOpp }))
		.filter((m) => m.value > 0)
		.sort((a, b) => b.value - a.value || a.red.playedAt.localeCompare(b.red.playedAt))
		.slice(0, LEADERS)
		.map(({ red, blue, value }) => ({
			value,
			red: { teams: red.teams.map(ref), committed: blue.penaltyByOpp, total: red.total, np: red.np },
			blue: { teams: blue.teams.map(ref), committed: red.penaltyByOpp, total: blue.total, np: blue.np },
			event: red.event,
			eventName: eventName(red.event),
			match: red.label,
			date: red.playedAt
		}));

	const biggestGains = [...groupBy(qualifying(teamEvents), (t) => String(t.team)).entries()]
		.filter(([, evs]) => evs.length >= 2)
		.map(([team, evs]) => {
			evs.sort((a, b) => a.end.localeCompare(b.end) || a.event.localeCompare(b.event));
			const first = evs[0];
			const latest = evs.at(-1)!;
			return {
				team: ref(Number(team)),
				gain: round(latest.oprNp - first.oprNp, 2),
				first: { value: round(first.oprNp, 2), event: first.event, eventName: eventName(first.event), date: first.end },
				latest: { value: round(latest.oprNp, 2), event: latest.event, eventName: eventName(latest.event), date: latest.end }
			};
		})
		.sort((a, b) => b.gain - a.gain)
		.slice(0, LEADERS);

	return { minQuals: MIN_QUALS, topScores, topOprs: topOprsByMetric.total, topOprsByMetric, topPenalties, biggestGains };
}

/** Region comparison over each region's own events (a team can appear in several regions). */
export function regions(data: SeasonData) {
	const codes = new Set(data.teamEvents.map((t) => t.region).filter((r): r is string => !!r));
	return [...codes]
		.map((region) => {
			const best = [...bestOprs(data.teamEvents.filter((t) => t.region === region)).values()];
			const values = best.map((t) => t.oprNp);
			const events = [...data.events.values()].filter((e) => e.region === region).length;
			const { p50, p90 } = summary(values, [0.5, 0.9]);
			const top = topOf(best, 'total');
			return {
				region,
				teams: values.length,
				events,
				p50,
				p90,
				max: top ? round(top.oprNp, 1) : null,
				maxTeam: top ? { number: top.team, name: data.teamNames.get(top.team) ?? '' } : null
			};
		})
		.filter((r) => r.teams > 0)
		.sort((a, b) => b.p50 - a.p50);
}

/**
 * Rows behind the histograms, fetched only when someone opens a bar: every team's best OPR per
 * metric, and every match's result. Arrays instead of objects keep the files small.
 */
export function drilldown(data: SeasonData, alliances: AllianceRow[], teamEvents: TeamEventRow[]) {
	const metrics = metricsOf(data).map((m) => m.key);
	const bests = metrics.map((m) => bestBy(teamEvents, m));
	const used = new Set<string>();
	const oprRows = [...bests[0].keys()]
		.sort((a, b) => a - b)
		.map((team) => [
			team,
			data.teamNames.get(team) ?? '',
			...bests.map((best, i) => {
				const t = best.get(team);
				if (!t) return null;
				used.add(t.event);
				return [round(oprOf(t, metrics[i]), 2), t.event];
			})
		]);
	const matchRows = matchesOf(alliances).map(({ red, blue }) => {
		used.add(red.event);
		return [red.event, red.label, red.playedAt.slice(0, 10), red.teams, blue.teams, red.total, blue.total];
	});
	const events = Object.fromEntries([...used].sort().map((code) => [code, data.events.get(code)?.name ?? code]));
	return {
		'opr-teams.json': { metrics, columns: ['team', 'name', ...metrics.map((m) => `${m} [opr, event]`)], events, rows: oprRows },
		'margin-matches.json': {
			columns: ['event', 'match', 'date', 'redTeams', 'blueTeams', 'redTotal', 'blueTotal'],
			events,
			rows: matchRows
		}
	};
}

/** Every per-scope file, keyed by file name. Scope 'all' is the whole season; others are one region. */
export function scopeFiles(data: SeasonData, region: string | null): Record<string, unknown> {
	const alliances = region ? data.alliances.filter((a) => a.region === region) : data.alliances;
	const teamEvents = region ? data.teamEvents.filter((t) => t.region === region) : data.teamEvents;
	return {
		'weekly.json': weekly(data, alliances),
		'opr-distribution.json': oprDistribution(data, teamEvents),
		'margins.json': margins(alliances),
		'leaders.json': leaders(data, alliances, teamEvents),
		'record-timelines.json': recordTimelines(data, alliances, teamEvents),
		...drilldown(data, alliances, teamEvents)
	};
}
