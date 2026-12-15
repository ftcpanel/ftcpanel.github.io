/** One alliance in one played match, as loaded from SQLite. */
export interface AllianceRow {
	event: string;
	matchId: number;
	color: 'red' | 'blue';
	level: string;
	label: string;
	playedAt: string;
	teams: number[];
	total: number;
	np: number;
	penaltyByOpp: number;
	components: Record<string, number>;
	oppTotal: number;
	region: string | null;
	/** RP flags keyed by the season's RP keys; null for rows stored before they were kept. */
	rp: Record<string, boolean> | null;
}

/** One team's final stats at one event. */
export interface TeamEventRow {
	team: number;
	event: string;
	/** Last day of the event (YYYY-MM-DD): the date an event OPR is "set". */
	end: string;
	region: string | null;
	qualPlayed: number;
	oprNp: number;
	opr: Record<string, number>;
	/** FTC Scout's ranking score; null for rows stored before it was kept. */
	rs: number | null;
}

export interface EventMeta {
	name: string;
	region: string | null;
	start: string;
	end: string;
}

export interface SeasonData {
	season: number;
	/** Season scoring components in display order, e.g. auto / teleop / endgame. */
	components: { key: string; label: string }[];
	alliances: AllianceRow[];
	teamEvents: TeamEventRow[];
	events: Map<string, EventMeta>;
	teamNames: Map<number, string>;
}

export interface TeamRef {
	number: number;
	name: string;
}
