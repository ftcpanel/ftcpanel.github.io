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
