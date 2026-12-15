// Event power ratings beyond OPR: DPR, CCWM and adjusted DPR.
//
// FTC Scout's schema only has OPR, so these are fitted in the browser from the event's played
// matches, all in no-penalty points (AllianceScore.np). One row per alliance per played match;
// the row's teams are that alliance's teams. No-show teams are kept, as in FTC Scout's OPR, so the
// local OPR matches `oprNp` exactly. With A the rows × teams 0/1 matrix,
// each rating is the least-squares solution of A x ≈ b through the normal equations
//
//   (AᵀA + εI) x = Aᵀb
//
// with a tiny ε so AᵀA is never singular early in an event:
//   OPR  b = own alliance score          (local check only; the UI shows FTC Scout's OPR)
//   DPR  b = opposing alliance score     (points allowed; lower is better)
//   CCWM b = own − opposing score        (= OPR − DPR, since the fit is linear in b)
//   RP OPR b = ranking points the alliance earned (win/tie RP + bonus RPs), when a season is given
//
// Adjusted DPR is a joint offense/defense fit with 2n unknowns (o_1..o_n, d_1..d_n), one row per
// alliance per match:
//
//   o_own1 + o_own2 + d_opp1 + d_opp2 = own alliance score
//
// Adding c to every o and subtracting c from every d leaves every row unchanged, so the system is
// singular by one degree of freedom. Ridge on the d block only (ADJ_DPR_LAMBDA) resolves it: d is
// pulled toward 0, so it reads as points allowed relative to an average defender. Negative = good.

import type { SeasonInfo } from '#lib/seasons/index.ts';
import type { MatchRow } from '#lib/types.ts';
import { solveSpd } from './linalg.ts';
import { allianceRp } from './rankings.ts';

/** Diagonal jitter for the plain fits: keeps AᵀA positive definite without visibly biasing results. */
const EPSILON = 1e-6;
/**
 * Ridge strength on the defense block of the adjusted-DPR fit, in matches' worth of weight.
 * Fixes the o/d gauge (mean d ≈ 0) and shrinks a team's defense toward average until it has
 * played enough matches for its opponents' over/under-performance to mean something.
 */
export const ADJ_DPR_LAMBDA = 1.0;

export interface PowerRatings {
	/** Local no-penalty OPR (for consistency checks; FTC Scout's `oprNp` is what's shown). */
	oprNp: number;
	/** Opponent points allowed per alliance share (no penalties). Lower is better. */
	dpr: number;
	/** Calculated contribution to winning margin (no penalties). */
	ccwm: number;
	/** Opponent points allowed beyond what their offense predicts. Negative is better. */
	adjDpr: number;
	/** Ranking points this team adds to its alliance per match (quals). NaN without a season. */
	rpOpr: number;
	/** Alliance results this team appeared in. */
	matches: number;
}

/**
 * Which matches the fit uses. FTC Scout's event OPR counts qualification matches only (checked
 * against `oprNp` on finished 2026 events, see docs/ARCHITECTURE.md §7), so that is the default.
 */
export type MatchSet = 'quals' | 'all';

interface Row {
	own: number[];
	opp: number[];
	ownNp: number;
	oppNp: number;
	/** Ranking points the own alliance earned (NaN without a season). */
	ownRp: number;
}

function playedRows(matches: MatchRow[], set: MatchSet, season?: SeasonInfo): Row[] {
	const rows: Row[] = [];
	// No-shows stay in their alliance's row: FTC Scout's OPR counts them, and matching it is the point.
	const present = (side: MatchRow['red']) => side.teams.map((t) => t.number);
	for (const m of matches) {
		if (!m.played || (set === 'quals' && m.level !== 'Quals')) continue;
		const { red, blue } = m;
		if (!red.score || !blue.score) continue;
		const r = present(red);
		const b = present(blue);
		const rp = (own: typeof red.score, opp: typeof red.score) => (season ? allianceRp(own, opp, season) : NaN);
		if (r.length) rows.push({ own: r, opp: b, ownNp: red.score.np, oppNp: blue.score.np, ownRp: rp(red.score, blue.score) });
		if (b.length) rows.push({ own: b, opp: r, ownNp: blue.score.np, oppNp: red.score.np, ownRp: rp(blue.score, red.score) });
	}
	return rows;
}

export function computePowerRatings(
	matches: MatchRow[],
	teams: number[],
	set: MatchSet = 'quals',
	lambdaD = ADJ_DPR_LAMBDA,
	season?: SeasonInfo
): Map<number, PowerRatings> {
	const rows = playedRows(matches, set, season);
	const ids = [...new Set([...teams, ...rows.flatMap((r) => [...r.own, ...r.opp])])];
	const index = new Map(ids.map((t, i) => [t, i]));
	const n = ids.length;
	const out = new Map<number, PowerRatings>();
	const blank = { oprNp: NaN, dpr: NaN, ccwm: NaN, adjDpr: NaN, rpOpr: NaN, matches: 0 };
	if (!rows.length) {
		for (const t of ids) out.set(t, { ...blank });
		return out;
	}

	// Plain fits: one n × n system, three right-hand sides.
	const M = new Float64Array(n * n);
	const bOpr = new Float64Array(n);
	const bDpr = new Float64Array(n);
	const bCcwm = new Float64Array(n);
	const bRp = new Float64Array(n);
	const played = new Float64Array(n);
	for (let i = 0; i < n; i++) M[i * n + i] = EPSILON;

	// Joint offense/defense fit: N = 2n unknowns, o in [0, n), d in [n, 2n).
	const N = 2 * n;
	const J = new Float64Array(N * N);
	const bJ = new Float64Array(N);
	for (let i = 0; i < n; i++) {
		J[i * N + i] = EPSILON;
		J[(n + i) * N + n + i] = lambdaD;
	}

	for (const r of rows) {
		const own = r.own.map((t) => index.get(t)!);
		const cols = [...own, ...r.opp.map((t) => n + index.get(t)!)];
		for (const i of own) {
			played[i]++;
			for (const j of own) M[i * n + j] += 1;
			bOpr[i] += r.ownNp;
			bDpr[i] += r.oppNp;
			bCcwm[i] += r.ownNp - r.oppNp;
			bRp[i] += r.ownRp;
		}
		for (const i of cols) {
			for (const j of cols) J[i * N + j] += 1;
			bJ[i] += r.ownNp;
		}
	}

	const [opr, dpr, ccwm, rpOpr] = solveSpd(M, n, [bOpr, bDpr, bCcwm, bRp]);
	const [joint] = solveSpd(J, N, [bJ]);

	ids.forEach((team, i) => {
		out.set(
			team,
			played[i] > 0
				? { oprNp: opr[i], dpr: dpr[i], ccwm: ccwm[i], adjDpr: joint[n + i], rpOpr: rpOpr[i], matches: played[i] }
				: { ...blank }
		);
	});
	return out;
}
