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
	import { ADV_METRICS, type AdvValues } from '#lib/model/advanced.ts';
	import { homeRegion } from '#lib/regions.ts';
	import { acquireLiveEvent, type LiveEvent } from '#lib/live/liveEvent.svelte.ts';
	import { oprHistory } from '#lib/model/oprHistory.ts';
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
	const tiles = $derived(
		qs
			? [
					{ label: 'total OPR', stat: qs.tot },
					{ label: 'auto', stat: qs.auto },
					{ label: 'teleop', stat: qs.dc },
					{ label: 'endgame', stat: qs.eg }
				]
			: []
	);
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
	const oprPoints = $derived.by(() => {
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
		return oprHistory(number, sources).map((p) => ({ ...p, start: startOf.get(p.event)! }));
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
		if (oprPoints && oprPoints.length >= 2) {
			const pinned = oprPoints.flatMap((p, i) => (p.first ? [i] : []));
			return {
				title: 'OPR by match',
				values: oprPoints.map((p) => p.opr),
				labels: oprPoints.map((p) => (p.first ? shortDate(p.start) : p.label)),
				pinned: pinned.length > 1 ? pinned : undefined,
				label: 'OPR after each qualification match this season'
			};
		}
		if (played.length >= 2) {
			return {
				title: 'OPR by event',
				values: played.map((e) => e.stats!.oprNp),
				labels: played.map((e) => shortDate(e.event.start)),
				pinned: undefined,
				label: 'OPR at each event this season'
			};
		}
		return null;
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
				<p class="mb-1 text-sm text-ink/80">{oprChart.title}</p>
				<HeroChart
					values={oprChart.values}
					labels={oprChart.labels}
					pinned={oprChart.pinned}
					note="{num(oprChart.values.at(-1))} OPR"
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
				{#each tiles as tile (tile.label)}
					<div class="card p-5">
						<p class="eyebrow text-muted">{tile.label}</p>
						<p class="mt-2 font-display text-4xl">{num(tile.stat.value)}</p>
						<p class="mt-1 text-sm text-muted">#{tile.stat.rank.toLocaleString()} of {qs!.count.toLocaleString()}</p>
					</div>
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
				<AdvancedTiles team={number} season={activeSeason.current} region={home} local={advLocal} />
				<p class="mt-2 px-1 text-xs text-ink/70">
					best event this season for each stat (lowest for DPR and adj DPR), ranked against every team's best. hover a tile for what it means.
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
