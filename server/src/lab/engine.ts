// The interface a prediction engine implements to be backtested (src/stats/backtest.ts replays it
// over every stored match; src/lab/cli.ts compares engines). The site's current model is `v1` in
// ./engines.ts; add a candidate there, run `npm run lab -- --engines v1,<name>`, and port the
// winner to src/lib/model/matchup.ts.

import type { MatchRow } from '../../../src/lib/types.ts';
import type { TeamEventRow } from '../stats/types.ts';

export interface EventContext {
	season: number;
	event: string;
	/** First day of the event (YYYY-MM-DD). */
	start: string;
	region: string | null;
	/** Season scoring components, e.g. auto / teleop / endgame. */
	components: string[];
	/** Every team that played a match at the event. */
	teams: number[];
	/** A team's events this season that ended before this one, oldest first (final stats). */
	history: (team: number) => TeamEventRow[];
	/**
	 * Every alliance result this season played on a day before this event started (any event), oldest
	 * first. For season-wide ratings. Optional so older callers still type-check.
	 */
	seasonBefore?: () => SeasonResult[];
}

export interface SeasonResult {
	/** Day played (YYYY-MM-DD). */
	date: string;
	teams: number[];
	np: number;
	components: Record<string, number>;
}

export interface EnginePrediction {
	/** Probability red wins, 0–1. */
	pRed: number;
	/** Predicted no-penalty alliance scores. */
	red: number;
	blue: number;
	confidence?: 'low' | 'medium' | 'high';
}

/**
 * Predicts one match from the event's matches before it (played, in play order). Return null to
 * skip a match (no data yet); skipped matches don't count against the engine but are reported.
 */
export type MatchPredictor = (before: MatchRow[], red: number[], blue: number[]) => EnginePrediction | null;

export interface Engine {
	name: string;
	description: string;
	/** Called once per event, before its first match. */
	forEvent(ctx: EventContext): MatchPredictor;
}
