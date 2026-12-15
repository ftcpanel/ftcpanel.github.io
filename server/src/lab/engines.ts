// Prediction engines to compare. `v1` is what the site runs today; the others are experiments.
// To add one: write an Engine, add it to ENGINES, then `npm run lab -- --engines v1,<name>`.

import { fitEventModel, predictMatchup } from '../../../src/lib/model/matchup.ts';
import type { Engine, EventContext } from './engine.ts';
import { kalmanEngine, parseEngine, ridgeEngine, type RidgeOptions } from './variants.ts';

type Prior = (ctx: EventContext, team: number) => Record<string, number> | undefined;

/** The team's most recent earlier event (FTC Scout's previewStats, what the event pages use). */
const latestPrior: Prior = (ctx, team) => ctx.history(team).filter((e) => e.qualPlayed > 0).at(-1)?.opr;

/** The team's best earlier event this season by total OPR. */
const bestPrior: Prior = (ctx, team) =>
	ctx
		.history(team)
		.filter((e) => e.qualPlayed > 0)
		.reduce<{ oprNp: number; opr: Record<string, number> } | undefined>((a, e) => (!a || e.oprNp > a.oprNp ? e : a), undefined)?.opr;

/** The site's ridge-OPR matchup model with a given prior and ridge strength. */
function ridgeOpr(name: string, description: string, prior: Prior, lambda?: number): Engine {
	return {
		name,
		description,
		forEvent(ctx) {
			const priors = new Map<number, Record<string, number>>();
			for (const t of ctx.teams) {
				const p = prior(ctx, t);
				if (p) priors.set(t, p);
			}
			return (before, red, blue) => {
				const model = fitEventModel(before, ctx.teams, priors, ctx.components, lambda);
				if (!model.hasData) return null;
				const p = predictMatchup(model, red, blue);
				return { pRed: p.pRed, red: p.red.total, blue: p.blue.total, confidence: p.confidence };
			};
		}
	};
}

export const ENGINES: Engine[] = [
	ridgeOpr('v1', "the site's current model: ridge OPR (λ = 1.5), prior = team's latest earlier event", latestPrior),
	ridgeOpr('v1-best-prior', 'v1, but the prior is the best earlier event this season', bestPrior),
	ridgeOpr('v1-lambda3', 'v1 with λ = 3 (trusts the prior longer)', latestPrior, 3),
	// The 10 mutations from the 2026-12-15 study (results and tuning in ./README.md). Each changes one
	// thing about v1; parameters were tuned on matches before Dec 1 and checked on December.
	ridgeEngine('m1-quals-fit', 'v1 fitted on quals only (playoffs still predicted)', { qualsOnly: true }),
	ridgeEngine('m2-lambda2', 'v1 with λ = 2 (best log loss of the λ sweep)', { lambda: 2 }),
	ridgeEngine('m3-blend-prior', 'prior = all earlier events, weighted by quals × 0.5^(events ago)', { prior: 'blend' }),
	ridgeEngine('m4-evidence', 'prior weight scales with quals behind it: λ × clamp(quals/3, 0.5, 2.5)', { evidenceRef: 3 }),
	ridgeEngine('m5-rookie-prior', 'teams with no earlier event start at 60% of the field mean', { rookieFrac: 0.6 }),
	ridgeEngine('m6-growth', 'priors inflated 3% per week since the prior event', { growth: 0.03 }),
	ridgeEngine('m7-recency', 'in-event recency weighting, weight = exp(−matches since / 80)', { tau: 80 }),
	ridgeEngine('m8-preq-sigma', "σ from the engine's own pre-match errors at the event, not in-sample residuals", {
		sigma: 'prequential',
		sigmaPrior: 32
	}),
	ridgeEngine('m9-posterior', 'margin variance includes rating uncertainty σ²(2 + xᵀM⁻¹x), early σ 0.2×mean', {
		posterior: true,
		earlyFrac: 0.2
	}),
	kalmanEngine('m10-kalman', 'EPA-style sequential Kalman rating (total only), prior from latest event', {
		r: 0.15,
		p0: 0.5,
		p0Rookie: 1,
		q: 0.03
	}),
	ridgeEngine('v2', 'candidate: m3 + m4 + m5 + m9 + recentered scores + penalty variance, λ = 1, early σ 0.15×mean', V2_OPTIONS())
];

function V2_OPTIONS(): Partial<RidgeOptions> {
	return {
		lambda: 1,
		prior: 'blend',
		evidenceRef: 3,
		rookieFrac: 0.6,
		posterior: true,
		earlyFrac: 0.15,
		recenter: true,
		penalty: 'var'
	};
}

export const engineByName = (name: string) => ENGINES.find((e) => e.name === name) ?? parseEngine(name);
