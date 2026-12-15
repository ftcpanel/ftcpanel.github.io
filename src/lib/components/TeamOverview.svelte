<script lang="ts" module>
	import { query } from '#lib/api/client.ts';
	import { MyTeamQuery } from '#lib/api/queries.ts';

	/** One team's current-season overview; shared so pages reading the same team hit one cache entry. */
	export const teamQueryOptions = (number: number) => ({
		queryKey: ['team', number, activeSeason.current],
		queryFn: ({ signal }: { signal: AbortSignal }) => query(MyTeamQuery, { number, season: activeSeason.current }, signal)
	});
</script>

<script lang="ts">
	import { activeSeason } from '#lib/stores/season.svelte.ts';
	import type { Snippet } from 'svelte';
	import { createQueries, createQuery } from '@tanstack/svelte-query';
	import { EventMatchesQuery } from '#lib/api/queries.ts';
	import AdvancedTiles from '#lib/components/AdvancedTiles.svelte';
	import AdvancementPath from '#lib/components/AdvancementPath.svelte';
	import EventCard from '#lib/components/EventCard.svelte';
	import HeroChart from '#lib/components/HeroChart.svelte';
	import RankChart from '#lib/components/RankChart.svelte';
	import ScopeRanks from '#lib/components/ScopeRanks.svelte';
	import TeamEventLive from '#lib/components/TeamEventLive.svelte';
	import TeamRpCard from '#lib/components/TeamRpCard.svelte';
	import { computePowerRatings } from '#lib/model/powerRatings.ts';
	import { num, place, record } from '#lib/format.ts';
	import { ADV_BY_KEY, ADV_METRICS, type AdvKey, type AdvValues } from '#lib/model/advanced.ts';
	import { homeRegion } from '#lib/regions.ts';
	import { acquireLiveEvent, type LiveEvent } from '#lib/live/liveEvent.svelte.ts';
	import { statHistory } from '#lib/model/statHistory.ts';
	import { rankHistory } from '#lib/model/rankHistory.ts';
	import { normalizeMatch, normalizeStats, seasonInfo } from '#lib/seasons/index.ts';

	let {
		number,
		name = null,
		children
	}: {
		number: number;
		/** Shown until the team loads (e.g. the saved name). */
		name?: string | null;
		/** Extra content after the team's events. */
		children?: Snippet;
	} = $props();

	const team = createQuery(() => teamQueryOptions(number));

	const t = $derived(team.data?.teamByNumber);
	const events = $derived(
		(t?.events ?? [])
			.map((e) => ({ event: e.event, stats: normalizeStats(e.stats) }))
			.sort((a, b) => a.event.start.localeCompare(b.event.start))
	);
	const played = $derived(events.filter((e) => e.stats && e.stats.played > 0));
	const liveEvent = $derived(events.find((e) => e.event.ongoing));
	/** Earlier events this season with results, to compare the live event against. */
	const previous = $derived(
		liveEvent
			? played
					.filter((e) => e.event.code !== liveEvent.event.code && e.event.start < liveEvent.event.start)
					.map((e) => ({ name: e.event.name, start: e.event.start, stats: e.stats!, adv: advByEvent.get(e.event.code) ?? null }))
			: []
	);
	const qs = $derived(t?.quickStats);
	// Quick stats come as auto / dc / eg in the season's component order.
	const tiles = $derived(
		qs
			? [
					{ key: 'total', label: 'total OPR', stat: qs.tot },
					...(['auto', 'dc', 'eg'] as const).flatMap((q, i) => {
						const c = season.components[i];
						return c ? [{ key: c.key, label: c.label, stat: qs[q] }] : [];
					})
				]
			: []
	);
	/** The stat the header chart shows: 'total', a component key, or an advanced stat key. Tiles pick it. */
	let chartKey = $state('total');
	const chartStat = $derived.by(() => {
		const adv = ADV_BY_KEY[chartKey as AdvKey];
		if (adv) return { label: adv.label, digits: adv.digits };
		const c = season.components.find((x) => x.key === chartKey);
		return { label: c ? `${c.label} OPR` : 'OPR', digits: 1 };
	});
	const topPct = $derived(qs ? (qs.tot.rank / qs.count) * 100 : null);
	const season = $derived(seasonInfo(activeSeason.current));

	const shortDate = (d: string) =>
		new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

	// Rank progression: the event being played now, else the latest one with results.
	const focus = $derived(liveEvent ?? played.at(-1) ?? null);
	const focusCode = $derived(focus?.event.code ?? null);
	let focusFeed = $state<LiveEvent | null>(null);
	$effect(() => {
		if (!focusCode) return;
		const { feed, release } = acquireLiveEvent(activeSeason.current, focusCode);
		focusFeed = feed;
		return () => {
			focusFeed = null;
			release();
		};
	});
	const eventRanks = $derived(focusFeed ? rankHistory(number, focusFeed.matches, focusFeed.rankings, season) : []);

	// OPR after each qualification match, across the season's events. The focus event comes from its
	// live feed (already open for the rank chart); other events' matches are fetched once each, and
	// finished events never change, so they are not refetched.
	const pastEvents = $derived(played.filter((e) => e.event.code !== focusCode));
	const pastMatches = createQueries(() => ({
		queries: pastEvents.map((e) => ({
			queryKey: ['eventMatches', activeSeason.current, e.event.code],
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				query(EventMatchesQuery, { season: activeSeason.current, code: e.event.code }, signal),
			staleTime: e.event.finished ? Infinity : 60_000
		}))
	}));
	const statPoints = $derived.by(() => {
		if (pastMatches.some((r) => r.isPending) || (focusCode && !focusFeed?.info)) return null;
		const sources = [
			...pastEvents.map((e, i) => ({
				code: e.event.code,
				start: e.event.start,
				matches: (pastMatches[i]?.data?.eventByCode?.matches ?? []).map(normalizeMatch)
			})),
			...(focus && focusFeed ? [{ code: focus.event.code, start: focus.event.start, matches: focusFeed.matches }] : [])
		].sort((a, b) => a.start.localeCompare(b.start));
		const startOf = new Map(sources.map((s) => [s.code, s.start]));
		return statHistory(number, sources, season).map((p) => ({ ...p, start: startOf.get(p.event)! }));
	});
	/**
	 * Advanced stats at each event whose matches have loaded: RS from FTC Scout, the rest fitted on
	 * quals in the browser, exactly as the event page does.
	 */
	const advByEvent = $derived.by(() => {
		const out = new Map<string, AdvValues>();
		const rs = new Map(played.map((e) => [e.event.code, e.stats!.rs]));
		const add = (code: string, matches: ReturnType<typeof normalizeMatch>[]) => {
			const r = computePowerRatings(matches, [], 'quals', undefined, season).get(number);
			if (r && r.matches > 0) out.set(code, { rs: rs.get(code) ?? NaN, rpOpr: r.rpOpr, dpr: r.dpr, adjDpr: r.adjDpr, ccwm: r.ccwm });
		};
		pastEvents.forEach((e, i) => {
			const m = pastMatches[i]?.data?.eventByCode?.matches;
			if (m) add(e.event.code, m.map(normalizeMatch));
		});
		if (focusCode && focusFeed?.info) add(focusCode, focusFeed.matches);
		return out;
	});
	/** RP OPR per event, for the ranking points card. */
	const rpOprByEvent = $derived(
		new Map([...advByEvent].filter(([, v]) => Number.isFinite(v.rpOpr)).map(([code, v]) => [code, v.rpOpr]))
	);
	const home = $derived(homeRegion(events.map((e) => e.event)));
	const advLocal = $derived(
		played.flatMap((e) => {
			const adv = advByEvent.get(e.event.code);
			return adv ? [{ code: e.event.code, name: e.event.name, adv }] : [];
		})
	);
	/** Falls back to one point per event while matches load (or if they fail). */
	const oprChart = $derived.by(() => {
		const { label } = chartStat;
		if (statPoints && statPoints.length >= 2) {
			const pinned = statPoints.flatMap((p, i) => (p.first ? [i] : []));
			return {
				title: `${label} by match`,
				values: statPoints.map((p) => p.values[chartKey] ?? NaN),
				labels: statPoints.map((p) => (p.first ? shortDate(p.start) : p.label)),
				pinned: pinned.length > 1 ? pinned : undefined,
				label: `${label} after each qualification match this season`
			};
		}
		if (played.length >= 2) {
			const at = (e: (typeof played)[number]) => {
				if (chartKey === 'total') return e.stats!.oprNp;
				if (chartKey === 'rs') return e.stats!.rs;
				if (ADV_BY_KEY[chartKey as AdvKey]) return advByEvent.get(e.event.code)?.[chartKey as AdvKey] ?? NaN;
				return e.stats!.opr[chartKey] ?? NaN;
			};
			return {
				title: `${label} by event`,
				values: played.map(at),
				labels: played.map((e) => shortDate(e.event.start)),
				pinned: undefined,
				label: `${label} at each event this season`
			};
		}
		return null;
	});
	/** The chart can't draw gaps, so a missing value (e.g. RS before a counted match) repeats the last one. */
	const chartValues = $derived.by(() => {
		let prev = NaN;
		const vals = (oprChart?.values ?? []).map((v) => (prev = Number.isFinite(v) ? v : prev));
		const first = vals.find((v) => Number.isFinite(v)) ?? 0;
		return vals.map((v) => (Number.isFinite(v) ? v : first));
	});
	const seasonRanks = $derived(
		played.map((e) => ({ name: e.event.name, label: shortDate(e.event.start), rank: e.stats!.rank, of: null }))
	);
</script>

{#if team.isSuccess && !t}
	<p class="card mt-8 p-6 text-sm">
		team <strong>{number}</strong> wasn't found on FTC Scout.
		<a href="/events" class="text-accent underline">browse events</a>
	</p>
{:else}
	<!-- Headline number + chart on the page -->
	<section class="hero relative mt-8 text-ink" aria-label="team {number}">
		<p class="text-ink/80">
			{t?.name ?? name ?? ''}{#if t}&nbsp;· {place(t.location)}{/if}
		</p>
		<div class="mt-1 flex flex-wrap items-end gap-x-4 gap-y-2">
			<p class="font-display text-7xl leading-none sm:text-8xl">{number}</p>
			{#if topPct !== null}
				<span class="chip mb-2 rounded-full px-3 py-1 text-sm font-medium">
					top {topPct < 10 ? topPct.toFixed(1) : Math.round(topPct)}% worldwide
				</span>
			{/if}
		</div>
		{#if oprChart}
			<div class="mt-6">
				<p class="mb-1 text-sm text-ink/80">
					{oprChart.title}{#if chartKey !== 'total'}&nbsp;·
						<button type="button" class="underline decoration-current/40 underline-offset-2 hover:decoration-current" onclick={() => (chartKey = 'total')}>back to OPR</button>{/if}
				</p>
				<HeroChart
					values={chartValues}
					labels={oprChart.labels}
					pinned={oprChart.pinned}
					note="{num(oprChart.values.at(-1), chartStat.digits)} {chartStat.label}"
					label={oprChart.label}
				/>
			</div>
		{/if}
	</section>

	<div class="mt-8 space-y-4">
		{#if team.isError}
			<p class="card p-5 text-sm text-red-al">couldn't load team: {team.error.message}</p>
		{/if}

		<!-- Season OPR boxes -->
		<section class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4" aria-label="season OPR">
			{#if team.isPending}
				{#each { length: 4 } as _, i (i)}
					<div class="card h-32 animate-pulse"></div>
				{/each}
			{:else}
				{#each tiles as tile (tile.key)}
					<button
						type="button"
						aria-pressed={chartKey === tile.key}
						onclick={() => (chartKey = tile.key)}
						class="card flex flex-col justify-start p-5 text-left transition hover:-translate-y-0.5 {chartKey === tile.key ? 'ring-2 ring-accent' : ''}"
					>
						<p class="eyebrow text-muted">{tile.label}</p>
						<p class="mt-2 font-display text-4xl">{num(tile.stat.value)}</p>
						<p class="mt-1 text-sm text-muted">#{tile.stat.rank.toLocaleString()} of {qs!.count.toLocaleString()}</p>
					</button>
				{:else}
					<p class="card col-span-full p-5 text-sm text-muted">
						{#if activeSeason.isPast}no matches played that season{activeSeason.current <= 2021 ? ' (remote events have no head-to-head matches)' : ''}.{:else}no matches played this season yet.{/if}
					</p>
				{/each}
			{/if}
		</section>

		{#if !team.isPending && played.length}
			<section aria-labelledby="adv-h">
				<h2 id="adv-h" class="sr-only">advanced stats</h2>
				<AdvancedTiles team={number} season={activeSeason.current} region={home} local={advLocal} selected={chartKey} onselect={(k) => (chartKey = k)} />
				<p class="mt-2 px-1 text-xs text-ink/70">
					best event this season for each stat (lowest for DPR and adj DPR), ranked against every team's best. tap any tile to chart it above; hover for what it means.
				</p>
			</section>
		{/if}

		{#if liveEvent}
			<TeamEventLive team={number} event={liveEvent.event} feed={focusFeed} {previous} />
		{/if}

		{#if !team.isPending && t}
			<ScopeRanks
				team={t.number}
				season={activeSeason.current}
				country={t.location.country}
				events={events.map((e) => e.event)}
				global={qs ? { rank: qs.tot.rank, count: qs.count } : null}
			/>
		{/if}

		{#if !team.isPending && (played.length > 0 || liveEvent)}
			<RankChart event={eventRanks} eventName={focus?.event.name ?? null} eventHref={focusCode ? `/events/${activeSeason.current}/${focusCode}` : null} season={seasonRanks} />
		{/if}

		<!-- Only games with bonus RPs (2025 on); earlier seasons ranked on win/tie RP or plain score. -->
		{#if !team.isPending && played.length && season.rps.length}
			<TeamRpCard
				events={played.map((e) => ({ code: e.event.code, name: e.event.name, stats: e.stats! }))}
				rpOpr={rpOprByEvent}
				{season}
			/>
		{/if}

		{#if !team.isPending && t}
			<!-- Advancement is about this season's path, so it stays out of past-season views. -->
			{#if !activeSeason.isPast}<AdvancementPath team={t.number} events={events.map((e) => e.event)} />{/if}
		{/if}

		<section class="pt-4">
			<h2 class="mb-3 text-lg font-semibold tracking-tight text-ink">this season's events</h2>
			<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
				{#each events as e (e.event.code)}
					<EventCard event={e.event}>
						{#if e.stats}
							{@const adv = advByEvent.get(e.event.code)}
							<p class="mt-1 text-sm">
								rank <span class="font-semibold">{e.stats.rank}</span> · {record(e.stats)} · OPR {num(e.stats.oprNp)}
							</p>
							{#if e.stats.played > 0}
								<p class="mt-0.5 text-xs text-muted">
									{#each ADV_METRICS as m, i (m.key)}{i ? ' · ' : ''}<span class="whitespace-nowrap" title={m.title}>{m.label}&nbsp;<span class="text-ink">{num(m.key === 'rs' ? e.stats.rs : adv?.[m.key], m.digits)}</span></span>{/each}
								</p>
							{/if}
						{/if}
					</EventCard>
				{:else}
					{#if !team.isPending}
						<p class="text-sm text-ink/80">not registered for any events yet.</p>
					{/if}
				{/each}
			</div>
		</section>

		{@render children?.()}
	</div>
{/if}
