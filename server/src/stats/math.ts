/** Linear-interpolated quantile of an ascending-sorted array (q in 0..1). NaN when empty. */
export function quantile(sorted: number[], q: number): number {
	if (!sorted.length) return NaN;
	const pos = (sorted.length - 1) * q;
	const lo = Math.floor(pos);
	const hi = Math.ceil(pos);
	return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function round(n: number, digits = 1): number {
	const f = 10 ** digits;
	return Math.round(n * f) / f;
}

export function mean(values: number[]): number {
	return values.length ? values.reduce((a, b) => a + b, 0) / values.length : NaN;
}

/** p10/p25/p50/p75/p90 (and more if asked) of unsorted values, rounded. */
export function summary(values: number[], qs = [0.1, 0.25, 0.5, 0.75, 0.9], digits = 1): Record<string, number> {
	const sorted = [...values].sort((a, b) => a - b);
	const out: Record<string, number> = {};
	for (const q of qs) out[`p${Math.round(q * 100)}`] = round(quantile(sorted, q), digits);
	return out;
}

/** Fixed-width histogram; bins are [from, from + width). */
export function histogram(values: number[], width: number): { from: number; count: number }[] {
	if (!values.length) return [];
	// reduce, not Math.min(...values): a season has tens of thousands of values.
	const first = Math.floor(values.reduce((a, b) => Math.min(a, b)) / width);
	const last = Math.floor(values.reduce((a, b) => Math.max(a, b)) / width);
	const counts = new Array(last - first + 1).fill(0);
	for (const v of values) counts[Math.floor(v / width) - first]++;
	return counts.map((count, i) => ({ from: (first + i) * width, count }));
}

/** Monday (UTC) of the ISO week containing an ISO date or datetime, as YYYY-MM-DD. */
export function weekStart(iso: string): string {
	const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
	const day = (d.getUTCDay() + 6) % 7; // 0 = Monday
	d.setUTCDate(d.getUTCDate() - day);
	return d.toISOString().slice(0, 10);
}

/** A round bin width (1, 2, 5, 10, 20, …) giving roughly 25–40 bins over the bulk of the values. */
export function niceWidth(values: number[], bins = 30, min = 0.5): number {
	if (!values.length) return 1;
	const sorted = [...values].sort((a, b) => a - b);
	const span = quantile(sorted, 0.99) - Math.min(0, sorted[0]);
	const raw = span / bins;
	if (!(raw > 0)) return 1;
	const exp = 10 ** Math.floor(Math.log10(raw));
	const step = [1, 2, 5, 10].find((m) => m * exp >= raw)! * exp;
	return Math.max(step, min);
}
