// Scores for comparing engines on the same matches.
import type { Prediction } from '../stats/backtest.ts';

export interface EngineScore {
	/** Predictions made (ties included). */
	predicted: number;
	decided: number;
	accuracy: number;
	/** Mean squared error of pRed vs the result; 0.25 is a coin flip. Lower is better. */
	brier: number;
	/** Mean negative log-likelihood of the result. Punishes confident misses hard. Lower is better. */
	logLoss: number;
	/** Expected calibration error over 10 buckets of the favorite's chance (percentage points). */
	ece: number;
	/** Mean favorite chance minus favorite win rate (percentage points); positive = overconfident. */
	favoriteSkew: number;
	/** Mean predicted minus actual alliance score, and mean absolute error. */
	scoreBias: number;
	scoreMae: number;
}

export function score(preds: Prediction[]): EngineScore {
	const decided = preds.filter((p) => p.winner !== 'tie');
	const y = (p: Prediction) => (p.winner === 'red' ? 1 : 0);
	const fav = (p: Prediction) => Math.max(p.pRed, 1 - p.pRed);
	const called = (p: Prediction) => (p.pRed >= 0.5) === (p.winner === 'red');
	const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
	const clamp = (p: number) => Math.min(1 - 1e-6, Math.max(1e-6, p));

	let ece = 0;
	for (let lo = 0.5; lo < 1; lo += 0.05) {
		const bucket = decided.filter((p) => fav(p) >= lo && (fav(p) < lo + 0.05 || lo >= 0.95));
		if (!bucket.length) continue;
		ece += (bucket.length / decided.length) * Math.abs(mean(bucket.map(fav)) - mean(bucket.map((p) => (called(p) ? 1 : 0))));
	}
	const errors = preds.flatMap((p) => [p.redPred - p.redNp, p.bluePred - p.blueNp]);
	return {
		predicted: preds.length,
		decided: decided.length,
		accuracy: (100 * decided.filter(called).length) / decided.length,
		brier: mean(decided.map((p) => (p.pRed - y(p)) ** 2)),
		logLoss: mean(decided.map((p) => -Math.log(y(p) ? clamp(p.pRed) : 1 - clamp(p.pRed)))),
		ece: 100 * ece,
		favoriteSkew: 100 * (mean(decided.map(fav)) - mean(decided.map((p) => (called(p) ? 1 : 0)))),
		scoreBias: mean(errors),
		scoreMae: mean(errors.map(Math.abs))
	};
}

export interface PairedDelta {
	/** Matches both engines predicted (decided only). */
	matches: number;
	/** Mean (engine − baseline); negative = engine better. */
	brier: number;
	logLoss: number;
	/** Half-width of a 95% interval from a bootstrap over events (matches at one event aren't independent). */
	brierCi: number;
	logLossCi: number;
}

/** Brier and log-loss differences vs a baseline on the matches both predicted, with event-clustered bootstrap CIs. */
export function compare(base: Prediction[], preds: Prediction[], resamples = 1000): PairedDelta {
	const key = (p: Prediction) => `${p.event}|${p.label}`;
	const baseBy = new Map(base.map((p) => [key(p), p]));
	const clamp = (p: number) => Math.min(1 - 1e-6, Math.max(1e-6, p));
	const ll = (p: Prediction) => -Math.log(p.winner === 'red' ? clamp(p.pRed) : 1 - clamp(p.pRed));
	const br = (p: Prediction) => (p.pRed - (p.winner === 'red' ? 1 : 0)) ** 2;
	const events = new Map<string, { n: number; b: number; l: number }>();
	for (const p of preds) {
		const q = baseBy.get(key(p));
		if (!q || p.winner === 'tie') continue;
		const e = events.get(p.event) ?? { n: 0, b: 0, l: 0 };
		e.n++;
		e.b += br(p) - br(q);
		e.l += ll(p) - ll(q);
		events.set(p.event, e);
	}
	const list = [...events.values()];
	const agg = (xs: typeof list) => {
		let n = 0, b = 0, l = 0;
		for (const x of xs) (n += x.n), (b += x.b), (l += x.l);
		return { n, b: b / n, l: l / n };
	};
	const point = agg(list);
	// Deterministic LCG so reruns print the same intervals.
	let seed = 12345;
	const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
	const bs: { b: number; l: number }[] = [];
	for (let r = 0; r < resamples && list.length; r++) {
		bs.push(agg(Array.from(list, () => list[Math.floor(rand() * list.length)])));
	}
	const sd = (xs: number[]) => {
		const m = xs.reduce((a, b) => a + b, 0) / xs.length;
		return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1));
	};
	return {
		matches: point.n,
		brier: point.b,
		logLoss: point.l,
		brierCi: 1.96 * sd(bs.map((x) => x.b)),
		logLossCi: 1.96 * sd(bs.map((x) => x.l))
	};
}
