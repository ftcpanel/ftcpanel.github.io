<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { topPercent } from '#lib/api/ratings.ts';
	import { fetchStats, type OprDistribution, type OprTeamsFile } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { oprHistogram } from '#lib/global/charts.ts';
	import { binHref, teamSpot } from '#lib/global/bins.ts';
	import { myTeam } from '#lib/stores/myTeam.svelte.ts';
	import { activeSeason } from '#lib/stores/season.svelte.ts';

	let { opr, scope }: { opr: OprDistribution; scope: string } = $props();

	let metric = $state('total');
	const options = $derived((opr.metrics ?? [{ key: 'total', label: 'total' }]).map((m) => ({ value: m.key, label: m.label.toLowerCase() })));
	const h = $derived(opr.byMetric?.[metric] ?? opr);
	const what = $derived(metric === 'total' ? 'OPR' : `${metric} OPR`);
	const chips = $derived<[string, number][]>([
		['median', h.percentiles.p50],
		['top 25%', h.percentiles.p75],
		['top 10%', h.percentiles.p90],
		['top 1%', h.percentiles.p99]
	]);

	// Same file and cache key as the /global/bin drill-down, fetched only when a team is set in settings.
	const season = $derived(activeSeason.current);
	const teams = createQuery(() => ({
		queryKey: ['stats', season, scope, 'opr-teams.json'],
		queryFn: ({ signal }) => fetchStats<OprTeamsFile>(`${season}/${scope}/opr-teams.json`, signal),
		enabled: !!myTeam.current,
		staleTime: 5 * 60_000,
		retry: 1
	}));
	const mine = $derived(myTeam.current && teams.data ? teamSpot(teams.data, myTeam.current.number, metric) : null);

	function open(i: number) {
		const bin = h.bins[i];
		if (bin) void goto(binHref({ kind: 'opr', scope, metric, from: bin.from, width: h.binWidth }));
	}
</script>

<section class="card p-5 sm:p-6" aria-labelledby="opr-h">
	<h2 id="opr-h" class="text-lg font-semibold tracking-tight">OPR distribution</h2>
	<p class="text-sm text-muted">
		each team's best no-penalty {what} (events with at least {opr.minQuals} quals). dashed lines mark the median, top 25%
		and top 10%, the red line the best team{myTeam.current ? `, the blue line ${myTeam.current.number}` : ''}. click a bar to see who's in it.
	</p>
	{#if options.length > 1}
		<Segmented bind:value={metric} {options} class="mt-3" />
	{/if}
	<p class="mt-3 flex flex-wrap gap-1.5 text-xs">
		{#each chips as [label, v] (label)}
			<span class="rounded-full bg-surface-2 px-2.5 py-1"><span class="text-muted">{label}</span> <span class="font-semibold tabular-nums">{v}</span></span>
		{/each}
		{#if h.best}
			<a class="rounded-full bg-red-al-soft px-2.5 py-1 text-red-al hover:underline" href="/teams/{h.best.team.number}" title="{h.best.team.name} at {h.best.eventName}">
				best <span class="font-semibold tabular-nums">{h.best.value.toFixed(1)}</span> · {h.best.team.number}
			</a>
		{/if}
		{#if myTeam.current && mine}
			<a class="rounded-full bg-blue-al-soft px-2.5 py-1 text-blue-al hover:underline" href="/teams/{myTeam.current.number}" title="{myTeam.current.name} at {mine.eventName}">
				{myTeam.current.number} <span class="font-semibold tabular-nums">{mine.value.toFixed(1)}</span> · #{mine.rank} of {mine.of} · {topPercent({ rank: mine.rank, count: mine.of })}
			</a>
		{:else if myTeam.current && teams.data}
			<span class="rounded-full bg-surface-2 px-2.5 py-1 text-muted">{myTeam.current.number} has no {what} here yet</span>
		{/if}
	</p>
	<div class="mt-3">
		<Chart
			option={(t) => oprHistogram(t, h, what, mine && myTeam.current ? { mine: { label: String(myTeam.current.number), value: mine.value } } : {})}
			height={260}
			label="histogram of team best {what} with median, top 25%, top 10% and best markers"
			oncategoryclick={open}
		/>
	</div>
	{#if h.bins.length}
		<a class="mt-2 inline-block text-sm font-medium text-accent hover:underline" href={binHref({ kind: 'opr', scope, metric, from: h.bins.at(-1)!.from, width: h.binWidth })}>
			browse teams bar by bar, starting from the top
		</a>
	{/if}
</section>
