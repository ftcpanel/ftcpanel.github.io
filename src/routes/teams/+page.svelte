<script lang="ts">
	import { seasonLabel } from '#lib/model/advancement.ts';
	import { activeSeason } from '#lib/stores/season.svelte.ts';
	import { tick } from 'svelte';
	import { createInfiniteQuery, createQuery } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { query } from '#lib/api/client.ts';
	import { fetchLeagues, leagueBoardOptions, leagueRank } from '#lib/api/league.ts';
	import { ratingsQueryOptions } from '#lib/api/ratings.ts';
	import type { LeaderboardQuery as LeaderboardData, RegionOption } from '#lib/api/gql/graphql.ts';
	import { EventLiveQuery, LeaderboardQuery } from '#lib/api/queries.ts';
	import Icon from '#lib/components/Icon.svelte';
	import LeaderboardEventPicker from '#lib/components/LeaderboardEventPicker.svelte';
	import LeaderboardTable, { type LeaderRow } from '#lib/components/LeaderboardTable.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { teamQueryOptions } from '#lib/components/TeamOverview.svelte';
	import TeamLookup from '#lib/components/TeamLookup.svelte';
	import TeamStatCard, { type LeaderScope } from '#lib/components/TeamStatCard.svelte';
	import { dateRange, place } from '#lib/format.ts';
	import { homeRegion, nationOf, nations, regionName, subregions, type RegionChoice } from '#lib/regions.ts';
	import { normalizeStats, seasonInfo } from '#lib/seasons/index.ts';
	import { myTeam } from '#lib/stores/myTeam.svelte.ts';

	const season = $derived(seasonInfo(activeSeason.current));
	const NATIONS = nations();
	// FIRST regions: US/Canadian subregions, and countries that are a single region (e.g. Kazakhstan).
	const REGIONS = [...subregions(), ...NATIONS.filter((n) => n.code !== 'UnitedStates')].sort((a, b) => a.name.localeCompare(b.name));

	type Scope = 'global' | 'nation' | 'region' | 'league' | 'event';
	const scopes: { value: Scope; label: string }[] = [
		{ value: 'global', label: 'global' },
		{ value: 'nation', label: 'nation' },
		{ value: 'region', label: 'region' },
		{ value: 'league', label: 'league' },
		{ value: 'event', label: 'event' }
	];

	// Initial state from the URL: ?scope=nation&region=KZ, ?scope=league&region=USWA&league=CU,
	// ?scope=event&event=KZASQ1. ?team=N opens that team's card (links from a team's "where you stand").
	const params = page.url.searchParams;
	const choice = (list: RegionChoice[], code: string | null) => list.find((c) => c.code === code)?.code ?? null;
	const initialScope = (scopes.find((s) => s.value === params.get('scope'))?.value ?? 'global') as Scope;
	let scope = $state<Scope>(initialScope);
	let nationPick = $state(initialScope === 'nation' ? choice(NATIONS, params.get('region')) : null);
	let regionPick = $state(initialScope === 'region' || initialScope === 'league' ? choice(REGIONS, params.get('region')) : null);
	let leaguePick = $state(initialScope === 'league' ? params.get('league')?.trim() || null : null);
	let eventPick = $state(initialScope === 'event' ? params.get('event')?.trim().toUpperCase() || null : null);

	// Defaults come from my team: its nation, home region and latest event with results.
	const mine = createQuery(() => ({ ...teamQueryOptions(myTeam.current?.number ?? 0), enabled: myTeam.current !== null }));
	const mineEvents = $derived(mine.data?.teamByNumber?.events ?? []);
	const mineHome = $derived(homeRegion(mineEvents.map((e) => e.event)));
	/** Wait for my team before the first fetch, so the default list isn't loaded twice. */
	const resolving = $derived(myTeam.current !== null && mine.isPending);

	const nation = $derived<RegionOption>(nationPick ?? choice(NATIONS, nationOf(mineHome)) ?? 'UnitedStates');
	const region = $derived<RegionOption>(regionPick ?? choice(REGIONS, mineHome) ?? REGIONS[0].code);
	const latestEvent = $derived(
		mineEvents
			.filter((e) => (normalizeStats(e.stats)?.played ?? 0) > 0)
			.sort((a, b) => b.event.start.localeCompare(a.event.start))[0]?.event.code ?? null
	);
	const eventCode = $derived(eventPick ?? latestEvent);

	// League lists: the region's leagues, defaulting to my team's league when it's in that region.
	const leagues = createQuery(() => ({
		queryKey: ['leagues', activeSeason.current, region],
		queryFn: ({ signal }) => fetchLeagues(activeSeason.current, region, signal),
		enabled: scope === 'league' && !resolving,
		staleTime: 10 * 60_000
	}));
	const mineLeague = $derived(mineEvents.find((e) => e.event.leagueCode && e.event.regionCode === region)?.event.leagueCode ?? null);
	const leagueCode = $derived(
		leaguePick && (!leagues.data || leagues.data.some((l) => l.code === leaguePick))
			? leaguePick
			: (leagues.data?.find((l) => l.code === mineLeague)?.code ?? leagues.data?.[0]?.code ?? null)
	);
	const leagueBoard = createQuery(() => leagueBoardOptions(activeSeason.current, region, scope === 'league' ? leagueCode : null));
	const leagueRows = $derived(
		(leagueBoard.data?.rows ?? []).map(
			(r): LeaderRow => ({
				rank: leagueRank(leagueBoard.data!.rows, r.team)!.rank,
				team: r.team,
				name: r.name,
				location: r.location,
				stats: r.stats,
				event: r.event,
				eventRank: null,
				peak: { latest: r.bestIsLatest, latestName: r.latest.name }
			})
		)
	);

	// Mirror the scope and picks into the URL (shareable); `reset: false` keeps scroll and focus.
	$effect(() => {
		if (resolving) return;
		const url = new URL(page.url.href);
		const p = url.searchParams;
		// ?team is read once on load (it opens the lookup card), then dropped.
		for (const key of ['scope', 'region', 'league', 'event', 'team']) p.delete(key);
		if (scope !== 'global') p.set('scope', scope);
		if (scope === 'nation') p.set('region', nation);
		if (scope === 'region' || scope === 'league') p.set('region', region);
		if (scope === 'league' && leagueCode) p.set('league', leagueCode);
		if (scope === 'event' && eventCode) p.set('event', eventCode);
		if (url.search !== page.url.search) goto(url, { replace: true, reset: false });
	});

	// Season lists: team-event records by OPR, deduped to each team's best event (filterSkipRank > 0).
	// FTC Scout returns at most 50 records per request, so one page is up to PAGE records.
	const PAGE = 100;
	type LeaderRecord = LeaderboardData['tepRecords']['data'][number];
	async function fetchBoard(regionArg: RegionOption | undefined, skip: number, signal: AbortSignal) {
		const records: LeaderRecord[] = [];
		let at = skip;
		let count = 0;
		do {
			const res = (
				await query(LeaderboardQuery, { season: activeSeason.current, region: regionArg, skip: at, take: PAGE - records.length }, signal)
			).tepRecords;
			count = res.count;
			if (res.data.length === 0) break;
			records.push(...res.data);
			at += res.data.length;
		} while (records.length < PAGE && at < count);
		return { records, next: at < count ? at : null };
	}

	const boardRegion = $derived(scope === 'nation' ? nation : scope === 'region' ? region : undefined);
	const board = createInfiniteQuery(() => ({
		queryKey: ['leaderboard', activeSeason.current, boardRegion ?? 'All'],
		queryFn: ({ pageParam, signal }) => fetchBoard(boardRegion, pageParam, signal),
		initialPageParam: 0,
		getNextPageParam: (last) => last.next ?? undefined,
		enabled: (scope === 'global' || scope === 'nation' || scope === 'region') && !resolving,
		staleTime: 10 * 60_000
	}));
	const boardRows = $derived.by(() => {
		const seen = new Set<number>();
		const out: LeaderRow[] = [];
		for (const pg of board.data?.pages ?? []) {
			for (const r of pg.records) {
				const d = r.data;
				if (r.filterSkipRank <= 0 || seen.has(d.teamNumber)) continue;
				seen.add(d.teamNumber);
				out.push({
					rank: r.filterSkipRank,
					team: d.teamNumber,
					name: d.team.name,
					location: place(d.team.location),
					stats: normalizeStats(d.stats),
					event: { season: activeSeason.current, code: d.eventCode, name: d.event.name },
					eventRank: null
				});
			}
		}
		return out;
	});

	// Event list: every team at the event by OPR (EventLive carries team names; EventTeamStats doesn't).
	const event = createQuery(() => ({
		queryKey: ['eventTeams', activeSeason.current, eventCode],
		queryFn: ({ signal }) => query(EventLiveQuery, { season: activeSeason.current, code: eventCode! }, signal),
		enabled: scope === 'event' && eventCode !== null
	}));
	const ev = $derived(event.data?.eventByCode ?? null);
	const eventRows = $derived.by(() => {
		const rows = (ev?.teams ?? []).map((t) => ({ t, stats: normalizeStats(t.stats) }));
		const ranked = rows.filter((r) => (r.stats?.played ?? 0) > 0).sort((a, b) => b.stats!.oprNp - a.stats!.oprNp);
		const rest = rows.filter((r) => !((r.stats?.played ?? 0) > 0)).sort((a, b) => a.t.teamNumber - b.t.teamNumber);
		return [...ranked, ...rest].map(
			({ t, stats }, i): LeaderRow => ({
				rank: i < ranked.length ? i + 1 : null,
				team: t.teamNumber,
				name: t.team.name,
				location: place(t.team.location),
				stats,
				event: null,
				eventRank: stats && stats.played > 0 ? stats.rank : null
			})
		);
	});
	const eventRanked = $derived(eventRows.filter((r) => r.rank !== null).length);

	// Advanced stats at each row's event (season lists: the best-OPR event; event list: that event).
	const ratings = createQuery(() => ratingsQueryOptions(activeSeason.current));
	const rows = $derived.by(() => {
		const base = scope === 'event' ? eventRows : scope === 'league' ? leagueRows : boardRows;
		const idx = ratings.data;
		if (!idx) return base;
		return base.map((r) => {
			const code = r.event?.code ?? (scope === 'event' ? eventCode : null);
			return code ? { ...r, adv: idx.get(r.team, code) } : r;
		});
	});
	const scopeName = $derived(
		scope === 'global'
			? 'world'
			: scope === 'nation'
				? regionName(nation)
				: scope === 'region'
					? regionName(region)
					: scope === 'league'
						? `${leagueBoard.data?.league.name ?? leagues.data?.find((l) => l.code === leagueCode)?.name ?? 'league'} · ${regionName(region)}`
						: (ev?.name ?? eventCode ?? 'event')
	);
	const list = $derived(
		scope === 'event'
			? { pending: event.isPending, error: event.error }
			: scope === 'league'
				? { pending: leagues.isPending || (leagueCode !== null && leagueBoard.isPending), error: leagues.error ?? leagueBoard.error }
				: { pending: board.isPending, error: board.error }
	);

	// Team lookup card.
	const linkedTeam = Number(params.get('team'));
	let lookup = $state<number | null>(Number.isInteger(linkedTeam) && linkedTeam > 0 ? linkedTeam : null);
	let cardEl = $state<HTMLDivElement>();
	const lookupScope = $derived.by((): LeaderScope => {
		if (scope === 'global') return { kind: 'global' };
		if (scope === 'nation') return { kind: 'nation', code: nation };
		if (scope === 'region') return { kind: 'region', code: region };
		if (scope === 'league') {
			const row = leagueRows.find((r) => r.team === lookup);
			return {
				kind: 'league',
				name: leagueBoard.data?.league.name ?? 'this league',
				entry: row ? { rank: row.rank, count: leagueRows.length, eventRank: null } : null
			};
		}
		const row = eventRows.find((r) => r.team === lookup);
		return {
			kind: 'event',
			name: ev?.name ?? eventCode ?? 'this event',
			href: eventCode ? `/events/${activeSeason.current}/${eventCode}` : undefined,
			entry: row ? { rank: row.rank, count: eventRanked, eventRank: row.eventRank } : null
		};
	});

	async function show(team: number) {
		lookup = team;
		await tick();
		cardEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	}

	function scrollToRow(team: number) {
		const el = [...document.querySelectorAll<HTMLElement>(`[data-team="${team}"]`)].find((e) => e.offsetParent !== null);
		el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
	}

	const selectClass =
		'h-12 w-full appearance-none truncate rounded-full bg-surface pr-11 pl-5 text-base text-ink shadow-[var(--card-shadow)] outline-none focus:ring-2 focus:ring-accent';
</script>

<svelte:head><title>teams · FTCPanel</title></svelte:head>

{#snippet regionSelect(label: string, list: RegionChoice[], value: RegionOption, set: (code: RegionOption) => void)}
	<label class="relative block w-full lg:w-72">
		<span class="sr-only">{label}</span>
		<select class={selectClass} {value} onchange={(e) => set(e.currentTarget.value as RegionOption)}>
			{#each list as c (c.code)}
				<option value={c.code}>{c.name}</option>
			{/each}
		</select>
		<Icon name="chevron" class="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted" />
	</label>
{/snippet}

<div class="w-full px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<header class="relative z-30 mb-6 flex flex-col gap-5 text-ink xl:flex-row xl:items-end xl:justify-between">
		<div>
			<p class="text-ink/75">{season.name} · {seasonLabel(activeSeason.current)}</p>
			<h1 class="mt-1 font-display text-5xl">teams</h1>
			<p class="mt-2 max-w-lg text-ink/75">season OPR leaderboards, from the world down to one event.</p>
		</div>
		<div class="flex flex-col gap-2.5 sm:flex-row sm:items-center">
			<TeamLookup class="sm:w-80" onpick={show} />
			<div class="flex gap-2.5">
				{#if myTeam.current}
					<button
						type="button"
						class="chip flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap sm:flex-none"
						onclick={() => show(myTeam.current!.number)}
					>
						<Icon name="pin" class="size-4" /> find me
					</button>
				{/if}
				<a
					href="/compare"
					class="chip flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium whitespace-nowrap sm:flex-none"
				>
					<Icon name="swap" class="size-4" /> compare teams
				</a>
			</div>
		</div>
	</header>

	{#if lookup !== null}
		<div bind:this={cardEl} class="mb-6 scroll-mt-4">
			{#key lookup}
				<TeamStatCard
					number={lookup}
					scope={lookupScope}
					onshow={rows.some((r) => r.team === lookup) ? () => scrollToRow(lookup!) : null}
					onclose={() => (lookup = null)}
				/>
			{/key}
		</div>
	{/if}

	<div class="relative z-20 mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
		<Segmented bind:value={scope} options={scopes} class="w-full lg:w-[28rem]" />
		{#if scope === 'nation'}
			{@render regionSelect('nation', NATIONS, nation, (c) => (nationPick = c))}
		{:else if scope === 'region'}
			{@render regionSelect('region', REGIONS, region, (c) => (regionPick = c))}
		{:else if scope === 'league'}
			{@render regionSelect('region', REGIONS, region, (c) => {
				regionPick = c;
				leaguePick = null;
			})}
			{#if leagues.data?.length}
				<label class="relative block w-full lg:w-72">
					<span class="sr-only">league</span>
					<select class={selectClass} value={leagueCode} onchange={(e) => (leaguePick = e.currentTarget.value)}>
						{#each leagues.data as l (l.code)}
							<option value={l.code}>{l.name}</option>
						{/each}
					</select>
					<Icon name="chevron" class="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted" />
				</label>
			{/if}
		{:else if scope === 'event'}
			<LeaderboardEventPicker class="w-full lg:w-96" onpick={(code) => (eventPick = code)} />
		{/if}
	</div>

	{#snippet head()}
		<div class="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
			<div class="min-w-0">
				{#if scope === 'event' && ev}
					<h2 class="text-lg font-semibold tracking-tight break-words">
						<a href="/events/{activeSeason.current}/{ev.code}" class="hover:text-accent hover:underline">{scopeName}</a>
					</h2>
				{:else}
					<h2 class="text-lg font-semibold tracking-tight break-words">{scopeName}</h2>
				{/if}
				{#if scope === 'event' && ev}
					<p class="text-sm break-words text-muted">{ev.code} · {dateRange(ev.start, ev.end)} · {place(ev.location)}</p>
				{:else if scope === 'league'}
					<p class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
						<span><span class="mr-1 inline-block size-1.5 rounded-full bg-live align-middle"></span>Best at their latest event</span>
						<span><span class="mr-1 inline-block size-1.5 rounded-full bg-red-al align-middle"></span>Best came earlier</span>
					</p>
				{/if}
			</div>
			<div class="flex shrink-0 items-center justify-between gap-3">
				<p class="text-xs text-muted">
					{scope === 'event'
						? 'ranked by OPR at this event (non-penalty)'
						: scope === 'league'
							? "ranked by best OPR at the league's meets and tournament (non-penalty). other stats are from that same event"
							: 'ranked by best event OPR (non-penalty). other stats are from that same event'}
				</p>
				{#if scope === 'event' && ev}
					<a
						href="/events/{ev.season}/{ev.code}"
						class="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-sm font-medium whitespace-nowrap text-accent transition hover:bg-line"
					>
						event page <Icon name="arrow" class="size-3.5" />
					</a>
				{/if}
			</div>
		</div>
	{/snippet}

	{#if scope === 'event' && eventCode === null && !resolving}
		<p class="card p-8 text-center text-sm text-muted">search for an event to see its teams by OPR.</p>
	{:else if list.error}
		<p class="card p-5 text-sm text-red-al">
			couldn't load teams: {list.error.message}
		</p>
	{:else if scope === 'league' && leagues.isSuccess && leagueCode === null}
		<p class="card p-8 text-center text-sm text-muted">no leagues in {regionName(region)} this season.</p>
	{:else if scope === 'event' && event.isSuccess && !ev}
		<p class="card p-8 text-center text-sm text-muted">event {eventCode} wasn't found this season.</p>
	{:else if resolving || list.pending}
		<div class="card space-y-2 p-4" aria-busy="true" aria-label="loading teams">
			{#each { length: 8 } as _, i (i)}
				<div class="h-12 animate-pulse rounded-2xl bg-surface-2"></div>
			{/each}
		</div>
	{:else}
		<LeaderboardTable {rows} {season} {head} highlight={myTeam.current?.number ?? null} mode={scope === 'event' ? 'event' : 'season'} />

		{#if scope === 'league'}
			<p class="mt-4 text-center text-sm text-ink/75">{leagueRows.length} teams with results</p>
		{:else if scope !== 'event'}
			<div class="mt-4 flex flex-col items-center gap-2 text-ink">
				<p class="text-sm text-ink/75">{boardRows.length.toLocaleString()} teams loaded</p>
				{#if board.hasNextPage}
					<button
						type="button"
						class="chip flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium disabled:opacity-60"
						disabled={board.isFetchingNextPage}
						onclick={() => board.fetchNextPage()}
					>
						{board.isFetchingNextPage ? 'loading…' : 'load more'}
					</button>
				{/if}
			</div>
		{:else if eventRows.length > 0}
			<p class="mt-4 text-center text-sm text-ink/75">
				{eventRows.length} teams · {eventRanked} with results
			</p>
		{/if}
	{/if}
</div>
