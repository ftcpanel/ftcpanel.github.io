// Prediction engines to compare. `v1` is what the site runs today; the others are experiments.
// To add one: write an Engine, add it to ENGINES, then `npm run lab -- --engines v1,<name>`.

import { fitEventModel, predictMatchup } from '../../../src/lib/model/matchup.ts';
import type { Engine, EventContext } from './engine.ts';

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
	ridgeOpr('v1-lambda3', 'v1 with λ = 3 (trusts the prior longer)', latestPrior, 3)
];

export const engineByName = (name: string) => ENGINES.find((e) => e.name === name);
