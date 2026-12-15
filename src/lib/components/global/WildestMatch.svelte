<script lang="ts">
	import type { PenaltyMatch } from '#lib/api/stats.ts';
	import { shortDate } from '#lib/global/charts.ts';
	import TeamLinks from './TeamLinks.svelte';

	let { match: m, season, where }: { match: PenaltyMatch; season: number; where: string } = $props();

	const sides = $derived([
		{ key: 'red', label: 'red', side: m.red, tone: 'bg-red-al-soft text-red-al', won: m.red.total > m.blue.total },
		{ key: 'blue', label: 'blue', side: m.blue, tone: 'bg-blue-al-soft text-blue-al', won: m.blue.total > m.red.total }
	]);
</script>

<section class="card p-5 sm:p-6" aria-labelledby="wild-h">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h2 id="wild-h" class="text-lg font-semibold tracking-tight">wildest match</h2>
			<p class="text-sm text-muted">the most penalty points in one match {where}.</p>
		</div>
		<p class="text-right">
			<span class="font-display text-4xl tabular-nums">{m.value}</span>
			<span class="block text-xs text-muted">penalty points</span>
		</p>
	</div>

	<div class="mt-4 grid grid-cols-2 gap-2">
		{#each sides as s (s.key)}
			<div class="rounded-2xl px-3.5 py-3 {s.tone}">
				<p class="text-xs font-semibold">{s.label}{s.won ? ' · won' : ''}</p>
				<p class="mt-1 text-sm text-ink"><TeamLinks teams={s.side.teams} class="font-semibold" /></p>
				<p class="mt-2 font-display text-2xl text-ink tabular-nums">{s.side.total}</p>
				<p class="text-xs text-muted">{s.side.np} without penalties · gave away {s.side.committed}</p>
			</div>
		{/each}
	</div>

	<p class="mt-3 text-sm text-muted">
		<a class="font-medium text-ink hover:text-accent hover:underline" href="/events/{season}/{m.event}">{m.eventName}</a>
		· {m.match} · {shortDate(m.date)}
	</p>
	<p class="mt-4 text-sm italic text-muted">please tell me you recorded this.</p>
</section>
