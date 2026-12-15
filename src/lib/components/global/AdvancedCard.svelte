<script lang="ts">
	// RS, RP OPR, DPR, adj DPR and CCWM across the field: each team's best event as a histogram with
	// percentiles, and the top 10 teams. From `{scope}/advanced.json` (server/src/stats/ratings.ts).
	import type { AdvancedSummary, OprHistogram } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { oprHistogram, shortDate } from '#lib/global/charts.ts';
	import { ADV_METRICS, type AdvKey } from '#lib/model/advanced.ts';

	let { summary, season }: { summary: AdvancedSummary; season: number } = $props();

	let key = $state<AdvKey>('ccwm');
	const options = ADV_METRICS.map((m) => ({ value: m.key, label: m.label }));
	const m = $derived(ADV_METRICS.find((x) => x.key === key)!);
	const h = $derived(summary.metrics[key]);
	const fmt = (v: number | null | undefined) => (v == null ? '–' : v.toFixed(m.digits));
	const chips = $derived<[string, number | null][]>(
		h
			? [
					['median', h.percentiles.p50],
					['top 25%', m.lower ? h.percentiles.p25 : h.percentiles.p75],
					['top 10%', m.lower ? h.percentiles.p10 : h.percentiles.p90],
					['top 1%', m.lower ? h.percentiles.p1 : h.percentiles.p99]
				]
			: []
	);
	/** The chart helper's shape: percentiles as numbers, the leader as `best`. */
	const chart = $derived<OprHistogram | null>(
		h && h.teams > 0
			? {
					teams: h.teams,
					binWidth: h.binWidth,
					bins: h.bins,
					percentiles: Object.fromEntries(Object.entries(h.percentiles).map(([k, v]) => [k, v ?? NaN])) as OprHistogram['percentiles'],
					best: h.top[0] ?? null
				}
			: null
	);
</script>

<section class="card p-5 sm:p-6" aria-labelledby="adv-dist-h">
	<h2 id="adv-dist-h" class="text-lg font-semibold tracking-tight">advanced stats</h2>
	<p class="text-sm text-muted">
		each team's best {m.label} (events with at least {summary.minQuals} quals){m.lower ? ', where lower is better' : ''}. {m.title}
	</p>
	<Segmented bind:value={key} {options} class="mt-3" />

	{#if !chart}
		<p class="mt-4 rounded-2xl bg-surface-2 p-6 text-center text-sm text-muted">
			{m.label} fills in after the backend's next nightly run, once it has RP data for every event.
		</p>
	{:else}
		<div class="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
			<div class="min-w-0">
				<p class="flex flex-wrap gap-1.5 text-xs">
					{#each chips as [label, v] (label)}
						<span class="rounded-full bg-surface-2 px-2.5 py-1"><span class="text-muted">{label}</span> <span class="font-semibold tabular-nums">{fmt(v)}</span></span>
					{/each}
					<span class="rounded-full bg-surface-2 px-2.5 py-1 text-muted">{h.teams.toLocaleString()} teams</span>
				</p>
				<div class="mt-3">
					<Chart
						option={(t) => oprHistogram(t, chart, m.label, { lower: m.lower, clickable: false })}
						height={240}
						label="histogram of team best {m.label} with median, top 25%, top 10% and best markers"
					/>
				</div>
			</div>
			<div class="min-w-0">
				<h3 class="text-sm font-semibold">{m.lower ? 'lowest' : 'top'} {m.label}</h3>
				<ol class="mt-1 divide-y divide-line text-sm">
					{#each h.top as r, i (i)}
						<li class="flex items-baseline gap-2 py-1.5">
							<span class="w-5 text-muted tabular-nums">{i + 1}</span>
							<span class="min-w-0 flex-1">
								<a class="font-medium hover:text-accent" href="/teams/{r.team.number}">{r.team.number}</a>
								<span class="text-muted">{r.team.name}</span>
								<span class="block truncate text-xs text-muted">
									<a class="hover:text-accent hover:underline" href="/events/{season}/{r.event}">{r.eventName}</a>&nbsp;· {shortDate(r.date)}
								</span>
							</span>
							<span class="font-semibold tabular-nums">{fmt(r.value)}</span>
						</li>
					{/each}
				</ol>
			</div>
		</div>
	{/if}
</section>
