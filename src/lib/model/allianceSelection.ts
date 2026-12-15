// Alliance picker: which partner gives a captain the best chance to win the event.
//
// Selection (competition manual 13.7.1, 2026-27): the top-ranked teams are alliance leads; in seed
// order each lead invites 1 team. If a lead is invited and accepts, lower leads move up a spot and
// the highest-ranked unselected team becomes the newest lead. Alliance count by playoff-eligible
// teams (table 13-2): 4-10 → 2, 11-20 → 4, 21-40 → 6, 41-64 → 8.
//
// For a candidate partner T of our team C:
//   1. Draft: leads ahead of C each take the strongest team left (by matchup-model strength),
//      skipping C and T. That's the "if T is still there when you pick" scenario a pick list is for.
//      C takes T. Leads after C also take the strongest team left.
//   2. Title odds: the bracket is walked exactly (every win/loss path, ≤ 2^15 for 8 alliances), each
//      match won with the matchup model's single-match win probability. 2 alliances: best of 3.
// Candidates are ranked by C's title odds. A separate draft where C also picks greedily marks the
// teams that are likely gone before C's turn.
//
// Strength is additive OPR (see matchup.ts), so two teams that need the same part of the field are
// rated as if their points stack. The per-component breakdown on the page is there to spot that.

import { TEMPLATES, type BracketTemplate, type Source } from './bracket.ts';

/** Probability that alliance `red` beats alliance `blue` in one match. */
export type TeamsWinProb = (red: number[], blue: number[]) => number;

/** Playoff alliances for an event with `teams` playoff-eligible teams (manual table 13-2). */
export function allianceCount(teams: number): 2 | 4 | 6 | 8 {
	if (teams <= 10) return 2;
	if (teams <= 20) return 4;
	if (teams <= 40) return 6;
	return 8;
}

/** Probability of winning a best-of-3 with single-match win probability p. */
export const bestOf3 = (p: number) => p * p * (3 - 2 * p);

/**
 * Exact title probability for each seed (index 0 = alliance 1) of a double-elimination bracket,
 * given single-match win probabilities. Ties replay, so every match has a winner.
 */
export function bracketTitleOdds(template: BracketTemplate, alliances: number[][], winProb: TeamsWinProb): number[] {
	const n = template.alliances;
	const cache = new Map<number, number>();
	// Seeds are small ints, so a pair key is enough to cache.
	const p = (a: number, b: number) => {
		const key = a * 16 + b;
		let v = cache.get(key);
		if (v === undefined) cache.set(key, (v = winProb(alliances[a], alliances[b])));
		return v;
	};
	const odds = new Array<number>(n).fill(0);
	const matches = template.matches;
	const winners = new Map<number, number>();
	const losers = new Map<number, number>();
	const seedOf = (s: Source) => ('seed' in s ? s.seed - 1 : 'winner' in s ? winners.get(s.winner)! : losers.get(s.loser)!);

	const walk = (i: number, prob: number, firstFinalRedWon: boolean | null) => {
		const def = matches[i];
		if (!def || (def.ifNeeded && firstFinalRedWon)) return;
		const red = seedOf(def.red);
		const blue = seedOf(def.blue);
		const pr = p(red, blue);
		for (const [w, l, q] of [
			[red, blue, pr],
			[blue, red, 1 - pr]
		] as const) {
			if (q <= 0) continue;
			winners.set(def.series, w);
			losers.set(def.series, l);
			const pq = prob * q;
			const isFirstFinal = def.side === 'final' && !def.ifNeeded;
			// The upper-bracket alliance (red) wins the event by taking the first final; otherwise the decider does.
			if (def.ifNeeded || (isFirstFinal && w === red)) odds[w] += pq;
			else walk(i + 1, pq, isFirstFinal ? w === red : firstFinalRedWon);
		}
		winners.delete(def.series);
		losers.delete(def.series);
	};
	walk(0, 1, null);
	return odds;
}

/** Title odds for each seed with `alliances.length` alliances (2, 4, 6 or 8). */
export function titleOdds(alliances: number[][], winProb: TeamsWinProb): number[] {
	if (alliances.length === 2) {
		const p = bestOf3(winProb(alliances[0], alliances[1]));
		return [p, 1 - p];
	}
	return bracketTitleOdds(TEMPLATES[alliances.length as 4 | 6 | 8], alliances, winProb);
}

export interface DraftInput {
	/** Teams in seeding order (rank 1 first). */
	order: number[];
	/** How strong a team is; other leads take the strongest team left. */
	strength: (team: number) => number;
	count: number;
	/** Our team; null projects selection without protecting anyone (the live board). */
	me: number | null;
	/** Seed to put our team at; null = wherever the draft promotes it, else the last seed. */
	seed: number | null;
	/** Picks already made in the room, in selection order (alliance 1's partner first). */
	locked?: readonly number[];
	/** Teams that declined an invitation: they can still lead an alliance but can't be picked (T702). */
	declined?: ReadonlySet<number>;
}

export interface Draft {
	/** Alliances by seed, lead first. */
	alliances: number[][];
	/** Our seed, 1-based; 0 when we don't lead (or `me` is null). */
	mySeed: number;
	/** False when our team only leads because it was forced into the last seed. */
	naturalLead: boolean;
}

const strongest = (pool: number[], strength: (t: number) => number) =>
	pool.reduce<number | undefined>((best, t) => (best === undefined || strength(t) > strength(best) ? t : best), undefined);

/**
 * Runs selection. Locked picks are applied as made; everyone else takes the strongest team left.
 * Our team is never invited by another lead (we're planning its pick), and `myPick` is skipped by
 * everyone else until our turn. Returns null when `myPick` ends up leading an alliance before our
 * turn, so it can't be our partner.
 */
export function draft(input: DraftInput, myPick: number | null): Draft | null {
	const { order, strength, count, me, seed, locked = [], declined = new Set<number>() } = input;
	const left = order.filter((t) => t !== me);
	const take = (t: number) => left.splice(left.indexOf(t), 1);
	const alliances: number[][] = [];
	let mySeed = 0;
	let naturalLead = true;
	const myRank = me === null ? -1 : order.indexOf(me);
	for (let i = 0; i < count; i++) {
		let lead: number | undefined;
		// Without a fixed seed we lead once nobody ranked above us is left unselected.
		const ourTurn =
			me !== null && !mySeed && (seed !== null ? i === seed - 1 : left.length === 0 || order.indexOf(left[0]) > myRank);
		if (me !== null && (ourTurn || (!mySeed && seed === null && i === count - 1))) {
			if (!ourTurn) naturalLead = false;
			// Forced in ahead of the team that would lead here: that team leads, so it isn't pickable.
			if (myPick !== null && left[0] === myPick && order.indexOf(myPick) < myRank) return null;
			lead = me;
			mySeed = i + 1;
		} else {
			lead = left[0];
			if (lead === undefined) break;
			if (lead === myPick && !mySeed) return null;
			take(lead);
		}
		let partner: number | undefined;
		if (i < locked.length) partner = locked[i];
		else if (lead === me && myPick !== null) partner = myPick;
		else partner = strongest(left.filter((t) => !declined.has(t) && (mySeed || t !== myPick)), strength);
		if (partner !== undefined && left.includes(partner)) take(partner);
		alliances.push(partner === undefined ? [lead] : [lead, partner]);
	}
	return { alliances, mySeed, naturalLead };
}

export interface PickOption {
	team: number;
	/** Our title odds with this partner (if they're still there at our pick). */
	odds: number;
	/** Projected alliances with this pick, by seed. */
	alliances: number[][];
	/** Seed whose lead is projected to take this team before our pick; null if likely available. */
	goneTo: number | null;
}

export interface PickPlan {
	mySeed: number;
	naturalLead: boolean;
	count: number;
	/** Candidates, best title odds first. Leads ahead of us, picked and declined teams are left out. */
	options: PickOption[];
	/** Leads (and their actual or projected partners) picking before us. */
	ahead: number[][];
	/** Our pick is already locked in: `options` is empty and `odds` is our alliance's title odds. */
	done: boolean;
	/** Projected alliances, by seed, with everyone picking greedily from here. */
	projected: number[][];
	/** Our title odds in `projected`. */
	odds: number;
}

export function planPicks(input: DraftInput, winProb: TeamsWinProb): PickPlan | null {
	const greedy = draft(input, null);
	if (!greedy || greedy.alliances.length < input.count || !greedy.mySeed) return null;
	const locked = input.locked ?? [];
	const plan = {
		mySeed: greedy.mySeed,
		naturalLead: greedy.naturalLead,
		count: input.count,
		ahead: greedy.alliances.slice(0, greedy.mySeed - 1),
		projected: greedy.alliances,
		odds: titleOdds(greedy.alliances, winProb)[greedy.mySeed - 1]
	};
	if (greedy.mySeed <= locked.length) return { ...plan, options: [], done: true };

	const goneTo = new Map<number, number>();
	plan.ahead.forEach((a, i) => {
		if (i >= locked.length) a.slice(1).forEach((t) => goneTo.set(t, i + 1));
	});
	const out = new Set([...locked, ...(input.declined ?? [])]);
	const options: PickOption[] = [];
	for (const team of input.order) {
		if (team === input.me || out.has(team)) continue;
		const d = draft(input, team);
		if (!d || d.alliances.length < input.count) continue;
		const odds = titleOdds(d.alliances, winProb)[d.mySeed - 1];
		options.push({ team, odds, alliances: d.alliances, goneTo: goneTo.get(team) ?? null });
	}
	options.sort((a, b) => b.odds - a.odds || a.team - b.team);
	return { ...plan, options, done: false };
}

/** A live-selection action: a pick for the alliance on the clock, or a declined invitation. */
export type LiveAction = { kind: 'pick' | 'decline'; team: number };

export interface LiveState {
	/** Valid picks, in selection order. */
	locked: number[];
	declined: Set<number>;
	/** Actions that applied (invalid ones from an edited link are dropped). */
	actions: LiveAction[];
	/** Actual alliances so far (lead plus pick); the next one is on the clock. */
	formed: number[][];
	/** Lead of the alliance on the clock; null once every alliance is formed. */
	onClock: number | null;
	/** Teams that can still be invited by the lead on the clock. */
	pickable: number[];
}

/**
 * Replays the room: leads are the highest-ranked unselected teams (with promotion when a lead is
 * picked), picks and declines apply in order.
 */
export function replayLive(order: number[], count: number, actions: readonly LiveAction[]): LiveState {
	const locked: number[] = [];
	const declined = new Set<number>();
	const applied: LiveAction[] = [];
	const left = [...order];
	const formed: number[][] = [];
	const clock = () => (formed.length < count ? (left[0] ?? null) : null);
	const pickable = () => left.slice(1).filter((t) => !declined.has(t));
	for (const a of actions) {
		const lead = clock();
		if (lead === null) break;
		if (!pickable().includes(a.team)) continue;
		applied.push(a);
		if (a.kind === 'decline') {
			declined.add(a.team);
			continue;
		}
		locked.push(a.team);
		left.splice(left.indexOf(lead), 1);
		left.splice(left.indexOf(a.team), 1);
		formed.push([lead, a.team]);
	}
	const onClock = clock();
	return { locked, declined, actions: applied, formed, onClock, pickable: onClock === null ? [] : pickable() };
}
