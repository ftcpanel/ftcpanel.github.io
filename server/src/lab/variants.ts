// Configurable engines for the mutation study (see ./README.md). `ridge` re-implements the site's
// model (src/lib/model/matchup.ts) with every assumption exposed as an option; with the defaults it
// reproduces v1 exactly (checked in variants.spec.ts). `kalman` is a sequential, EPA-style rating.
//
// Any option set can be run from the CLI without editing code:
//   npm run lab -- --engines v1,ridge:lambda=2.5,ridge:qualsOnly=1,kalman:q=0.5

import { phi } from '../../../src/lib/model/matchup.ts';
import { solveSpd } from '../../../src/lib/model/linalg.ts';
import type { MatchRow } from '../../../src/lib/types.ts';
import type { TeamEventRow } from '../stats/types.ts';
import type { Engine, EnginePrediction, EventContext, MatchPredictor, SeasonResult } from './engine.ts';

export interface RidgeOptions {
	/** Prior weight, in matches. v1: 1.5. */
	lambda: number;
	/** Fit only on qualification matches (playoffs are still predicted). v1: false. */
	qualsOnly: boolean;
	/**
	 * Prior from earlier events. 'latest' = most recent event (v1). 'blend' = average of every earlier
	 * event, weighted by quals played × `blendDecay`^(events since).
	 */
	prior: 'latest' | 'blend' | 'season';
	blendDecay: number;
	/**
	 * prior = 'season': ridge OPR over every alliance result this season before the event (all
	 * events, so strength links across fields), shrunk toward the field by `seasonLambda` matches,
	 * older results down-weighted by exp(−days / seasonTau) (0 = no decay). Evidence = weighted
	 * matches played.
	 */
	seasonLambda: number;
	seasonTau: number;
	/**
	 * Scale each team's prior weight by how much evidence is behind it: λ × clamp(quals in the prior /
	 * `evidenceRef`, 0.5, 2.5). 0 = off (v1).
	 */
	evidenceRef: number;
	/** Prior for teams with no earlier event, as a fraction of the per-team field mean. v1: 1. */
	rookieFrac: number;
	/** Inflate priors by this fraction per week between the prior event and this one. v1: 0. */
	growth: number;
	/** In-event recency: a match's weight is exp(−(matches since) / tau). 0 = off (v1). */
	tau: number;
	/**
	 * How the score SD is measured. 'insample' = residual SD of the fit with a dof correction (v1).
	 * 'prequential' = the SD of this engine's own pre-match errors at this event so far, blended
	 * with the early guess as if it were `sigmaPrior` alliance results.
	 */
	sigma: 'insample' | 'prequential';
	sigmaPrior: number;
	/** Early σ = earlyFrac × mean alliance score + earlyAdd. v1: 0.3, 5. */
	earlyFrac: number;
	earlyAdd: number;
	/** Multiply the final margin SD. v1: 1. */
	sigmaScale: number;
	/** Add the fit's own uncertainty to the margin variance: σ²·(2 + xᵀM⁻¹x). v1: false. */
	posterior: boolean;
	/**
	 * Shift every team's strength by the same amount so the fit's mean alliance prediction matches the
	 * mean actual score so far. Doesn't change margins (equal-size alliances), only score predictions.
	 */
	recenter: boolean;
	/** Shrink earlier-event priors toward the field mean: field + ρ·(prior − field). v1: 1. */
	priorShrink: number;
	/**
	 * Penalties decide real results but predictions are no-penalty. 'var' adds the event's penalty
	 * variance to the margin; 'opr' also fits each team's penalty points given (ridge, shrunk by
	 * `penaltyLambda`) and shifts the margin by the expected penalty difference.
	 */
	penalty: 'off' | 'var' | 'opr';
	penaltyLambda: number;
	/** Alliance score SD ∝ (predicted / mean)^hetero. 0 = one σ for every alliance (v1). */
	hetero: number;
	/** Win probability curve. v1: normal. */
	link: 'normal' | 'logistic';
}

export const V1_OPTIONS: RidgeOptions = {
	lambda: 1.5,
	qualsOnly: false,
	prior: 'latest',
	blendDecay: 0.5,
	seasonLambda: 2,
	seasonTau: 0,
	evidenceRef: 0,
	rookieFrac: 1,
	growth: 0,
	tau: 0,
	sigma: 'insample',
	sigmaPrior: 12,
	earlyFrac: 0.3,
	earlyAdd: 5,
	sigmaScale: 1,
	posterior: false,
	recenter: false,
	priorShrink: 1,
	penalty: 'off',
	penaltyLambda: 6,
	hetero: 0,
	link: 'normal'
};

const MIN_ROWS_FOR_SIGMA = 12;
const WEEK_MS = 7 * 24 * 3600 * 1000;

interface Prior {
	values: Record<string, number>;
	/** Multiplies λ for this team. */
	weight: number;
}

interface Row {
	teams: number[];
	values: Record<string, number>;
	np: number;
	/** Penalty points this alliance gave the other side (opponent total − opponent np). */
	given: number;
	age: number;
}

interface SeasonFit {
	values: Map<number, Record<string, number>>;
	evidence: Map<number, number>;
}

/** Matrix-free conjugate gradient for the season ridge (thousands of teams, sparse rows). */
export function fitSeason(results: SeasonResult[], start: string, comps: string[], lambda: number, tau: number): SeasonFit {
	const index = new Map<number, number>();
	for (const r of results) for (const t of r.teams) if (!index.has(t)) index.set(t, index.size);
	const n = index.size;
	const t0 = Date.parse(start);
	const rows = results.map((r) => ({
		idx: r.teams.map((t) => index.get(t)!),
		w: tau ? Math.exp(-Math.max(0, (t0 - Date.parse(r.date)) / 86400000) / tau) : 1,
		r
	}));
	const evidence = new Float64Array(n);
	for (const row of rows) for (const i of row.idx) evidence[i] += row.w;
	const values = new Map<number, Record<string, number>>();
	const ev = new Map<number, number>();
	for (const [t, i] of index) {
		values.set(t, {});
		ev.set(t, evidence[i]);
	}
	if (!n) return { values, evidence: ev };
	const slots = rows.reduce((s, row) => s + row.w * row.idx.length, 0);
	const apply = (x: Float64Array, out: Float64Array) => {
		for (let i = 0; i < n; i++) out[i] = lambda * x[i];
		for (const row of rows) {
			let s = 0;
			for (const i of row.idx) s += x[i];
			s *= row.w;
			for (const i of row.idx) out[i] += s;
		}
	};
	for (const c of comps) {
		const field = rows.reduce((s, row) => s + row.w * (row.r.components[c] ?? 0), 0) / slots;
		const b = new Float64Array(n).fill(lambda * field);
		for (const row of rows) for (const i of row.idx) b[i] += row.w * (row.r.components[c] ?? 0);
		// CG from x = field.
		const x = new Float64Array(n).fill(field);
		const Ax = new Float64Array(n);
		apply(x, Ax);
		const r = new Float64Array(n);
		for (let i = 0; i < n; i++) r[i] = b[i] - Ax[i];
		const p = Float64Array.from(r);
		const Ap = new Float64Array(n);
		let rr = r.reduce((s, v) => s + v * v, 0);
		const stop = 1e-10 * b.reduce((s, v) => s + v * v, 0);
		for (let it = 0; it < 200 && rr > stop; it++) {
			apply(p, Ap);
			let pAp = 0;
			for (let i = 0; i < n; i++) pAp += p[i] * Ap[i];
			const a = rr / pAp;
			let next = 0;
			for (let i = 0; i < n; i++) {
				x[i] += a * p[i];
				r[i] -= a * Ap[i];
				next += r[i] * r[i];
			}
			const beta = next / rr;
			rr = next;
			for (let i = 0; i < n; i++) p[i] = r[i] + beta * p[i];
		}
		for (const [t, i] of index) values.get(t)![c] = x[i];
	}
	return { values, evidence: ev };
}

function priorFor(o: RidgeOptions, ctx: EventContext, team: number, season?: SeasonFit): Prior | undefined {
	if (o.prior === 'season') {
		const v = season?.values.get(team);
		if (!v) return undefined;
		const evidence = season!.evidence.get(team)!;
		const weight = o.evidenceRef ? Math.min(2.5, Math.max(0.5, evidence / o.evidenceRef)) : 1;
		return { values: { ...v }, weight };
	}
	const hist = ctx.history(team).filter((e) => e.qualPlayed > 0);
	if (!hist.length) return undefined;
	let values: Record<string, number>;
	let evidence: number;
	let end: string;
	if (o.prior === 'latest') {
		const e = hist.at(-1)!;
		values = { ...e.opr };
		evidence = e.qualPlayed;
		end = e.end;
	} else {
		values = Object.fromEntries(ctx.components.map((c) => [c, 0]));
		let wsum = 0;
		evidence = 0;
		hist.forEach((e: TeamEventRow, i) => {
			const w = e.qualPlayed * o.blendDecay ** (hist.length - 1 - i);
			for (const c of ctx.components) values[c] += w * (e.opr[c] ?? 0);
			wsum += w;
			evidence += e.qualPlayed * o.blendDecay ** (hist.length - 1 - i);
		});
		for (const c of ctx.components) values[c] /= wsum;
		end = hist.at(-1)!.end;
	}
	if (o.growth && ctx.start) {
		const weeks = Math.max(0, (Date.parse(ctx.start) - Date.parse(end)) / WEEK_MS);
		const f = 1 + o.growth * weeks;
		for (const c of ctx.components) values[c] *= f;
	}
	const weight = o.evidenceRef ? Math.min(2.5, Math.max(0.5, evidence / o.evidenceRef)) : 1;
	return { values, weight };
}

function rowsOf(matches: MatchRow[], qualsOnly: boolean): Row[] {
	const rows: Row[] = [];
	for (const m of matches) {
		if (!m.played || (qualsOnly && m.level !== 'Quals')) continue;
		for (const [side, opp] of [[m.red, m.blue], [m.blue, m.red]] as const) {
			const teams = side.teams.filter((t) => !t.noShow).map((t) => t.number);
			const given = opp.score ? opp.score.total - opp.score.np : 0;
			if (side.score && teams.length) rows.push({ teams, values: side.score.components, np: side.score.np, given, age: 0 });
		}
	}
	// Age in matches (two rows per match), newest = 0.
	rows.forEach((r, i) => (r.age = Math.floor((rows.length - 1 - i) / 2)));
	return rows;
}

const logistic = (z: number) => 1 / (1 + Math.exp(-z));
/** Logistic with the same slope at 0 as Φ: Φ(z) ≈ 1/(1+e^(−1.702 z)). */
const winProb = (link: RidgeOptions['link'], z: number) => (link === 'normal' ? phi(z) : logistic(1.702 * z));

export function ridgeEngine(name: string, description: string, opts: Partial<RidgeOptions> = {}): Engine {
	const o: RidgeOptions = { ...V1_OPTIONS, ...opts };
	// Season fits depend only on the start day, and many events share one.
	const seasonCache = new Map<string, SeasonFit>();
	return {
		name,
		description,
		forEvent(ctx) {
			let season: SeasonFit | undefined;
			if (o.prior === 'season' && ctx.seasonBefore) {
				const key = `${ctx.season}|${ctx.start}`;
				season = seasonCache.get(key);
				if (!season) {
					season = fitSeason(ctx.seasonBefore(), ctx.start, ctx.components, o.seasonLambda, o.seasonTau);
					seasonCache.set(key, season);
				}
			}
			const priors = new Map<number, Prior>();
			for (const t of ctx.teams) {
				const p = priorFor(o, ctx, t, season);
				if (p) priors.set(t, p);
			}
			// Prequential σ: this engine's own pre-match alliance errors at this event.
			let sqErr = 0;
			let nErr = 0;
			let pending: { red: number[]; blue: number[]; redPred: number; bluePred: number; at: number } | null = null;

			return (before, red, blue) => {
				if (pending && before.length > pending.at) {
					const m = before[pending.at];
					if (m.played && m.red.score && m.blue.score && (!o.qualsOnly || m.level === 'Quals')) {
						sqErr += (m.red.score.np - pending.redPred) ** 2 + (m.blue.score.np - pending.bluePred) ** 2;
						nErr += 2;
					}
				}
				const rows = rowsOf(before, o.qualsOnly);
				if (!rows.length && !priors.size) return null;

				const ids = [...new Set([...ctx.teams, ...rows.flatMap((r) => r.teams), ...red, ...blue])];
				const index = new Map(ids.map((t, i) => [t, i]));
				const n = ids.length;
				const comps = ctx.components;

				const field: Record<string, number> = {};
				const known = [...priors.values()];
				for (const c of comps) {
					field[c] = rows.length
						? rows.reduce((s, r) => s + r.values[c], 0) / rows.length / 2
						: known.reduce((s, p) => s + p.values[c], 0) / known.length;
				}

				const M = new Float64Array(n * n);
				const rhs = comps.map(() => new Float64Array(n));
				for (let i = 0; i < n; i++) {
					const p = priors.get(ids[i]);
					const lam = o.lambda * (p ? p.weight : 1);
					M[i * n + i] = lam;
					comps.forEach(
						(c, ci) => (rhs[ci][i] = lam * (p ? field[c] + o.priorShrink * (p.values[c] - field[c]) : o.rookieFrac * field[c]))
					);
				}
				for (const r of rows) {
					const w = o.tau ? Math.exp(-r.age / o.tau) : 1;
					const idx = r.teams.map((t) => index.get(t)!);
					for (const i of idx) {
						for (const j of idx) M[i * n + j] += w;
						comps.forEach((c, ci) => (rhs[ci][i] += w * r.values[c]));
					}
				}
				// Margin design vector: +1 red, −1 blue. Solved alongside to get xᵀM⁻¹x.
				const x = new Float64Array(n);
				for (const t of red) x[index.get(t)!] += 1;
				for (const t of blue) x[index.get(t)!] -= 1;
				const solved = solveSpd(M, n, o.posterior ? [...rhs, x] : rhs);
				const total = new Float64Array(n);
				comps.forEach((_, ci) => solved[ci].forEach((v, i) => (total[i] += v)));
				if (o.recenter && rows.length) {
					let resid = 0;
					let slots = 0;
					for (const r of rows) {
						resid += r.np - r.teams.reduce((s, t) => s + total[index.get(t)!], 0);
						slots += r.teams.length;
					}
					const shift = resid / slots;
					for (let i = 0; i < n; i++) total[i] += shift;
				}

				const meanScore = comps.reduce((s, c) => s + field[c], 0) * 2;
				const early = o.earlyFrac * meanScore + o.earlyAdd;
				let sigma = early;
				if (o.sigma === 'insample') {
					if (rows.length >= MIN_ROWS_FOR_SIGMA) {
						let sq = 0;
						let wsum = 0;
						for (const r of rows) {
							const pred = r.teams.reduce((s, t) => s + total[index.get(t)!], 0);
							sq += (r.np - pred) ** 2;
							wsum++;
						}
						sigma = Math.max(5, Math.sqrt(sq / Math.max(1, wsum - n / 2)));
					}
				} else {
					sigma = Math.max(5, Math.sqrt((o.sigmaPrior * early ** 2 + sqErr) / (o.sigmaPrior + nErr)));
				}

				const sum = (ts: number[]) => ts.reduce((s, t) => s + total[index.get(t)!], 0);
				const redPred = sum(red);
				const bluePred = sum(blue);
				const allianceVar = (mu: number) =>
					sigma ** 2 * (o.hetero && meanScore > 0 ? Math.max(0.25, Math.max(1, mu) / meanScore) ** (2 * o.hetero) : 1);
				let marginVar = allianceVar(redPred) + allianceVar(bluePred);
				let penaltyShift = 0;
				if (o.penalty !== 'off' && rows.length) {
					const g = rows.map((r) => r.given);
					const gm = g.reduce((a, b) => a + b, 0) / g.length;
					marginVar += 2 * (g.reduce((a, b) => a + (b - gm) ** 2, 0) / g.length);
					if (o.penalty === 'opr') {
						// Team penalty rates: ridge toward the per-team field rate, own (stronger) shrinkage.
						const Mp = new Float64Array(n * n);
						const bp = new Float64Array(n);
						const per = gm / (rows.reduce((s, r) => s + r.teams.length, 0) / rows.length);
						for (let i = 0; i < n; i++) (Mp[i * n + i] = o.penaltyLambda), (bp[i] = o.penaltyLambda * per);
						for (const r of rows) {
							const idx = r.teams.map((t) => index.get(t)!);
							for (const i of idx) {
								for (const j of idx) Mp[i * n + j] += 1;
								bp[i] += r.given;
							}
						}
						const rate = solveSpd(Mp, n, [bp])[0];
						const fouls = (ts: number[]) => ts.reduce((s, t) => s + rate[index.get(t)!], 0);
						// Red gains the points blue gives away and vice versa.
						penaltyShift = fouls(blue) - fouls(red);
					}
				}
				if (o.posterior) {
					const z = solved[comps.length];
					let q = 0;
					for (let i = 0; i < n; i++) q += x[i] * z[i];
					marginVar += sigma ** 2 * q;
				}
				const marginSd = Math.sqrt(marginVar) * o.sigmaScale;
				pending = { red, blue, redPred, bluePred, at: before.length };
				return {
					pRed: winProb(o.link, (redPred - bluePred + penaltyShift) / marginSd),
					red: redPred,
					blue: bluePred
				} satisfies EnginePrediction;
			};
		}
	};
}

export interface KalmanOptions {
	/** Prior variance of a team's total strength, as (fraction of the per-team field mean)². */
	p0: number;
	/** Prior variance for teams with no earlier event, same units. */
	p0Rookie: number;
	/** Rookie prior mean as a fraction of the field mean. */
	rookieFrac: number;
	/** Per-alliance observation noise σ as a fraction of the mean alliance score (+ 5 points). */
	r: number;
	/** Process noise added to every team's variance per match it plays, in units of p0. */
	q: number;
	/** Prior source, as in RidgeOptions. */
	prior: 'latest' | 'blend';
	blendDecay: number;
	growth: number;
}

export const KALMAN_DEFAULTS: KalmanOptions = {
	p0: 0.25,
	p0Rookie: 0.5,
	rookieFrac: 1,
	r: 0.3,
	q: 0,
	prior: 'latest',
	blendDecay: 0.5,
	growth: 0
};

/**
 * EPA-style sequential rating. Each team has a total strength with a mean and a variance; every
 * played alliance result updates its teams jointly by the Kalman gain (innovation shared in
 * proportion to each team's uncertainty). Win probability uses the full predictive variance:
 * both alliances' rating variances plus observation noise, so it's naturally humble early.
 */
export function kalmanEngine(name: string, description: string, opts: Partial<KalmanOptions> = {}): Engine {
	const o: KalmanOptions = { ...KALMAN_DEFAULTS, ...opts };
	return {
		name,
		description,
		forEvent(ctx) {
			const ridgeLike: RidgeOptions = { ...V1_OPTIONS, prior: o.prior, blendDecay: o.blendDecay, growth: o.growth };
			const priorTotals = new Map<number, number>();
			for (const t of ctx.teams) {
				const p = priorFor(ridgeLike, ctx, t);
				if (p) priorTotals.set(t, ctx.components.reduce((s, c) => s + p.values[c], 0));
			}
			const mu = new Map<number, number>();
			const P = new Map<number, number>();
			let seen = 0;
			let fieldSum = 0;
			let fieldN = 0;
			const priorMean = priorTotals.size ? [...priorTotals.values()].reduce((a, b) => a + b, 0) / priorTotals.size : 0;
			const field = () => (fieldN ? fieldSum / fieldN / 2 : priorMean);

			const init = (t: number) => {
				if (mu.has(t)) return;
				const f = field();
				const p = priorTotals.get(t);
				mu.set(t, p ?? o.rookieFrac * f);
				P.set(t, (p !== undefined ? o.p0 : o.p0Rookie) * Math.max(f, 10) ** 2);
			};
			const R = () => (o.r * field() * 2 + 5) ** 2;

			return (before, red, blue) => {
				for (; seen < before.length; seen++) {
					const m = before[seen];
					if (!m.played) continue;
					for (const side of [m.red, m.blue]) {
						if (!side.score) continue;
						fieldSum += side.score.np;
						fieldN++;
					}
					for (const side of [m.red, m.blue]) {
						const teams = side.teams.filter((t) => !t.noShow).map((t) => t.number);
						if (!side.score || !teams.length) continue;
						teams.forEach(init);
						const qn = o.q * o.p0 * Math.max(field(), 10) ** 2;
						for (const t of teams) P.set(t, P.get(t)! + qn);
						const pred = teams.reduce((s, t) => s + mu.get(t)!, 0);
						const S = teams.reduce((s, t) => s + P.get(t)!, 0) + R();
						const e = side.score.np - pred;
						for (const t of teams) {
							const k = P.get(t)! / S;
							mu.set(t, mu.get(t)! + k * e);
							P.set(t, P.get(t)! * (1 - k));
						}
					}
				}
				if (!fieldN && !priorTotals.size) return null;
				[...red, ...blue].forEach(init);
				const s = (ts: number[]) => ts.reduce((a, t) => a + mu.get(t)!, 0);
				const v = (ts: number[]) => ts.reduce((a, t) => a + P.get(t)!, 0);
				const r = s(red);
				const b = s(blue);
				const sd = Math.sqrt(v(red) + v(blue) + 2 * R());
				return { pRed: phi((r - b) / sd), red: r, blue: b };
			};
		}
	};
}

/** Weighted average of engines' win probabilities (in log-odds) and scores. */
export function mixEngine(name: string, description: string, parts: { engine: Engine; weight: number }[]): Engine {
	const total = parts.reduce((s, p) => s + p.weight, 0);
	return {
		name,
		description,
		forEvent(ctx) {
			const preds = parts.map((p) => ({ f: p.engine.forEvent(ctx), w: p.weight / total }));
			return (before, red, blue) => {
				const out = preds.map((p) => ({ r: p.f(before, red, blue), w: p.w }));
				if (out.some((o) => !o.r)) return null;
				const logit = (q: number) => Math.log(Math.min(1 - 1e-9, Math.max(1e-9, q)) / (1 - Math.min(1 - 1e-9, Math.max(1e-9, q))));
				const z = out.reduce((s, o) => s + o.w * logit(o.r!.pRed), 0);
				return {
					pRed: 1 / (1 + Math.exp(-z)),
					red: out.reduce((s, o) => s + o.w * o.r!.red, 0),
					blue: out.reduce((s, o) => s + o.w * o.r!.blue, 0)
				};
			};
		}
	};
}

/** Parses "ridge:lambda=2,qualsOnly=1" / "kalman:q=0.5" into an engine (for sweeps from the CLI). */
export function parseEngine(spec: string): Engine | undefined {
	// mix:<w>*<spec>|<w>*<spec>, e.g. mix:0.8*ridge:lambda=1|0.2*kalman:r=0.15
	if (spec.startsWith('mix:')) {
		const parts = spec
			.slice(4)
			.split('|')
			.map((p) => {
				const [w, ...rest] = p.split('*');
				const engine = parseEngine(rest.join('*'));
				if (!engine) throw new Error(`can't parse "${rest.join('*')}" in ${spec}`);
				return { engine, weight: Number(w) };
			});
		return mixEngine(spec, 'ad-hoc mix', parts);
	}
	const m = /^(ridge|kalman):(.*)$/.exec(spec);
	if (!m) return undefined;
	const opts: Record<string, unknown> = {};
	for (const kv of m[2].split(/[,;]/).filter(Boolean)) {
		const [k, v] = kv.split('=');
		opts[k] = v === 'true' ? true : v === 'false' ? false : Number.isFinite(Number(v)) ? Number(v) : v;
	}
	for (const k of ['qualsOnly', 'posterior', 'recenter']) if (k in opts) opts[k] = Boolean(opts[k]);
	return m[1] === 'ridge'
		? ridgeEngine(spec, 'ad-hoc ridge variant', opts as Partial<RidgeOptions>)
		: kalmanEngine(spec, 'ad-hoc kalman variant', opts as Partial<KalmanOptions>);
}

export type { MatchPredictor };
