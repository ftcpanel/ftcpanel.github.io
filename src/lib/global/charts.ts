// ECharts options for the Global Breakdown tab. Each takes the theme first so Chart.svelte can rebuild
// it when the color scheme flips.
import type { EChartsCoreOption } from 'echarts/core';
import type { Margins, OprDistribution, RegionRow, WeekRow } from '#lib/api/stats.ts';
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
	const x = weeks.map((w) => `Week of ${shortDate(w.week)}`);
	return {
		...baseOption(t),
		grid,
		legend: { ...legend(t), data: ['Median', 'Middle half', 'Top 10%', 'Best'] },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const w = weeks[items[0].dataIndex];
				return `<b>${x[items[0].dataIndex]}</b><br>Median ${w.np.p50} · middle half ${w.np.p25}–${w.np.p75}<br>Top 10% ≥ ${w.np.p90} · best ${w.np.max}<br>${w.matches} matches`;
			}
		},
		xAxis: catAxis(t, x.map((s) => s.replace('Week of ', ''))),
		yAxis: valAxis(t),
		series: [
			{ name: 'band-base', type: 'line', stack: 'band', data: weeks.map((w) => w.np.p25), symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
			{
				name: 'Middle half',
				type: 'line',
				stack: 'band',
				data: weeks.map((w) => w.np.p75 - w.np.p25),
				symbol: 'none',
				lineStyle: { opacity: 0 },
				areaStyle: { color: `${t.accent}33` },
				itemStyle: { color: `${t.accent}55` }
			},
			{ name: 'Median', type: 'line', data: weeks.map((w) => w.np.p50), symbolSize: 6, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } },
			{ name: 'Top 10%', type: 'line', data: weeks.map((w) => w.np.p90), symbol: 'none', lineStyle: { type: 'dashed', width: 1.5 }, itemStyle: { color: t.ink } },
			{ name: 'Best', type: 'line', data: weeks.map((w) => w.np.max), symbolSize: 6, lineStyle: { opacity: 0 }, itemStyle: { color: t.red } }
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
				return `<b>Week of ${shortDate(w.week)}</b><br>${w.matches} matches · ${w.events} events · ${w.teams} teams<br>${w.penaltyAvg} penalty pts per alliance`;
			}
		},
		xAxis: catAxis(t, weeks.map((w) => shortDate(w.week))),
		yAxis: [valAxis(t), { ...valAxis(t), splitLine: { show: false } }],
		series: [
			{ name: 'Matches', type: 'bar', barMaxWidth: 28, data: weeks.map((w) => w.matches), itemStyle: { color: `${t.accent}99`, borderRadius: [6, 6, 0, 0] } },
			{ name: 'Penalty pts / alliance', type: 'line', yAxisIndex: 1, data: weeks.map((w) => w.penaltyAvg), symbolSize: 5, itemStyle: { color: t.red } }
		]
	};
}

const binLabel = (from: number, width: number) => `${from}–${from + width}`;

/** Histogram of each team's best np OPR with percentile markers. */
export function oprHistogram(t: ChartTheme, d: OprDistribution): EChartsCoreOption {
	const labels = d.bins.map((b) => binLabel(b.from, d.binWidth));
	const binOf = (v: number) => labels[Math.max(0, Math.min(d.bins.length - 1, Math.floor(v / d.binWidth) - Math.floor(d.bins[0]?.from / d.binWidth)))];
	const marks: [string, number][] = [
		['Median', d.percentiles.p50],
		['Top 25%', d.percentiles.p75],
		['Top 10%', d.percentiles.p90]
	];
	return {
		...baseOption(t),
		grid: { ...grid, top: 34 },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number; value: number }[]) => `<b>OPR ${labels[items[0].dataIndex]}</b><br>${items[0].value} teams`
		},
		xAxis: { ...catAxis(t, labels), axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: string) => v.split('–')[0] } },
		yAxis: valAxis(t),
		series: [
			{
				type: 'bar',
				barCategoryGap: '8%',
				data: d.bins.map((b) => b.count),
				itemStyle: { color: `${t.accent}aa`, borderRadius: [4, 4, 0, 0] },
				markLine: {
					symbol: 'none',
					silent: true,
					lineStyle: { color: t.ink, type: 'dashed' },
					// Labels would collide (percentiles sit a bin or two apart); the card lists the values.
					label: { show: false },
					data: marks.map(([name, v]) => ({ name: `${name} ${v}`, xAxis: binOf(v) }))
				}
			}
		]
	};
}

/** How the whole field's event OPRs move through the season: median line with p10–p90 whiskers. */
export function oprByMonth(t: ChartTheme, d: OprDistribution): EChartsCoreOption {
	const x = d.byMonth.map((m) => monthLabel(m.month));
	return {
		...baseOption(t),
		grid,
		legend: { ...legend(t), data: ['Median', 'Middle half', 'Top 10%'] },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'axis',
			formatter: (items: { dataIndex: number }[]) => {
				const m = d.byMonth[items[0].dataIndex];
				return `<b>${x[items[0].dataIndex]}</b><br>Median ${m.p50} · middle half ${m.p25}–${m.p75}<br>Top 10% ≥ ${m.p90}<br>${m.n} team-events`;
			}
		},
		xAxis: catAxis(t, x),
		yAxis: valAxis(t),
		series: [
			{ name: 'band-base', type: 'line', stack: 'b', data: d.byMonth.map((m) => m.p25), symbol: 'none', lineStyle: { opacity: 0 }, silent: true },
			{
				name: 'Middle half',
				type: 'line',
				stack: 'b',
				data: d.byMonth.map((m) => m.p75 - m.p25),
				symbol: 'none',
				lineStyle: { opacity: 0 },
				areaStyle: { color: `${t.accent}33` },
				itemStyle: { color: `${t.accent}55` }
			},
			{ name: 'Median', type: 'line', data: d.byMonth.map((m) => m.p50), symbolSize: 7, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } },
			{ name: 'Top 10%', type: 'line', data: d.byMonth.map((m) => m.p90), symbol: 'none', lineStyle: { type: 'dashed' }, itemStyle: { color: t.ink } }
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
			formatter: (items: { dataIndex: number; value: number }[]) => `<b>Won by ${labels[items[0].dataIndex]}</b><br>${items[0].value} matches`
		},
		xAxis: { ...catAxis(t, labels), axisLabel: { ...axisStyle(t).axisLabel, formatter: (v: string) => v.split('–')[0] } },
		yAxis: valAxis(t),
		series: [{ type: 'bar', barCategoryGap: '8%', data: m.bins.map((b) => b.count), itemStyle: { color: `${t.ink}55`, borderRadius: [4, 4, 0, 0] } }]
	};
}

/** Median and top-10% best OPR per region, strongest median first. */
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
				return `<b>${regionName(r.region)}</b><br>Median ${r.p50} · top 10% ≥ ${r.p90}<br>${r.teams} teams · ${r.events} events`;
			}
		},
		xAxis: valAxis(t),
		yAxis: { ...catAxis(t, shown.map((r) => regionName(r.region))), axisLabel: { ...axisStyle(t).axisLabel, width: 120, overflow: 'truncate' } },
		series: [
			{ name: 'Median', type: 'bar', data: shown.map((r) => r.p50), barMaxWidth: 10, itemStyle: { color: t.accent, borderRadius: [0, 4, 4, 0] } },
			{ name: 'Top 10%', type: 'bar', data: shown.map((r) => r.p90), barMaxWidth: 10, itemStyle: { color: `${t.accent}55`, borderRadius: [0, 4, 4, 0] } }
		]
	};
}

/** Season-high progression as a step line over time. */
export function recordSteps(t: ChartTheme, steps: { date: string; value: number }[], label: (i: number) => string): EChartsCoreOption {
	const now = new Date().toISOString();
	const data = steps.map((s) => [s.date.length === 10 ? `${s.date}T12:00:00Z` : s.date, s.value]);
	// Carry the current record to today so the line ends at "now".
	const tail = steps.length ? [[now, steps.at(-1)!.value]] : [];
	return {
		...baseOption(t),
		grid: { ...grid, top: 12 },
		tooltip: {
			...baseOption(t).tooltip,
			trigger: 'item',
			formatter: (p: { dataIndex: number; seriesIndex: number }) => (p.seriesIndex === 0 ? label(p.dataIndex) : '')
		},
		xAxis: { type: 'time', ...axisStyle(t), splitLine: { show: false } },
		yAxis: { ...valAxis(t), scale: true },
		series: [
			{ type: 'line', step: 'end', data, symbolSize: 8, lineStyle: { width: 2.5 }, itemStyle: { color: t.accent } },
			{ type: 'line', data: [...data.slice(-1), ...tail], symbol: 'none', silent: true, lineStyle: { type: 'dashed', width: 1.5 }, itemStyle: { color: t.accent } }
		]
	};
}
