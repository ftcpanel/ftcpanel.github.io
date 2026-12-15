<script lang="ts">
	// A team's season-best advanced stats (RS, RP OPR, DPR, adj DPR, CWM) with world and regional
	// ranks, next to the OPR tiles on the team page and the Teams lookup card. Values and ranks come
	// from the stats backend; without it, `local` (fitted from the team's own event matches) still
	// gives the values, just without ranks.
	import { createQuery } from '@tanstack/svelte-query';
	import { ratingsQueryOptions, topPercent } from '#lib/api/ratings.ts';
	import { num } from '#lib/format.ts';
	import { ADV_METRICS, beats, type AdvKey, type AdvValues } from '#lib/model/advanced.ts';
	import type { RegionOption } from '#lib/api/gql/graphql.ts';
	import { regionName } from '#lib/regions.ts';

	let {
		team,
		season,
		region = null,
		local = [],
		compact = false,
		selected = null,
		onselect
	}: {
		team: number;
		season: number;
		/** The team's home region (FIRST region code), for the second rank line. */
		region?: string | null;
		/** Per-event values the page already has, used when the backend has nothing. */
		local?: { code: string; name: string; adv: AdvValues }[];
		/** Smaller tiles for cards (one rank line, no event name). */
		compact?: boolean;
		/** The stat the page's chart shows; its tile is outlined. */
		selected?: string | null;
		/** Makes the tiles buttons that pick the chart's stat. */
		onselect?: (key: AdvKey) => void;
	} = $props();

	const ratings = createQuery(() => ratingsQueryOptions(season));

	const tiles = $derived(
		ADV_METRICS.map((m) => {
			const idx = ratings.data;
			const fromBackend = idx?.best(team, m.key) ?? null;
			let best = fromBackend;
			if (!best) {
				for (const e of local) {
					const v = e.adv[m.key];
					if (best ? beats(m, v, best.value) : Number.isFinite(v)) best = { value: v, event: e.code, eventName: e.name };
				}
			}
			return {
				m,
				best,
				world: fromBackend ? idx!.rank(team, m.key) : null,
				home: fromBackend && region ? idx!.rank(team, m.key, region) : null
			};
		})
	);
</script>

{#snippet body(t: (typeof tiles)[number])}
		<p class="eyebrow text-muted">{t.m.label}</p>
		{#if t.best}
			<p class="mt-1 font-display {compact ? 'text-2xl' : 'text-4xl'} tabular-nums">{num(t.best.value, t.m.digits)}</p>
			{#if !compact}<p class="truncate text-xs text-muted" title={t.best.eventName}>best · {t.best.eventName}</p>{/if}
			{#if t.world && compact}
				<p class="mt-1 text-xs text-muted">#{t.world.rank.toLocaleString()} worldwide</p>
			{:else if t.world}
				<p class="mt-1 text-xs sm:text-sm">
					<span class="font-medium text-accent">{topPercent(t.world)}</span>
					<span class="text-muted">· #{t.world.rank.toLocaleString()}/{t.world.count.toLocaleString()}</span>
				</p>
				{#if t.home}
					<p class="text-xs text-muted" title={regionName(region as RegionOption)}>
						#{t.home.rank.toLocaleString()}/{t.home.count.toLocaleString()} in
						<span class="sm:hidden">{region}</span><span class="hidden sm:inline">{regionName(region as RegionOption)}</span>
					</p>
				{/if}
			{/if}
		{:else if ratings.isPending && !local.length}
			<div class="mt-2 h-8 w-16 animate-pulse rounded-xl bg-line"></div>
		{:else}
			<p class="mt-1 font-display {compact ? 'text-2xl' : 'text-4xl'} text-muted">–</p>
		{/if}
{/snippet}

<div class="grid grid-cols-2 gap-3 {compact ? 'md:grid-cols-5' : 'sm:grid-cols-3 sm:gap-4 lg:grid-cols-5'}">
	{#each tiles as t (t.m.key)}
		{@const cls = `${compact ? 'rounded-3xl bg-surface-2 p-4' : 'card p-5'} block min-w-0 text-left ${selected === t.m.key ? 'ring-2 ring-accent' : ''}`}
		{#if onselect}
			<button type="button" aria-pressed={selected === t.m.key} onclick={() => onselect(t.m.key)} class="{cls} flex flex-col justify-start transition hover:-translate-y-0.5" title={t.m.title}>
				{@render body(t)}
			</button>
		{:else}
			<div class={cls} title={t.m.title}>{@render body(t)}</div>
		{/if}
	{/each}
</div>
