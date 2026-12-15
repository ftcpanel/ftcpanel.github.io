<script lang="ts">
	import type { MatchStep, OprStep, RecordTimelines, TeamRef } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { recordSteps, shortDate } from '#lib/global/charts.ts';

	let { records, season }: { records: RecordTimelines; season: number } = $props();

	type Kind = 'matches' | 'opr';
	let kind = $state<Kind>('matches');
	/** Long progressions start collapsed to the latest few steps. */
	const COLLAPSED = 8;
	let showAll = $state(false);
	let metric = $state('total');

	const metrics = $derived(
		records.metrics.map((m) => ({ value: m.key, label: m.label.toLowerCase() }))
	);
	const steps = $derived<(MatchStep | OprStep)[]>((kind === 'matches' ? records.matches[metric] : records.opr[metric]) ?? []);
	const metricLabel = $derived(records.metrics.find((m) => m.key === metric)?.label ?? metric);
	const unit = $derived(kind === 'matches' ? (metric === 'total' ? 'pts' : `${metricLabel.toLowerCase()} pts`) : `${metric === 'total' ? '' : `${metricLabel.toLowerCase()} `}OPR`);

	const teamsOf = (s: MatchStep | OprStep): TeamRef[] => ('teams' in s ? s.teams : [s.team]);
	const who = (s: MatchStep | OprStep) => teamsOf(s).map((t) => t.number).join(' + ');
	const value = (s: MatchStep | OprStep) => (kind === 'matches' ? String(s.value) : s.value.toFixed(1));
	const tip = (i: number) => {
		const s = steps[i];
		const names = teamsOf(s).map((t) => `${t.number} ${t.name}`).join('<br>');
		return `<b>record #${i + 1}: ${value(s)} ${unit}</b> · ${shortDate(s.date)}<br>${names}<br><span style="opacity:.7">${s.eventName}${'match' in s ? ` · ${s.match}` : ''}</span>`;
	};
</script>

<section class="card p-5 sm:p-6" aria-labelledby="records-h">
	<h2 id="records-h" class="text-lg font-semibold tracking-tight">record timelines</h2>
	<p class="text-sm text-muted">
		every time the season high was beaten, oldest first. no-penalty points.
		{#if kind === 'opr'}OPR counts from events where the team played at least {records.minQuals} quals.{/if}
	</p>
	<div class="mt-4 flex flex-col gap-2 sm:flex-row">
		<Segmented
			bind:value={kind}
			options={[
				{ value: 'matches', label: 'alliance scores' },
				{ value: 'opr', label: 'team OPR' }
			]}
			class="sm:w-72"
		/>
		<Segmented bind:value={metric} options={metrics} class="sm:flex-1" />
	</div>

	{#if steps.length}
		<div class="mt-4 hidden sm:block">
			<Chart option={(t) => recordSteps(t, steps, tip)} height={240} label="{metricLabel} {kind === 'matches' ? 'alliance score' : 'OPR'} records, numbered 1 to {steps.length} with dates" />
		</div>
		{@const hidden = showAll ? 0 : Math.max(0, steps.length - COLLAPSED)}
		{#if hidden}
			<button type="button" class="mt-4 text-sm font-medium text-accent hover:underline" onclick={() => (showAll = true)}>
				show {hidden} earlier record{hidden === 1 ? '' : 's'}
			</button>
		{/if}
		<ol class="mt-4 space-y-0" start={hidden + 1}>
			{#each steps.slice(hidden) as s, k (k)}
				{@const i = k + hidden}
				<li class="flex gap-3">
					<div class="flex w-7 flex-col items-center" aria-hidden="true">
						<span
							class="mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums {i === steps.length - 1
								? 'bg-accent text-bg'
								: 'bg-surface-2 text-muted'}">#{i + 1}</span
						>
						{#if i < steps.length - 1}<span class="w-px flex-1 bg-line"></span>{/if}
					</div>
					<div class="min-w-0 flex-1 pb-3">
						<p class="text-sm">
							{#each teamsOf(s) as t, j (t.number)}{#if j > 0}<span class="mx-1 text-muted">+</span>{/if}<a class="font-semibold hover:text-accent" href="/teams/{t.number}" title={t.name}>{t.number}</a>{/each}
							<span class="text-muted">{kind === 'matches' ? 'earn' : 'with'}</span>
							<span class="font-semibold tabular-nums">{value(s)} {unit}</span>
							{#if i === steps.length - 1}<span class="ml-1 inline-block rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-accent">current record</span>{/if}
						</p>
						<p class="truncate text-xs text-muted">
							{shortDate(s.date)} ·
							<a class="hover:text-accent hover:underline" href="/events/{season}/{s.event}">{s.eventName}</a>{#if 'match' in s}&nbsp;· {s.match}{/if}
							{#if s.ties.length}· tied {s.ties.length}×{/if}
						</p>
					</div>
				</li>
			{/each}
		</ol>
		<p class="sr-only">current record: {who(steps.at(-1)!)} with {value(steps.at(-1)!)} {unit}.</p>
	{:else}
		<p class="mt-4 text-sm text-muted">no records yet.</p>
	{/if}
</section>
