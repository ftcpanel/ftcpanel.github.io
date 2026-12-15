// Prediction backtest: replays the site's matchup model (src/lib/model/matchup.ts) over every played
// match of the season, predicting each one from only the matches before it at its event, with each
// team's previous event as the prior. The same out-of-sample record the event pages show as "model
// called x/y", across the whole season.

import { ENGINES } from '../lab/engines.ts';
import type { Engine, SeasonResult } from '../lab/engine.ts';
import type { MatchRow } from '../../../src/lib/types.ts';
import { round, weekStart } from './math.ts';
import type { AllianceRow, SeasonData, TeamEventRow, TeamRef } from './types.ts';

export interface Prediction {
	event: string;
	region: string | null;
	label: string;
	level: string;
	date: string;
	red: number[];
	blue: number[];
	/** Pre-match probability that red wins. */
	pRed: number;
	redPred: number;
	bluePred: number;
	redNp: number;
	blueNp: number;
	winner: 'red' | 'blue' | 'tie';
	confidence: 'low' | 'medium' | 'high';
	/**
	 * Fewest matches any team on the field had played this season before this match (earlier events'
	 * quals plus this event's earlier matches): how much the model had to go on for its least-known team.
	 */
	minPlayed: number;
}

/** "Experienced" slice of the backtest: every team on the field had played at least this many matches. */
export const EXPERIENCED_MIN_MATCHES = 5;

/** One event's alliance rows as the site's MatchRow (only the fields the models read), in play order. */
export function toMatchRows(rows: AllianceRow[]): MatchRow[] {
	const byMatch = new Map<number, { red?: AllianceRow; blue?: AllianceRow }>();
	for (const a of rows) {
		const m = byMatch.get(a.matchId) ?? {};
		m[a.color] = a;
		byMatch.set(a.matchId, m);
	}
	const side = (a: AllianceRow) => ({
		teams: a.teams.map((number) => ({ number, noShow: false, surrogate: false, dq: false })),
		score: { total: a.total, np: a.np, penaltyByOpp: a.penaltyByOpp, components: a.components, rp: a.rp ?? {}, breakdown: [], tiebreakers: [] }
	});
	return [...byMatch.entries()]
		.filter(([, m]) => m.red && m.blue)
		.sort(([ia, a], [ib, b]) => a.red!.playedAt.localeCompare(b.red!.playedAt) || ia - ib)
		.map(([id, { red, blue }]) => ({
			id,
			level: red!.level,
			series: 0,
			matchNum: 0,
			label: red!.label,
			played: true,
			scheduledAt: null,
			postedAt: red!.playedAt,
			red: side(red!),
			blue: side(blue!),
			winner: red!.total > blue!.total ? 'red' : red!.total < blue!.total ? 'blue' : 'tie'
		})) as unknown as MatchRow[];
}

export interface PredictOptions {
	/** Only events in this region. */
	region?: string | null;
}

/** Every played match of the season, predicted out of sample by `engine` (default: the site's model). */
export function predictSeason(data: SeasonData, engine: Engine = ENGINES[0], opts: PredictOptions = {}): Prediction[] {
	const components = data.components.map((c) => c.key);
	const byTeam = new Map<number, TeamEventRow[]>();
	for (const t of [...data.teamEvents].sort((a, b) => a.end.localeCompare(b.end))) {
		const list = byTeam.get(t.team);
		if (list) list.push(t);
		else byTeam.set(t.team, [t]);
	}
	const byEvent = new Map<string, AllianceRow[]>();
	for (const a of data.alliances) {
		if (opts.region && a.region !== opts.region) continue;
		const list = byEvent.get(a.event);
		if (list) list.push(a);
		else byEvent.set(a.event, [a]);
	}

	// All alliance results by day, for engines that rate teams season-wide (only days before an event).
	const season: SeasonResult[] = data.alliances
		.filter((a) => a.teams.length)
		.map((a) => ({ date: a.playedAt.slice(0, 10), teams: a.teams, np: a.np, components: a.components }))
		.sort((a, b) => a.date.localeCompare(b.date));
	const seasonBefore = (start: string) => {
		let lo = 0;
		let hi = season.length;
		while (lo < hi) {
			const mid = (lo + hi) >> 1;
			if (season[mid].date < start) lo = mid + 1;
			else hi = mid;
		}
		return season.slice(0, lo);
	};

	const out: Prediction[] = [];
	for (const [code, rows] of byEvent) {
		const meta = data.events.get(code);
		const start = meta?.start ?? '';
		const matches = toMatchRows(rows);
		const teams = [...new Set(rows.flatMap((r) => r.teams))];
		const predict = engine.forEvent({
			season: data.season,
			event: code,
			start,
			region: meta?.region ?? null,
			components,
			teams,
			// Strictly before: an event's own final stats would leak its results into the prior.
			history: (team) => (byTeam.get(team) ?? []).filter((e) => e.end < start),
			seasonBefore: () => seasonBefore(start)
		});
		// Matches played before this event (earlier events' quals), then counted up as the event goes.
		const played = new Map<number, number>(
			teams.map((t) => [t, (byTeam.get(t) ?? []).filter((e) => e.end < start).reduce((s, e) => s + e.qualPlayed, 0)])
		);
		for (let i = 0; i < matches.length; i++) {
			const m = matches[i];
			const red = m.red.teams.map((t) => t.number);
			const blue = m.blue.teams.map((t) => t.number);
			const minPlayed = Math.min(...[...red, ...blue].map((t) => played.get(t) ?? 0));
			for (const t of [...red, ...blue]) played.set(t, (played.get(t) ?? 0) + 1);
			const p = predict(matches.slice(0, i), red, blue);
			if (!p) continue;
			out.push({
				event: code,
				region: meta?.region ?? null,
				label: m.label,
				level: m.level,
				date: (m.postedAt ?? '').slice(0, 10),
				red,
				blue,
				pRed: p.pRed,
				redPred: p.red,
				bluePred: p.blue,
				redNp: m.red.score!.np,
				blueNp: m.blue.score!.np,
				winner: m.winner as Prediction['winner'],
				confidence: p.confidence ?? 'medium',
				minPlayed
			});
		}
	}
	return out;
}

const pct = (a: number, b: number) => (b ? round((a / b) * 100, 1) : null);

/** Accuracy, calibration and skew of a set of predictions. */
export function backtestSummary(data: SeasonData, preds: Prediction[]) {
	const decided = preds.filter((p) => p.winner !== 'tie');
	const fav = (p: Prediction) => Math.max(p.pRed, 1 - p.pRed);
	const called = (p: Prediction) => (p.pRed >= 0.5) === (p.winner === 'red');
	const record = (list: Prediction[]) => {
		const d = list.filter((p) => p.winner !== 'tie');
		const c = d.filter(called).length;
		return { matches: d.length, called: c, accuracy: pct(c, d.length) };
	};

	// Calibration: predicted favorite chance vs how often the favorite actually won.
	const buckets = [50, 60, 70, 80, 90].map((lo) => {
		const inBucket = decided.filter((p) => fav(p) * 100 >= lo && (lo === 90 ? true : fav(p) * 100 < lo + 10));
		const won = inBucket.filter(called).length;
		return {
			from: lo,
			to: lo + 10,
			matches: inBucket.length,
			predicted: inBucket.length ? round((inBucket.reduce((s, p) => s + fav(p), 0) / inBucket.length) * 100, 1) : null,
			actual: pct(won, inBucket.length)
		};
	});

	const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
	const avgFav = mean(decided.map(fav)) * 100;
	const favWon = pct(decided.filter(called).length, decided.length) ?? 0;
	const brier = mean(decided.map((p) => (p.pRed - (p.winner === 'red' ? 1 : 0)) ** 2));
	// Score skew: predicted minus actual no-penalty score, per alliance.
	const errors = preds.flatMap((p) => [p.redPred - p.redNp, p.bluePred - p.blueNp]);
	const redShare = pct(decided.filter((p) => p.winner === 'red').length, decided.length);

	const weeks = new Map<string, Prediction[]>();
	for (const p of preds) {
		const w = weekStart(p.date);
		const list = weeks.get(w);
		if (list) list.push(p);
		else weeks.set(w, [p]);
	}

	const ref = (n: number): TeamRef => ({ number: n, name: data.teamNames.get(n) ?? '' });
	const upsets = decided
		.filter((p) => !called(p))
		.sort((a, b) => fav(b) - fav(a))
		.slice(0, 10)
		.map((p) => ({
			favorite: p.pRed >= 0.5 ? 'red' : 'blue',
			chance: round(fav(p) * 100, 1),
			red: { teams: p.red.map(ref), predicted: round(p.redPred), actual: p.redNp },
			blue: { teams: p.blue.map(ref), predicted: round(p.bluePred), actual: p.blueNp },
			event: p.event,
			eventName: data.events.get(p.event)?.name ?? p.event,
			match: p.label,
			date: p.date
		}));

	// Headline numbers for a subset, so "all matches" and "experienced teams" can sit side by side.
	const slice = (list: Prediction[]) => {
		const d = list.filter((p) => p.winner !== 'tie');
		const e = list.flatMap((p) => [p.redPred - p.redNp, p.bluePred - p.blueNp]);
		return {
			...record(list),
			brier: round(mean(d.map((p) => (p.pRed - (p.winner === 'red' ? 1 : 0)) ** 2)), 3),
			favorite: {
				predicted: round(mean(d.map(fav)) * 100, 1),
				actual: pct(d.filter(called).length, d.length) ?? 0,
				skew: round(mean(d.map(fav)) * 100 - (pct(d.filter(called).length, d.length) ?? 0), 1)
			},
			score: { bias: round(mean(e)), meanAbsError: round(mean(e.map(Math.abs))) }
		};
	};

	return {
		...record(preds),
		ties: preds.length - decided.length,
		slices: [
			{ key: 'all', label: 'all matches', ...slice(preds) },
			{
				key: 'experienced',
				label: `every team ${EXPERIENCED_MIN_MATCHES}+ matches`,
				minMatches: EXPERIENCED_MIN_MATCHES,
				...slice(preds.filter((p) => p.minPlayed >= EXPERIENCED_MIN_MATCHES))
			}
		],
		brier: round(brier, 3),
		// Skew toward win/lose: how sure the model was of its favorite vs how often the favorite won.
		// Positive = overconfident (predicts wins too strongly), negative = underconfident.
		favorite: { predicted: round(avgFav, 1), actual: favWon, skew: round(avgFav - favWon, 1) },
		red: { predicted: round(mean(decided.map((p) => p.pRed)) * 100, 1), actual: redShare },
		score: { bias: round(mean(errors)), meanAbsError: round(mean(errors.map(Math.abs))) },
		calibration: buckets,
		byConfidence: (['low', 'medium', 'high'] as const).map((c) => ({ confidence: c, ...record(preds.filter((p) => p.confidence === c)) })),
		byLevel: [
			{ level: 'quals', ...record(preds.filter((p) => p.level === 'Quals')) },
			{ level: 'playoffs', ...record(preds.filter((p) => p.level !== 'Quals')) }
		],
		byWeek: [...weeks.entries()]
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([week, list]) => ({ week, ...record(list) })),
		upsets
	};
}
