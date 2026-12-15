// Histogram drill-down links: /global/bin lists everything inside one bar of a Global Breakdown histogram.

export type BinKind = 'opr' | 'margin';

export interface BinRef {
	kind: BinKind;
	scope: string;
	/** OPR metric (total, auto, teleop, endgame); unused for margins. */
	metric?: string;
	from: number;
	width: number;
}

export function binHref(b: BinRef): string {
	const p = new URLSearchParams({ h: b.kind, region: b.scope });
	if (b.kind === 'opr') p.set('metric', b.metric ?? 'total');
	p.set('from', String(b.from));
	p.set('w', String(b.width));
	return `/global/bin?${p}`;
}

export function parseBin(params: Pick<URLSearchParams, 'get'>): BinRef | null {
	const kind = params.get('h');
	const from = Number(params.get('from'));
	const width = Number(params.get('w'));
	if ((kind !== 'opr' && kind !== 'margin') || !Number.isFinite(from) || !(width > 0)) return null;
	return { kind, scope: params.get('region') || 'all', metric: params.get('metric') || 'total', from, width };
}

/** Whether a value falls in [from, from + width), matching the backend's floor(v / width) binning. */
export const inBin = (v: number, b: Pick<BinRef, 'from' | 'width'>) => Math.floor(v / b.width) === Math.round(b.from / b.width);

export interface TeamSpot {
	value: number;
	/** Event the best value came from. */
	event: string;
	eventName: string;
	/** 1 = best of `of` teams in this histogram. */
	rank: number;
	of: number;
}

/** Where one team sits in an OPR histogram, from the same opr-teams.json rows the drill-down lists. */
export function teamSpot(
	f: { metrics: string[]; events: Record<string, string>; rows: [number, string, ...([number, string] | null)[]][] },
	team: number,
	metric = 'total'
): TeamSpot | null {
	const col = f.metrics.indexOf(metric);
	if (col < 0) return null;
	const cell = (r: (typeof f.rows)[number]) => r[2 + col] as [number, string] | null | undefined;
	const mine = f.rows.find((r) => r[0] === team);
	const own = mine && cell(mine);
	if (!own) return null;
	let of = 0;
	let above = 0;
	for (const r of f.rows) {
		const c = cell(r);
		if (!c) continue;
		of++;
		if (c[0] > own[0]) above++;
	}
	return { value: own[0], event: own[1], eventName: f.events[own[1]] ?? own[1], rank: above + 1, of };
}
