<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { fetchScope, fetchStats, STALE_AFTER_MS, type Meta, type RegionRow } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import BackendStats from '#lib/components/global/BackendStats.svelte';
	import DogPage from '#lib/components/global/DogPage.svelte';
	import RecordTimeline from '#lib/components/global/RecordTimeline.svelte';
	import { activity, marginHistogram, oprByMonth, oprHistogram, pointSources, regionBars, scoreTrend, shortDate } from '#lib/global/charts.ts';
	import { regionName } from '#lib/regions.ts';
	import { CURRENT_SEASON, seasonInfo } from '#lib/seasons/index.ts';

	const season = CURRENT_SEASON;
	const components = seasonInfo(season).components.map((c) => ({ key: c.key, label: c.label }));
	// The backend refreshes every 5 minutes; refetching each minute keeps "updated x min ago" honest.
	const fresh = { staleTime: 60_000, refetchInterval: 60_000, retry: 1 };

	const meta = createQuery(() => ({ queryKey: ['stats', 'meta'], queryFn: ({ signal }) => fetchStats<Meta>('meta.json', signal), ...fresh }));
	const scopes = createQuery(() => ({
		queryKey: ['stats', season, 'scopes'],
		queryFn: ({ signal }) => fetchStats<string[]>(`${season}/scopes.json`, signal),
		...fresh
	}));
	let scope = $state('all');
	const stats = createQuery(() => ({
		queryKey: ['stats', season, scope, meta.data?.generatedAt],
		queryFn: ({ signal }) => fetchScope(season, scope, signal),
		enabled: !!meta.data,
		placeholderData: (prev) => prev,
		...fresh,
		refetchInterval: false
	}));
	const regions = createQuery(() => ({
		queryKey: ['stats', season, 'regions', meta.data?.generatedAt],
		queryFn: ({ signal }) => fetchStats<RegionRow[]>(`${season}/regions.json`, signal),
		enabled: !!meta.data && scope === 'all',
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
			.map((s) => ({ value: s, label: s === 'all' ? 'Everywhere' : regionName(s) }))
			.sort((a, b) => (a.value === 'all' ? -1 : b.value === 'all' ? 1 : a.label.localeCompare(b.label)))
	);
	const topRegions = $derived((regions.data ?? []).filter((r) => r.teams >= 15).slice(0, 25));
	const weeks = $derived(stats.data?.weekly ?? []);
	const latest = $derived(weeks.at(-1));
	const s = $derived(stats.data);

	function retry() {
		void meta.refetch();
		void scopes.refetch();
		if (meta.data) void stats.refetch();
	}
</script>

<svelte:head><title>Global Breakdown · FTCPanel</title></svelte:head>

<div class="mx-auto max-w-5xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<div class="flex flex-wrap items-end justify-between gap-3">
		<div>
			<h1 class="font-display text-4xl">Global Breakdown</h1>
			<p class="mt-1 text-muted">
				{#if meta.data}
					{meta.data.matches.toLocaleString()} matches, {meta.data.teams.toLocaleString()} teams, {meta.data.events} events this season
				{:else}
					Season-wide stats across every match
				{/if}
			</p>
		</div>
		{#if !down && scopes.data}
			<label class="flex items-center gap-2 text-sm text-muted">
				Region
				<select bind:value={scope} class="h-10 max-w-60 rounded-full bg-surface px-4 text-sm font-medium text-ink shadow-[var(--card-shadow)]">
					{#each scopeOptions as o (o.value)}
						<option value={o.value}>{o.label}</option>
					{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if down}
		<DogPage onretry={retry} retrying={meta.isFetching || stats.isFetching} detail={(meta.error ?? stats.error)?.message} />
	{:else if !s}
		<div class="mt-6 space-y-4" aria-busy="true">
			{#each [0, 1, 2] as i (i)}<div class="card h-64 animate-pulse"></div>{/each}
		</div>
	{:else}
		{#if stale && meta.data}
			<p class="mt-4 rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted" role="status">
				These stats may be stale: the backend last updated them {Math.round((now - Date.parse(meta.data.generatedAt)) / 60_000)} minutes ago.
			</p>
		{/if}

		<div class="mt-6 space-y-4 {stats.isPlaceholderData ? 'opacity-60 transition' : ''}">
			{#if latest}
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each [
						{ label: 'Median score this week', value: latest.np.p50, sub: `week of ${shortDate(latest.week)}` },
						{ label: 'Best score this week', value: latest.np.max, sub: `top 10% ≥ ${latest.np.p90}` },
						{ label: 'Median best OPR', value: s.opr.percentiles.p50, sub: `${s.opr.teams.toLocaleString()} teams` },
						{ label: 'Red win rate', value: s.margins.redWinRate != null ? `${Math.round(s.margins.redWinRate * 1000) / 10}%` : '–', sub: `${s.margins.matches.toLocaleString()} matches` }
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
				<h2 id="trend-h" class="text-lg font-semibold tracking-tight">Scores through the season</h2>
				<p class="text-sm text-muted">No-penalty alliance score each week, quals and playoffs.</p>
				<div class="mt-3"><Chart option={(t) => scoreTrend(t, weeks)} height={280} label="Weekly alliance score: median, middle half, top 10% and best" /></div>
			</section>

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<section class="card p-5 sm:p-6" aria-labelledby="sources-h">
					<h2 id="sources-h" class="text-lg font-semibold tracking-tight">Where the points come from</h2>
					<p class="text-sm text-muted">Average points per alliance by phase, each week.</p>
					<div class="mt-3"><Chart option={(t) => pointSources(t, weeks, components)} height={240} label="Average auto, teleop and endgame points per week" /></div>
				</section>
				<section class="card p-5 sm:p-6" aria-labelledby="activity-h">
					<h2 id="activity-h" class="text-lg font-semibold tracking-tight">Activity and penalties</h2>
					<p class="text-sm text-muted">Matches played each week, and penalty points given away per alliance.</p>
					<div class="mt-3"><Chart option={(t) => activity(t, weeks)} height={240} label="Matches per week and penalty points per alliance" /></div>
				</section>
			</div>

			<RecordTimeline records={s.records} {season} />

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<section class="card p-5 sm:p-6" aria-labelledby="opr-h">
					<h2 id="opr-h" class="text-lg font-semibold tracking-tight">OPR distribution</h2>
					<p class="text-sm text-muted">
						Each team's best no-penalty OPR (events with at least {s.opr.minQuals} quals). Dashed lines mark the median, top 25%
						and top 10%.
					</p>
					<p class="mt-2 flex flex-wrap gap-1.5 text-xs">
						{#each [['Median', s.opr.percentiles.p50], ['Top 25%', s.opr.percentiles.p75], ['Top 10%', s.opr.percentiles.p90], ['Top 1%', s.opr.percentiles.p99]] as [label, v] (label)}
							<span class="rounded-full bg-surface-2 px-2.5 py-1"><span class="text-muted">{label}</span> <span class="font-semibold tabular-nums">{v}</span></span>
						{/each}
					</p>
					<div class="mt-3"><Chart option={(t) => oprHistogram(t, s.opr)} height={260} label="Histogram of team best OPR with median, top 25% and top 10% markers" /></div>
				</section>
				<section class="card p-5 sm:p-6" aria-labelledby="oprm-h">
					<h2 id="oprm-h" class="text-lg font-semibold tracking-tight">How the field improves</h2>
					<p class="text-sm text-muted">Event OPRs by month: median, middle half and top 10%.</p>
					<div class="mt-3"><Chart option={(t) => oprByMonth(t, s.opr)} height={260} label="Event OPR by month" /></div>
				</section>
			</div>

			<section class="card p-5 sm:p-6" aria-labelledby="margin-h">
				<h2 id="margin-h" class="text-lg font-semibold tracking-tight">How close are matches?</h2>
				<p class="text-sm text-muted">
					Winning margin in total points. Median {s.margins.median}. Red won {s.margins.redWins.toLocaleString()}, blue
					{s.margins.blueWins.toLocaleString()}, {s.margins.ties} ties.
				</p>
				<div class="mt-3"><Chart option={(t) => marginHistogram(t, s.margins)} height={200} label="Histogram of winning margins" /></div>
			</section>

			{#if scope === 'all' && topRegions.length}
				<section class="card p-5 sm:p-6" aria-labelledby="regions-h">
					<h2 id="regions-h" class="text-lg font-semibold tracking-tight">Regions</h2>
					<p class="text-sm text-muted">Best OPR of teams at each region's events, regions with 15+ teams.</p>
					<div class="mt-3"><Chart option={(t) => regionBars(t, topRegions)} height={Math.max(220, topRegions.length * 26 + 40)} label="Median and top 10% best OPR per region" /></div>
				</section>
			{/if}

			<div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
				<section class="card p-5" aria-labelledby="top-scores-h">
					<h2 id="top-scores-h" class="font-semibold tracking-tight">Top scores</h2>
					<ol class="mt-2 divide-y divide-line text-sm">
						{#each s.leaders.topScores as r, i (i)}
							<li class="flex items-baseline gap-2 py-2">
								<span class="w-5 text-muted tabular-nums">{i + 1}</span>
								<span class="min-w-0 flex-1">
									{#each r.teams as t, j (t.number)}{#if j > 0}<span class="mx-1 text-muted">+</span>{/if}<a class="font-medium hover:text-accent" href="/teams/{t.number}" title={t.name}>{t.number}</a>{/each}
									<span class="block truncate text-xs text-muted"><a class="hover:text-accent hover:underline" href="/events/{season}/{r.event}">{r.eventName}</a> · {r.match}</span>
								</span>
								<span class="font-semibold tabular-nums">{r.value}</span>
							</li>
						{/each}
					</ol>
				</section>
				<section class="card p-5" aria-labelledby="top-opr-h">
					<h2 id="top-opr-h" class="font-semibold tracking-tight">Top OPRs</h2>
					<ol class="mt-2 divide-y divide-line text-sm">
						{#each s.leaders.topOprs as r, i (i)}
							<li class="flex items-baseline gap-2 py-2">
								<span class="w-5 text-muted tabular-nums">{i + 1}</span>
								<span class="min-w-0 flex-1">
									<a class="font-medium hover:text-accent" href="/teams/{r.team.number}">{r.team.number}</a>
									<span class="text-muted">{r.team.name}</span>
									<a class="block truncate text-xs text-muted hover:text-accent hover:underline" href="/events/{season}/{r.event}">{r.eventName}</a>
								</span>
								<span class="font-semibold tabular-nums">{r.value.toFixed(1)}</span>
							</li>
						{/each}
					</ol>
				</section>
				<section class="card p-5" aria-labelledby="gains-h">
					<h2 id="gains-h" class="font-semibold tracking-tight">Most improved</h2>
					<ol class="mt-2 divide-y divide-line text-sm">
						{#each s.leaders.biggestGains as r, i (i)}
							<li class="flex items-baseline gap-2 py-2">
								<span class="w-5 text-muted tabular-nums">{i + 1}</span>
								<span class="min-w-0 flex-1">
									<a class="font-medium hover:text-accent" href="/teams/{r.team.number}">{r.team.number}</a>
									<span class="text-muted">{r.team.name}</span>
									<span class="block truncate text-xs text-muted">
										<a class="hover:text-accent hover:underline" href="/events/{season}/{r.first.event}" title={r.first.eventName}>{r.first.value.toFixed(1)}</a>
										→
										<a class="hover:text-accent hover:underline" href="/events/{season}/{r.latest.event}" title={r.latest.eventName}>{r.latest.value.toFixed(1)}</a> OPR
									</span>
								</span>
								<span class="font-semibold text-accent tabular-nums">+{r.gain.toFixed(1)}</span>
							</li>
						{/each}
					</ol>
				</section>
			</div>

			{#if meta.data}<BackendStats meta={meta.data} {now} />{/if}
		</div>
	{/if}
</div>
