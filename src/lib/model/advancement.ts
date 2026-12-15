// Advancement: which events lead where, which of a team's events count, and how many teams moved
// from one level to the next in a region.
//
// Rules are from the 2026-2027 Competition Manual (BIOBUZZ, version TU13), section 4 Advancement:
// - Teams advance only from events in their HOME REGION.
// - Entry-level events are Qualifying Tournaments (QT) and League Tournaments (LT); a team can
//   advance from any of its first three, chronologically. League Meets don't advance anyone.
// - QT/LT → Super Qualifying Tournament (optional) or Regional Championship (RCMP) → FIRST
//   Championship or a FIRST Premier Event. Pilot events (new regions only) advance directly.
// - The Program Delivery Partner sets advancement numbers up to the RCMP; FIRST HQ sets them from
//   the RCMP to the Championship and Premier Events.
//
// FTC Scout has no home-region or advancement data, so the home region is the most common region
// of the team's events (homeRegion in src/lib/regions.ts), and flows are measured from who attended
// which events.

import type { EventType } from '#lib/api/gql/graphql.ts';

/** Section 4: entry-level events a team can advance from (its first three in its home region). */
export const ELIGIBLE_ENTRY_EVENTS = 3;
export const MANUAL_URL = 'https://ftc-resources.firstinspires.org/ftc/game/manual';
export const MANUAL_VERSION = '2026-2027 Competition Manual, version TU13, section 4';

export type Level = 'league' | 'entry' | 'sqt' | 'rcmp' | 'premier' | 'worlds';

export function levelOf(type: EventType | string): Level | null {
	switch (type) {
		case 'LeagueMeet':
			return 'league';
		case 'LeagueTournament':
		case 'Qualifier':
			return 'entry';
		case 'SuperQualifier':
			return 'sqt';
		// A Pilot event is its region's top tier and advances like a Regional Championship.
		case 'Championship':
		case 'Pilot':
			return 'rcmp';
		case 'Premier':
			return 'premier';
		case 'FIRSTChampionship':
			return 'worlds';
		default:
			return null;
	}
}

export interface TeamEvent {
	code: string;
	name: string;
	type: EventType | string;
	start: string;
	regionCode?: string | null;
}

/**
 * A team's entry-level events (QT/LT) in its home region, oldest first; the first three can
 * advance it. Out-of-region events are listed as not eligible.
 */
export function entryEvents<T extends TeamEvent>(
	events: T[],
	region: string | null
): { event: T; eligible: boolean; reason: 'eligible' | 'after-third' | 'out-of-region' }[] {
	let n = 0;
	return events
		.filter((e) => levelOf(e.type) === 'entry')
		.sort((a, b) => a.start.localeCompare(b.start))
		.map((event) => {
			if (region && event.regionCode && event.regionCode !== region) {
				return { event, eligible: false, reason: 'out-of-region' as const };
			}
			n++;
			return n <= ELIGIBLE_ENTRY_EVENTS
				? { event, eligible: true, reason: 'eligible' as const }
				: { event, eligible: false, reason: 'after-third' as const };
		});
}

/** "Hawking League Tournament" / "Hawking League Meet 2" → "Hawking League"; falls back to the code. */
export function leagueName(code: string, eventNames: string[]): string {
	const tournament = eventNames.find((n) => /tournament/i.test(n));
	const base = (tournament ?? eventNames[0] ?? '')
		.replace(/\s*(league\s+)?(tournament|meet)\b.*$/i, '')
		.trim();
	return base ? (/league$/i.test(base) ? base : `${base} League`) : `League ${code}`;
}

export interface FlowEvent {
	code: string;
	name: string;
	type: EventType | string;
	leagueCode?: string | null;
	start: string;
	teams: number[];
}

export interface FlowNode {
	id: string;
	label: string;
	/** Teams that reached this node. */
	teams: number;
	level: 'source' | 'sqt' | 'rcmp' | 'premier' | 'worlds';
	/** Highlighted: the viewing team's league. */
	mine?: boolean;
}

export interface FlowLink {
	source: string;
	target: string;
	value: number;
}

export interface Flow {
	nodes: FlowNode[];
	links: FlowLink[];
	/** Teams that played entry-level or league events in the region. */
	entrants: number;
	/** Per starting group (node id): how many of its teams reached each level. */
	reached: Record<string, Record<'start' | 'sqt' | 'rcmp' | 'worlds' | 'premier', number>>;
}

/**
 * How many of a region's teams reached each level in one season, grouped by where they started:
 * the viewing team's league (if given), other leagues, and teams that only played Qualifiers.
 * Championship and Premier counts include only teams that attended the region's championship
 * (advancing from it); a team at both counts at the FIRST Championship (a team advances to only one).
 */
export function advancementFlow(
	region: FlowEvent[],
	worlds: number[],
	premier: number[],
	myLeague: string | null
): Flow {
	const atLevel = (level: Level) =>
		new Set(region.filter((e) => levelOf(e.type) === level).flatMap((e) => e.teams));
	const sqt = atLevel('sqt');
	const rcmp = atLevel('rcmp');
	const worldsSet = new Set(worlds);
	const premierSet = new Set(premier);

	// Starting group per team: its league, else Qualifiers.
	const leagueOf = new Map<number, string>();
	for (const e of region) {
		if (!e.leagueCode || (levelOf(e.type) !== 'league' && levelOf(e.type) !== 'entry')) continue;
		for (const t of e.teams) if (!leagueOf.has(t)) leagueOf.set(t, e.leagueCode);
	}
	const entrants = new Set(
		region.filter((e) => levelOf(e.type) === 'league' || levelOf(e.type) === 'entry').flatMap((e) => e.teams)
	);
	const myLeagueEvents = region.filter((e) => e.leagueCode === myLeague).map((e) => e.name);
	const groupOf = (t: number): FlowNode => {
		const league = leagueOf.get(t);
		if (!league) return { id: 'qualifiers', label: 'qualifiers only', teams: 0, level: 'source' };
		if (myLeague && league === myLeague) {
			return { id: 'my-league', label: leagueName(league, myLeagueEvents), teams: 0, level: 'source', mine: true };
		}
		return { id: 'leagues', label: myLeague ? 'other leagues' : 'leagues', teams: 0, level: 'source' };
	};

	const rcmpEvents = region.filter((e) => levelOf(e.type) === 'rcmp');
	const rcmpLabel = rcmpEvents.length === 1 ? rcmpEvents[0].name : 'regional championships';
	const fixed: Record<string, FlowNode> = {
		sqt: { id: 'sqt', label: 'super qualifiers', teams: 0, level: 'sqt' },
		rcmp: { id: 'rcmp', label: rcmpLabel, teams: 0, level: 'rcmp' },
		worlds: { id: 'worlds', label: 'FIRST Championship', teams: 0, level: 'worlds' },
		premier: { id: 'premier', label: 'premier events', teams: 0, level: 'premier' }
	};

	const reached: Flow['reached'] = {};
	const nodes = new Map<string, FlowNode>();
	const links = new Map<string, FlowLink>();
	const visit = (node: FlowNode) => {
		const n = nodes.get(node.id) ?? { ...node };
		n.teams++;
		nodes.set(node.id, n);
	};
	const link = (source: string, target: string) => {
		const key = `${source}>${target}`;
		const l = links.get(key) ?? { source, target, value: 0 };
		l.value++;
		links.set(key, l);
	};

	for (const t of new Set([...entrants, ...sqt, ...rcmp])) {
		const path: FlowNode[] = [];
		if (entrants.has(t)) path.push(groupOf(t));
		if (sqt.has(t)) path.push(fixed.sqt);
		if (rcmp.has(t)) path.push(fixed.rcmp);
		// Only teams that came through the region's championship advanced; others at a Premier Event
		// got there another way (e.g. a waitlist invitation for unclaimed slots).
		if (rcmp.has(t) && worldsSet.has(t)) path.push(fixed.worlds);
		else if (rcmp.has(t) && premierSet.has(t)) path.push(fixed.premier);
		path.forEach((node, i) => {
			visit(node);
			if (i > 0) link(path[i - 1].id, node.id);
		});
		if (path[0]?.level === 'source') {
			const r = (reached[path[0].id] ??= { start: 0, sqt: 0, rcmp: 0, worlds: 0, premier: 0 });
			r.start++;
			for (const node of path.slice(1)) r[node.level as 'sqt' | 'rcmp' | 'worlds' | 'premier']++;
		}
	}

	const order = ['my-league', 'leagues', 'qualifiers', 'sqt', 'rcmp', 'worlds', 'premier'];
	return {
		nodes: [...nodes.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
		links: [...links.values()],
		entrants: entrants.size,
		reached
	};
}

/** "2025–26" for season 2025. */
export function seasonLabel(season: number): string {
	return `${season}–${String((season + 1) % 100).padStart(2, '0')}`;
}

export type PendingReason =
	/** The group's League/Qualifying Tournaments haven't been played yet. */
	| { kind: 'entry-upcoming'; group: string; next: FlowEvent; left: number; total: number }
	/** Its tournaments were played, but no team from it is on the championship's team list yet. */
	| { kind: 'entry-unpublished'; group: string; lastPlayed: FlowEvent; rcmp: FlowEvent | null }
	/** The championship hasn't been played yet, so no one has gone on to Worlds or a Premier Event. */
	| { kind: 'rcmp-upcoming'; rcmp: FlowEvent }
	/** The championship was played, but Worlds/Premier invitations aren't out yet. */
	| { kind: 'rcmp-unpublished'; rcmp: FlowEvent };

/**
 * Why a level shows zero teams this season when that's because advancement hasn't happened or
 * hasn't been published yet, rather than a real dead end. `today` is YYYY-MM-DD.
 */
export function pendingAdvancement(region: FlowEvent[], flow: Flow, myLeague: string | null, today: string): PendingReason[] {
	const out: PendingReason[] = [];
	const played = (e: FlowEvent) => e.start.slice(0, 10) <= today;
	const byStart = (a: FlowEvent, b: FlowEvent) => a.start.localeCompare(b.start);
	const rcmps = region.filter((e) => levelOf(e.type) === 'rcmp').sort(byStart);
	const rcmp = rcmps[0] ?? null;
	// A league split into sessions (NUAM/NUPM) holds its tournament under the parent code (NU).
	const isMine = (code: string | null | undefined) => !!myLeague && !!code && myLeague.startsWith(code);
	const entryOf = (group: string) =>
		region
			.filter((e) => levelOf(e.type) === 'entry')
			.filter((e) =>
				group === 'qualifiers'
					? e.type === 'Qualifier'
					: e.type === 'LeagueTournament' && (group === 'my-league') === isMine(e.leagueCode)
			)
			.sort(byStart);

	const groupOrder = ['my-league', 'leagues', 'qualifiers'];
	const groups = Object.entries(flow.reached).sort(([a], [b]) => groupOrder.indexOf(a) - groupOrder.indexOf(b));
	for (const [group, r] of groups) {
		if (r.sqt > 0 || r.rcmp > 0) continue;
		const events = entryOf(group);
		if (!events.length) continue;
		const upcoming = events.filter((e) => !played(e));
		const done = events.filter(played);
		if (upcoming.length && (!done.length || group !== 'qualifiers')) {
			out.push({ kind: 'entry-upcoming', group, next: upcoming[0], left: upcoming.length, total: events.length });
		} else if (done.length) {
			out.push({ kind: 'entry-unpublished', group, lastPlayed: done.at(-1)!, rcmp });
		}
	}

	const reachedRcmp = Object.values(flow.reached).some((r) => r.rcmp > 0);
	const beyond = Object.values(flow.reached).some((r) => r.worlds + r.premier > 0);
	if (rcmp && !beyond) {
		if (!played(rcmp)) out.push({ kind: 'rcmp-upcoming', rcmp });
		else if (reachedRcmp) out.push({ kind: 'rcmp-unpublished', rcmp });
	}
	return out;
}
