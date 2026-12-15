<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { fetchProxyStats, fetchScope, fetchStats, seasonSummary, STALE_AFTER_MS, type AdvancedSummary, type Backtest, type Meta, type RegionRow } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import AdvancedCard from '#lib/components/global/AdvancedCard.svelte';
	import BackendStats from '#lib/components/global/BackendStats.svelte';
	import BacktestCard from '#lib/components/global/BacktestCard.svelte';
	import DogPage from '#lib/components/global/DogPage.svelte';
	import Leaders from '#lib/components/global/Leaders.svelte';
	import OprDistributionCard from '#lib/components/global/OprDistributionCard.svelte';
	import RecordTimeline from '#lib/components/global/RecordTimeline.svelte';
	import WildestMatch from '#lib/components/global/WildestMatch.svelte';
	import { binHref } from '#lib/global/bins.ts';
	import { activity, marginHistogram, oprOverTime, oprPeriods, pointSources, regionBars, scoreTrend, shortDate } from '#lib/global/charts.ts';
	import { regionName } from '#lib/regions.ts';
	import { seasonLabel } from '#lib/model/advancement.ts';
	import { seasonInfo } from '#lib/seasons/index.ts';
	import { activeSeason } from '#lib/stores/season.svelte.ts';

	const season = $derived(activeSeason.current);
	const components = $derived(seasonInfo(season).components.map((c) => ({ key: c.key, label: c.label.toLowerCase() })));
	// The backend refreshes every 5 minutes; refetching each minute keeps "updated x min ago" honest.
	const fresh = { staleTime: 60_000, refetchInterval: 60_000, retry: 1 };

	const meta = createQuery(() => ({ queryKey: ['stats', 'meta'], queryFn: ({ signal }) => fetchStats<Meta>('meta.json', signal), ...fresh }));
	// Optional: servers without the query proxy have no proxy.json, and the card just leaves that part out.
	const proxyStats = createQuery(() => ({ queryKey: ['stats', 'proxy'], queryFn: ({ signal }) => fetchProxyStats(signal), ...fresh, retry: false }));
	// What the backend has for the chosen season; null = not pulled yet (past seasons backfill nightly).
	const summary = $derived(meta.data ? seasonSummary(meta.data, season) : null);
	const missing = $derived(!!meta.data && !summary);
	const scopes = createQuery(() => ({
		queryKey: ['stats', season, 'scopes'],
		queryFn: ({ signal }) => fetchStats<string[]>(`${season}/scopes.json`, signal),
		enabled: !!summary,
		...fresh
	}));
	// The region lives in the URL so drill-down pages can link back to it.
	let scope = $state(page.url.searchParams.get('region') || 'all');
	$effect(() => {
		const url = new URL(page.url.href);
		if (scope === 'all') url.searchParams.delete('region');
		else url.searchParams.set('region', scope);
		if (url.search !== page.url.search) void goto(url, { replace: true, reset: false });
	});
	const stats = createQuery(() => ({
		queryKey: ['stats', season, scope, summary?.generatedAt],
		queryFn: ({ signal }) => fetchScope(season, scope, signal),
		enabled: !!summary,
		placeholderData: (prev) => prev,
		...fresh,
		refetchInterval: false
	}));
	// Its own request: servers that haven't updated yet don't have the file, and the rest of the tab must still load.
	const backtest = createQuery(() => ({
		queryKey: ['stats', season, scope, 'backtest', summary?.generatedAt],
		queryFn: ({ signal }) => fetchStats<Backtest>(`${season}/${scope}/backtest.json`, signal),
		enabled: !!summary,
		placeholderData: (prev) => prev,
		staleTime: 60_000,
		retry: false
	}));
	// Also its own request, for the same reason.
	const advanced = createQuery(() => ({
		queryKey: ['stats', season, scope, 'advanced', meta.data?.generatedAt],
		queryFn: ({ signal }) => fetchStats<AdvancedSummary>(`${season}/${scope}/advanced.json`, signal),
		enabled: !!meta.data,
		placeholderData: (prev) => prev,
		staleTime: 60_000,
		retry: false
	}));
	const regions = createQuery(() => ({
		queryKey: ['stats', season, 'regions', summary?.generatedAt],
		queryFn: ({ signal }) => fetchStats<RegionRow[]>(`${season}/regions.json`, signal),
		enabled: !!summary && scope === 'all',
		placeholderData: (prev) => prev,
		staleTime: 60_000
	}));

	// Ticks so relative times ("3 min ago") stay current between fetches.
	let now = $state(Date.now());
	$effect(() => {
		const id = setInterval(() => (now = Date.now()), 15_000);
		return () => clearInterval(id);
	});

	const down = $derived((meta.isError && !meta.data) || (stats.isError && !stats.data));
	const stale = $derived(meta.data ? now - Date.parse(meta.data.generatedAt) > STALE_AFTER_MS : false);
	const scopeOptions = $derived(
		(scopes.data ?? ['all'])
			.map((s) => ({ value: s, label: s === 'all' ? 'everywhere' : regionName(s) }))
			.sort((a, b) => (a.value === 'all' ? -1 : b.value === 'all' ? 1 : a.label.localeCompare(b.label)))
	);
	const topRegions = $derived((regions.data ?? []).filter((r) => r.teams >= 15).slice(0, 25));
	const weeks = $derived(stats.data?.weekly ?? []);
	const latest = $derived(weeks.at(-1));
	const s = $derived(stats.data);
	const periods = $derived(s ? oprPeriods(s.opr) : []);
	const weeklyOpr = $derived(!!s?.opr.byWeek?.length);
	const wildest = $derived(s?.leaders.topPenalties?.[0]);
	const when = $derived(activeSeason.isPast ? `in ${seasonLabel(season)}` : 'this season');
	const where = $derived(scope === 'all' ? when : `in ${regionName(scope)} ${when}`);

	function openMargin(i: number) {
		const bin = s?.margins.bins[i];
		if (bin) void goto(binHref({ kind: 'margin', scope, from: bin.from, width: s!.margins.binWidth }));
	}

	function retry() {
		void meta.refetch();
		void scopes.refetch();
		if (meta.data) void stats.refetch();
	}
</script>

<svelte:head><title>global breakdown · FTCPanel</title></svelte:head>

<div class="w-full px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="font-display text-4xl">global breakdown</h1>
			<p class="mt-1 text-muted">
				{#if summary}
					{summary.matches.toLocaleString()} matches, {summary.teams.toLocaleString()} teams, {summary.events} events {when}
				{:else if missing}
					{seasonInfo(season).name} · {seasonLabel(season)}
				{:else}
					season-wide stats across every match
				{/if}
			</p>
		</div>
		{#if !down && scopes.data}
			<label class="flex items-center gap-2 text-sm text-muted">
				region
				<select bind:value={scope} class="h-10 max-w-60 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[var(--card-shadow)]">
					{#each scopeOptions as o (o.value)}
						<option value={o.value}>{o.label}</option>
					{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if missing && meta.data}
		<section class="card mt-6 p-5 sm:p-6" role="status">
			<h2 class="text-lg font-semibold tracking-tight">{seasonLabel(season)} isn't on the server yet</h2>
			<p class="mt-1 text-sm text-muted">
				the stats server pulls past seasons a chunk at a time each night, newest first, so this one should show up soon. you can switch
				seasons in <a class="text-accent underline underline-offset-2" href="/settings">settings</a>.
			</p>
		</section>
		<div class="mt-4"><BackendStats meta={meta.data} proxy={proxyStats.data} {now} /></div>
	{:else if down}
		<DogPage onretry={retry} retrying={meta.isFetching || stats.isFetching} detail={(meta.error ?? stats.error)?.message} />
	{:else if !s}
		<div class="mt-6 space-y-4" aria-busy="true">
			{#each [0, 1, 2] as i (i)}<div class="card h-64 animate-pulse"></div>{/each}
		</div>
	{:else}
		{#if stale && meta.data}
			<p class="mt-4 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted" role="status">
				these stats may be stale: the backend last updated them {Math.round((now - Date.parse(meta.data.generatedAt)) / 60_000)} minutes ago.
			</p>
		{/if}

		<div class="mt-6 space-y-4 {stats.isPlaceholderData ? 'opacity-60 transition' : ''}">
			{#if latest}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each [
						{ label: 'median score this week', value: latest.np.p50, sub: `week of ${shortDate(latest.week)}` },
						{ label: 'best score this week', value: latest.np.max, sub: `top 10% ≥ ${latest.np.p90}` },
						{ label: 'median best OPR', value: s.opr.percentiles.p50, sub: `${s.opr.teams.toLocaleString()} teams` },
						{ label: 'red win rate', value: s.margins.redWinRate != null ? `${Math.round(s.margins.redWinRate * 1000) / 10}%` : '–', sub: `${s.margins.matches.toLocaleString()} matches` }
					] as tile (tile.label)}
						<div class="card px-4 py-3">
							<p class="text-xs text-muted">{tile.label}</p>
							<p class="mt-0.5 font-display text-3xl tabular-nums">{tile.value}</p>
							<p class="text-xs text-muted">{tile.sub}</p>
						</div>
					{/each}
				</div>
			{/if}

			<section class="card p-5 sm:p-6" aria-labelledby="trend-h">
				<h2 id="trend-h" class="text-lg font-semibold tracking-tight">scores through the season</h2>
				<p class="text-sm text-muted">no-penalty alliance score each week, quals and playoffs.</p>
				<div class="mt-3"><Chart option={(t) => scoreTrend(t, weeks)} height={280} label="weekly alliance score: median, middle half, top 10% and best" /></div>
			</section>

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<section class="card p-5 sm:p-6" aria-labelledby="sources-h">
					<h2 id="sources-h" class="text-lg font-semibold tracking-tight">where the points come from</h2>
					<p class="text-sm text-muted">average points per alliance by phase, each week.</p>
					<div class="mt-3"><Chart option={(t) => pointSources(t, weeks, components)} height={240} label="average auto, teleop and endgame points per week" /></div>
				</section>
				<section class="card p-5 sm:p-6" aria-labelledby="activity-h">
					<h2 id="activity-h" class="text-lg font-semibold tracking-tight">activity and penalties</h2>
					<p class="text-sm text-muted">matches played each week, and penalty points given away per alliance.</p>
					<div class="mt-3"><Chart option={(t) => activity(t, weeks)} height={240} label="matches per week and penalty points per alliance" /></div>
				</section>
			</div>

			<RecordTimeline records={s.records} {season} />

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<OprDistributionCard opr={s.opr} {scope} />
				<section class="card p-5 sm:p-6" aria-labelledby="oprm-h">
					<h2 id="oprm-h" class="text-lg font-semibold tracking-tight">how the field improves</h2>
					<p class="text-sm text-muted">
						event OPRs by {weeklyOpr ? 'the week each event ended' : 'month'}: median, middle half, top 10% and the best team.
					</p>
					<div class="mt-3"><Chart option={(t) => oprOverTime(t, periods, weeklyOpr)} height={300} label="event OPR by {weeklyOpr ? 'week' : 'month'}: median, middle half, top 10% and best" /></div>
				</section>
			</div>

			{#if advanced.data}<AdvancedCard summary={advanced.data} {season} {scope} />{/if}

			<section class="card p-5 sm:p-6" aria-labelledby="margin-h">
				<h2 id="margin-h" class="text-lg font-semibold tracking-tight">how close are matches?</h2>
				<p class="text-sm text-muted">
					winning margin in total points. median {s.margins.median}{#if s.margins.max != null}, biggest blowout {s.margins.max}{/if}. red
					won {s.margins.redWins.toLocaleString()}, blue {s.margins.blueWins.toLocaleString()}, {s.margins.ties} ties. click a bar to
					see its matches.
				</p>
				<div class="mt-3"><Chart option={(t) => marginHistogram(t, s.margins)} height={200} label="histogram of winning margins with median and biggest blowout markers" oncategoryclick={openMargin} /></div>
			</section>

			{#if scope === 'all' && topRegions.length}
				<section class="card p-5 sm:p-6" aria-labelledby="regions-h">
					<h2 id="regions-h" class="text-lg font-semibold tracking-tight">regions</h2>
					<p class="text-sm text-muted">best OPR of teams at each region's events: median, top 10% and the region's best team. regions with 15+ teams.</p>
					<div class="mt-3"><Chart option={(t) => regionBars(t, topRegions)} height={Math.max(240, topRegions.length * 30 + 40)} label="median, top 10% and best OPR per region" /></div>
				</section>
			{/if}

			<Leaders leaders={s.leaders} {season} />

			{#if backtest.data && backtest.data.matches > 0}<BacktestCard backtest={backtest.data} {season} />{/if}

			{#if wildest}<WildestMatch match={wildest} {season} {where} />{/if}

			{#if meta.data}<BackendStats meta={meta.data} proxy={proxyStats.data} {now} />{/if}
		</div>
	{/if}
</div>
