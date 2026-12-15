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
