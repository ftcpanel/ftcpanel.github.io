<script lang="ts">
	import type { Leaders, OprLeader } from '#lib/api/stats.ts';
	import { shortDate } from '#lib/global/charts.ts';
	import TeamLinks from './TeamLinks.svelte';

	let { leaders, season }: { leaders: Leaders; season: number } = $props();

	const oprLists = $derived<{ id: string; title: string; rows: OprLeader[] }[]>(
		[
			{ id: 'total', title: 'top OPR (combined)', rows: leaders.topOprsByMetric?.total ?? leaders.topOprs },
			{ id: 'teleop', title: 'top OPR (tele)', rows: leaders.topOprsByMetric?.teleop ?? [] },
			{ id: 'auto', title: 'top OPR (auto)', rows: leaders.topOprsByMetric?.auto ?? [] }
		].filter((l) => l.rows.length)
	);
	const penalties = $derived(leaders.topPenalties ?? []);
</script>

{#snippet eventLine(event: string, eventName: string, extra?: string)}
	<span class="block truncate text-xs text-muted">
		<a class="hover:text-accent hover:underline" href="/events/{season}/{event}">{eventName}</a>{#if extra}&nbsp;· {extra}{/if}
	</span>
{/snippet}

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
	<section class="card p-5" aria-labelledby="top-scores-h">
		<h2 id="top-scores-h" class="font-semibold tracking-tight">top scores</h2>
		<ol class="mt-2 divide-y divide-line text-sm">
			{#each leaders.topScores as r, i (i)}
				<li class="flex items-baseline gap-2 py-2">
					<span class="w-5 text-muted tabular-nums">{i + 1}</span>
					<span class="min-w-0 flex-1">
						<TeamLinks teams={r.teams} />
						{@render eventLine(r.event, r.eventName, `${r.match} · ${shortDate(r.date)}`)}
					</span>
					<span class="font-semibold tabular-nums">{r.value}</span>
				</li>
			{/each}
		</ol>
	</section>

	{#each oprLists as list (list.id)}
		<section class="card p-5" aria-labelledby="top-opr-{list.id}-h">
			<h2 id="top-opr-{list.id}-h" class="font-semibold tracking-tight">{list.title}</h2>
			<ol class="mt-2 divide-y divide-line text-sm">
				{#each list.rows as r, i (i)}
					<li class="flex items-baseline gap-2 py-2">
						<span class="w-5 text-muted tabular-nums">{i + 1}</span>
						<span class="min-w-0 flex-1">
							<a class="font-medium hover:text-accent" href="/teams/{r.team.number}">{r.team.number}</a>
							<span class="text-muted">{r.team.name}</span>
							{@render eventLine(r.event, r.eventName, shortDate(r.date))}
						</span>
						<span class="font-semibold tabular-nums">{r.value.toFixed(1)}</span>
					</li>
				{/each}
			</ol>
		</section>
	{/each}

	{#if penalties.length}
		<section class="card p-5" aria-labelledby="top-pen-h">
			<h2 id="top-pen-h" class="font-semibold tracking-tight">top penalty points total</h2>
			<ol class="mt-2 divide-y divide-line text-sm">
				{#each penalties as r, i (i)}
					<li class="flex items-baseline gap-2 py-2">
						<span class="w-5 text-muted tabular-nums">{i + 1}</span>
						<span class="min-w-0 flex-1">
							<span class="text-red-al"><TeamLinks teams={r.red.teams} /></span>
							<span class="mx-0.5 text-xs text-muted">vs</span>
							<span class="text-blue-al"><TeamLinks teams={r.blue.teams} /></span>
							{@render eventLine(r.event, r.eventName, `${r.match} · ${shortDate(r.date)}`)}
						</span>
						<span class="font-semibold tabular-nums">{r.value}</span>
					</li>
				{/each}
			</ol>
		</section>
	{/if}

	<section class="card p-5" aria-labelledby="gains-h">
		<h2 id="gains-h" class="font-semibold tracking-tight">most improved</h2>
		<ol class="mt-2 divide-y divide-line text-sm">
			{#each leaders.biggestGains as r, i (i)}
				<li class="flex items-baseline gap-2 py-2">
					<span class="w-5 text-muted tabular-nums">{i + 1}</span>
					<span class="min-w-0 flex-1">
						<a class="font-medium hover:text-accent" href="/teams/{r.team.number}">{r.team.number}</a>
						<span class="text-muted">{r.team.name}</span>
						<span class="block text-xs text-muted">
							<a class="hover:text-accent hover:underline" href="/events/{season}/{r.first.event}" title={r.first.eventName}
								>{r.first.value.toFixed(1)} on {shortDate(r.first.date)}</a
							>
							→
							<a class="hover:text-accent hover:underline" href="/events/{season}/{r.latest.event}" title={r.latest.eventName}
								>{r.latest.value.toFixed(1)} on {shortDate(r.latest.date)}</a
							>
						</span>
					</span>
					<span class="font-semibold text-accent tabular-nums">+{r.gain.toFixed(1)}</span>
				</li>
			{/each}
		</ol>
	</section>
</div>
