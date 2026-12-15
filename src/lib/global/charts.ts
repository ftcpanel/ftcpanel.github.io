// ECharts options for the Global Breakdown tab. Each takes the theme first so Chart.svelte can rebuild
// it when the color scheme flips.
import type { EChartsCoreOption } from 'echarts/core';
import type { Backtest, Margins, OprDistribution, OprHistogram, OprPeriod, RegionRow, WeekRow } from '#lib/api/stats.ts';
import { axisStyle, baseOption, type ChartTheme } from '#lib/charts/theme.ts';
import { regionName } from '#lib/regions.ts';

const dayFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
/** "Nov 3" from YYYY-MM-DD. */
export const shortDate = (iso: string) => dayFmt.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthLabel = (ym: string) => monthFmt.format(new Date(`${ym}-01T00:00:00Z`));

const grid = { left: 8, right: 12, top: 28, bottom: 4, containLabel: true };
const legend = (t: ChartTheme) => ({ top: 0, left: 0, icon: 'roundRect', itemWidth: 10, itemHeight: 10, textStyle: { color: t.muted } });
const catAxis = (t: ChartTheme, data: string[]) => ({ type: 'category' as const, data, ...axisStyle(t), splitLine: { show: false } });
const valAxis = (t: ChartTheme, name?: string) => ({
	type: 'value' as const,
	...axisStyle(t),
	...(name ? { name, nameTextStyle: { color: t.muted, align: 'left' as const } } : {})
});

/** Weekly no-penalty alliance score: p25–p75 band, median, p90 and the week's best. */
export function scoreTrend(t: ChartTheme, weeks: WeekRow[]): EChartsCoreOption {
	const x = weeks.map((w) => `week of ${shortDate(w.week)}`);
	return {
		...baseOption(t),
		grid,
		legend: { ...legend(t), data: ['median', 'middle half', 'top 10%', 'best'] },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const w = weeks[items[0].dataIndex];
				return `<b>${x[items[0].dataIndex]}</b><br>median ${w.np.p50} · middle half ${w.np.p25}–${w.np.p75}<br>top 10% ≥ ${w.np.p90} · best ${w.np.max}<br>${w.matches} matches`;
			}
		},
		xAxis: catAxis(t, x.map((s) => s.replace('week of ', ''))),
		yAxis: valAxis(t),
		series: [
			{ name: 'band-base', type: 'line', stack: 'band', data: weeks.map((w) => w.np.p25), symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
			{
				name: 'middle half',
				type: 'line',
				stack: 'band',
				data: weeks.map((w) => w.np.p75 - w.np.p25),
				symbol: 'none',
				lineStyle: { opacity: 0 },
				areaStyle: { color: `${t.accent}33` },
				itemStyle: { color: `${t.accent}55` }
			},
			{ name: 'median', type: 'line', data: weeks.map((w) => w.np.p50), symbolSize: 6, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } },
			{ name: 'top 10%', type: 'line', data: weeks.map((w) => w.np.p90), symbol: 'none', lineStyle: { type: 'dashed', width: 1.5 }, itemStyle: { color: t.ink } },
			{ name: 'best', type: 'line', data: weeks.map((w) => w.np.max), symbolSize: 6, lineStyle: { opacity: 0 }, itemStyle: { color: t.red } }
		]
	};
}

/** Average points per alliance from each scoring component, stacked, by week. */
export function pointSources(t: ChartTheme, weeks: WeekRow[], components: { key: string; label: string }[]): EChartsCoreOption {
	return {
		...baseOption(t),
		grid,
		legend: legend(t),
		tooltip: { ...baseOption(t).tooltip, trigger: 'axis' },
		xAxis: catAxis(t, weeks.map((w) => shortDate(w.week))),
		yAxis: valAxis(t),
		series: components.map((c, i) => ({
			name: c.label,
			type: 'bar',
			stack: 'pts',
			barMaxWidth: 28,
			data: weeks.map((w) => w.components[c.key] ?? 0),
			itemStyle: { color: t.comps[i % t.comps.length], borderRadius: i === components.length - 1 ? [6, 6, 0, 0] : 0 }
		}))
	};
}

/** Matches played per week (bars) and average penalty points given away per alliance (line). */
export function activity(t: ChartTheme, weeks: WeekRow[]): EChartsCoreOption {
	return {
		...baseOption(t),
		grid: { ...grid, right: 8 },
		legend: legend(t),
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const w = weeks[items[0].dataIndex];
				return `<b>week of ${shortDate(w.week)}</b><br>${w.matches} matches · ${w.events} events · ${w.teams} teams<br>${w.penaltyAvg} penalty pts per alliance`;
			}
		},
		xAxis: catAxis(t, weeks.map((w) => shortDate(w.week))),
		yAxis: [valAxis(t), { ...valAxis(t), splitLine: { show: false } }],
		series: [
			{ name: 'matches', type: 'bar', barMaxWidth: 28, data: weeks.map((w) => w.matches), itemStyle: { color: `${t.accent}99`, borderRadius: [6, 6, 0, 0] } },
			{ name: 'penalty pts / alliance', type: 'line', yAxisIndex: 1, data: weeks.map((w) => w.penaltyAvg), symbolSize: 5, itemStyle: { color: t.red } }
		]
	};
}

const binLabel = (from: number, width: number) => `${fmt(from)}–${fmt(from + width)}`;
/** Bin edges can be fractional (0.5-wide auto bins); keep labels short. */
const fmt = (n: number) => String(Math.round(n * 10) / 10);

/** Index of the histogram bin holding a value, clamped to the bins shown. */
export function binIndex(bins: { from: number }[], width: number, v: number): number {
	if (!bins.length) return 0;
	const i = Math.floor(v / width) - Math.round(bins[0].from / width);
	return Math.max(0, Math.min(bins.length - 1, i));
}

/** Histogram bars that open the bar's drill-down page on click. */
function clickableBars(t: ChartTheme, counts: number[], color: string) {
	return {
		type: 'bar' as const,
		barCategoryGap: '8%',
		cursor: 'pointer',
		data: counts,
		itemStyle: { color, borderRadius: [4, 4, 0, 0] },
		emphasis: { itemStyle: { color: t.accent } }
	};
}

/** Histogram of each team's best OPR for one metric, with percentile markers and the best team. */
export function oprHistogram(
	t: ChartTheme,
	d: OprHistogram,
	what = 'OPR',
	/** `lower`: lower is better (DPR), so "top" marks sit at the low percentiles. `clickable`: bars open a drill-down. */
	opts: { lower?: boolean; clickable?: boolean; mine?: { label: string; value: number } } = {}
): EChartsCoreOption {
	const labels = d.bins.map((b) => binLabel(b.from, d.binWidth));
	const at = (v: number) => labels[binIndex(d.bins, d.binWidth, v)];
	const p = d.percentiles;
	const marks: [string, number][] = [
		['median', p.p50],
		['top 25%', opts.lower ? p.p25 : p.p75],
		['top 10%', opts.lower ? p.p10 : p.p90]
	];
	const hint = opts.clickable === false ? '' : '<br><span style="opacity:.7">click to see them</span>';
	return {
		...baseOption(t),
		grid: { ...grid, top: 34 },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number; value: number }[]) =>
				`<b>${what} ${labels[items[0].dataIndex]}</b><br>${items[0].value} teams${hint}`
		},
		xAxis: { ...catAxis(t, labels), axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: string) => v.split('–')[0] } },
		yAxis: valAxis(t),
		series: [
			{
				...clickableBars(
					t,
					d.bins.map((b) => b.count),
					`${t.accent}aa`
				),
				markLine: {
					symbol: 'none',
					silent: true,
					lineStyle: { color: t.ink, type: 'dashed' },
					// Labels would collide (percentiles sit a bin or two apart); the card lists the values.
					label: { show: false },
					data: [
						...marks.map(([name, v]) => ({ name: `${name} ${v}`, xAxis: at(v) })),
						...(d.best ? [{ name: `best ${d.best.value}`, xAxis: at(d.best.value), lineStyle: { color: t.red, type: 'solid' } }] : []),
						// The user's team gets the only label, so it reads at a glance.
						...(opts.mine
							? [
									{
										name: opts.mine.label,
										xAxis: at(opts.mine.value),
										lineStyle: { color: t.blue, type: 'solid', width: 2 },
										label: { show: true, formatter: opts.mine.label, color: t.blue, fontWeight: 'bold', position: 'end' }
									}
								]
							: [])
					]
				}
			}
		]
	};
}

type Period = OprPeriod & { label: string };

/** Old files have months, new ones weeks. */
export function oprPeriods(d: OprDistribution): Period[] {
	if (d.byWeek?.length) return d.byWeek.map((w) => ({ ...w, label: shortDate(w.week) }));
	return (d.byMonth ?? []).map((m) => ({ ...m, label: monthLabel(m.month) }));
}

/** How the whole field's event OPRs move through the season: median, middle half, top 10% and best. */
export function oprOverTime(t: ChartTheme, periods: Period[], weekly: boolean): EChartsCoreOption {
	const hasMax = periods.some((p) => p.max != null);
	return {
		...baseOption(t),
		grid,
		legend: { ...legend(t), data: ['median', 'middle half', 'top 10%', ...(hasMax ? ['best'] : [])] },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const m = periods[items[0].dataIndex];
				const best = m.max != null ? `<br>best ${m.max}${m.maxTeam ? ` · ${m.maxTeam.number} ${m.maxTeam.name}` : ''}` : '';
				return `<b>${weekly ? 'week of ' : ''}${m.label}</b><br>median ${m.p50} · middle half ${m.p25}–${m.p75}<br>top 10% ≥ ${m.p90}${best}<br>${m.n} team-events`;
			}
		},
		xAxis: catAxis(
			t,
			periods.map((p) => p.label)
		),
		yAxis: valAxis(t),
		series: [
			{ name: 'band-base', type: 'line', stack: 'b', data: periods.map((m) => m.p25), symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
			{
				name: 'middle half',
				type: 'line',
				stack: 'b',
				data: periods.map((m) => m.p75 - m.p25),
				symbol: 'none',
				lineStyle: { opacity: 0 },
				areaStyle: { color: `${t.accent}33` },
				itemStyle: { color: `${t.accent}55` }
			},
			{ name: 'median', type: 'line', data: periods.map((m) => m.p50), symbolSize: 6, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } },
			{ name: 'top 10%', type: 'line', data: periods.map((m) => m.p90), symbol: 'none', lineStyle: { type: 'dashed' }, itemStyle: { color: t.ink } },
			...(hasMax
				? [{ name: 'best', type: 'line', data: periods.map((m) => m.max ?? null), symbolSize: 6, lineStyle: { opacity: 0 }, itemStyle: { color: t.red } }]
				: [])
		]
	};
}

export function marginHistogram(t: ChartTheme, m: Margins): EChartsCoreOption {
	const labels = m.bins.map((b) => binLabel(b.from, m.binWidth));
	return {
		...baseOption(t),
		grid: { ...grid, top: 12 },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number; value: number }[]) =>
				`<b>won by ${labels[items[0].dataIndex]}</b><br>${items[0].value} matches<br><span style="opacity:.7">click to see them</span>`
		},
		xAxis: { ...catAxis(t, labels), axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: string) => v.split('–')[0] } },
		yAxis: valAxis(t),
		series: [
			{
				...clickableBars(
					t,
					m.bins.map((b) => b.count),
					`${t.ink}55`
				),
				markLine: {
					symbol: 'none',
					silent: true,
					label: { show: false },
					data: [
						{ name: `median ${m.median}`, xAxis: labels[binIndex(m.bins, m.binWidth, m.median)], lineStyle: { color: t.ink, type: 'dashed' } },
						...(m.max != null ? [{ name: `biggest ${m.max}`, xAxis: labels[binIndex(m.bins, m.binWidth, m.max)], lineStyle: { color: t.red, type: 'solid' } }] : [])
					]
				}
			}
		]
	};
}

/** Median, top-10% and best OPR per region, strongest median first. */
export function regionBars(t: ChartTheme, rows: RegionRow[]): EChartsCoreOption {
	const shown = [...rows].reverse(); // ECharts draws category axes bottom-up
	return {
		...baseOption(t),
		grid: { ...grid, top: 28 },
		legend: legend(t),
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const r = shown[items[0].dataIndex];
				const best = r.max != null ? `<br>best ${r.max}${r.maxTeam ? ` · ${r.maxTeam.number} ${r.maxTeam.name}` : ''}` : '';
				return `<b>${regionName(r.region)}</b><br>median ${r.p50} · top 10% ≥ ${r.p90}${best}<br>${r.teams} teams · ${r.events} events`;
			}
		},
		xAxis: valAxis(t),
		yAxis: { ...catAxis(t, shown.map((r) => regionName(r.region))), axisLabel: { ...axisStyle(t).axisLabel, width: 120, overflow: 'truncate' } },
		series: [
			{ name: 'median', type: 'bar', data: shown.map((r) => r.p50), barMaxWidth: 8, itemStyle: { color: t.accent, borderRadius: [0, 4, 4, 0] } },
			{ name: 'top 10%', type: 'bar', data: shown.map((r) => r.p90), barMaxWidth: 8, itemStyle: { color: `${t.accent}55`, borderRadius: [0, 4, 4, 0] } },
			...(shown.some((r) => r.max != null)
				? [{ name: 'best', type: 'bar', data: shown.map((r) => r.max ?? null), barMaxWidth: 8, itemStyle: { color: `${t.red}99`, borderRadius: [0, 4, 4, 0] } }]
				: [])
		]
	};
}

/**
 * Season-high progression, one evenly spaced step per record (1..n) with its date under the number, so
 * a burst of records at one big event doesn't bunch up.
 */
export function recordSteps(t: ChartTheme, steps: { date: string; value: number }[], label: (i: number) => string): EChartsCoreOption {
	const x = steps.map((s, i) => `#${i + 1}\n${shortDate(s.date)}`);
	// Thin out labels when there are many records; every point still has a tooltip.
	const every = Math.max(0, Math.ceil(steps.length / 14) - 1);
	return {
		...baseOption(t),
		grid: { ...grid, top: 12 },
		tooltip: { ...baseOption(t).tooltip, trigger: 'item', formatter: (p: { dataIndex: number }) => label(p.dataIndex) },
		xAxis: {
			...catAxis(t, x),
			boundaryGap: false,
			axisLabel: { ...axisStyle(t).axisLabel, interval: every, lineHeight: 15, rich: {} }
		},
		yAxis: { ...valAxis(t), scale: true },
		series: [{ type: 'line', step: 'end', data: steps.map((s) => s.value), symbolSize: 8, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } }]
	};
}

/** Predicted favorite chance vs how often the favorite won, per 10-point bucket. */
export function calibrationBars(t: ChartTheme, b: Backtest['calibration']): EChartsCoreOption {
	const rows = b.filter((r) => r.matches > 0);
	return {
		...baseOption(t),
		grid,
		legend: { ...legend(t), data: ['predicted', 'favorite won'] },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const r = rows[items[0].dataIndex];
				return `<b>favorite at ${r.from}–${r.to}%</b><br>predicted ${r.predicted}% · won ${r.actual}%<br>${r.matches.toLocaleString()} matches`;
			}
		},
		xAxis: catAxis(
			t,
			rows.map((r) => `${r.from}–${r.to}%`)
		),
		yAxis: { ...valAxis(t), min: 0, max: 100, axisLabel: { ...axisStyle(t).axisLabel, formatter: '{value}%' } },
		series: [
			{ name: 'predicted', type: 'bar', barMaxWidth: 26, data: rows.map((r) => r.predicted), itemStyle: { color: `${t.accent}55`, borderRadius: [4, 4, 0, 0] } },
			{ name: 'favorite won', type: 'bar', barMaxWidth: 26, data: rows.map((r) => r.actual), itemStyle: { color: t.accent, borderRadius: [4, 4, 0, 0] } }
		]
	};
}

/** Share of decided matches the model called right, by week. */
export function accuracyByWeek(t: ChartTheme, weeks: Backtest['byWeek']): EChartsCoreOption {
	const rows = weeks.filter((w) => w.matches > 0);
	return {
		...baseOption(t),
		grid,
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const w = rows[items[0].dataIndex];
				return `<b>week of ${shortDate(w.week)}</b><br>called ${w.called.toLocaleString()} of ${w.matches.toLocaleString()} (${w.accuracy}%)`;
			}
		},
		xAxis: catAxis(
			t,
			rows.map((w) => shortDate(w.week))
		),
		yAxis: { ...valAxis(t), min: (v: { min: number }) => Math.min(50, Math.floor(v.min / 10) * 10), max: 100, axisLabel: { ...axisStyle(t).axisLabel, formatter: '{value}%' } },
		series: [{ type: 'line', data: rows.map((w) => w.accuracy), symbolSize: 6, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } }]
	};
}
