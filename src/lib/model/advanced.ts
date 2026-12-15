// The advanced stats shown next to OPR everywhere on the site: ranking score and the power ratings
// fitted in src/lib/model/powerRatings.ts. Shared by the site and the stats backend (server/), so
// labels, direction and rounding agree.

export type AdvKey = 'rs' | 'rpOpr' | 'dpr' | 'adjDpr' | 'ccwm';

export interface AdvMetric {
	key: AdvKey;
	label: string;
	/** Tooltip / explainer text (lowercase site copy). */
	title: string;
	/** DPR and adjusted DPR: fewer points allowed is better. */
	lower: boolean;
	/** Decimal places shown. */
	digits: number;
}

export const ADV_METRICS: AdvMetric[] = [
	{ key: 'rs', label: 'RS', title: 'ranking score: average ranking points per qual match.', lower: false, digits: 2 },
	{
		key: 'rpOpr',
		label: 'RP OPR',
		title: 'ranking points this team adds to its alliance per qual match (win/tie RP plus bonus RPs), fitted like OPR.',
		lower: false,
		digits: 2
	},
	{ key: 'dpr', label: 'DPR', title: 'defensive power rating: estimated opponent points allowed (no penalties). lower is better.', lower: true, digits: 1 },
	{ key: 'adjDpr', label: 'adj DPR', title: 'opponent points allowed beyond what their OPR predicts. negative is better.', lower: true, digits: 1 },
	{ key: 'ccwm', label: 'CCWM', title: 'calculated contribution to winning margin (no penalties).', lower: false, digits: 1 }
];

export const ADV_BY_KEY = Object.fromEntries(ADV_METRICS.map((m) => [m.key, m])) as Record<AdvKey, AdvMetric>;

/** One team's advanced stats at one event. NaN where unknown (e.g. RP OPR without RP data). */
export type AdvValues = Record<AdvKey, number>;

export const blankAdv = (): AdvValues => ({ rs: NaN, rpOpr: NaN, dpr: NaN, adjDpr: NaN, ccwm: NaN });

/** Whether `a` beats `b` for this metric (NaN never beats anything). */
export function beats(m: AdvMetric, a: number, b: number): boolean {
	if (!Number.isFinite(a)) return false;
	if (!Number.isFinite(b)) return true;
	return m.lower ? a < b : a > b;
}

/** A sort key where higher is always better, so callers can sort one way. */
export const goodness = (m: AdvMetric, v: number) => (m.lower ? -v : v);
