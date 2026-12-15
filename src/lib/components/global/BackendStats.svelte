<script lang="ts">
	import { formatBytes, formatMs } from '#lib/api/requestLog.ts';
	import type { Meta, ProxyStats, ProxyTotals } from '#lib/api/stats.ts';

	let { meta, proxy, now }: { meta: Meta; proxy?: ProxyStats | null; now: number } = $props();

	const n = (v: number) => v.toLocaleString();
	function ago(iso: string | null | undefined): string {
		if (!iso) return '–';
		const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
		if (s < 60) return `${s} s ago`;
		if (s < 3600) return `${Math.round(s / 60)} min ago`;
		if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
		return `${Math.round(s / 86_400)} days ago`;
	}
	const at = (iso: string) => new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

	const run = $derived(meta.lastRun);
	const b = $derived(meta.backend);
	const day = $derived(meta.last24h);
	const runMs = $derived((run.fetchMs ?? 0) + (run.computeMs ?? 0));
	const coverage = $derived(b?.ftcScout ? meta.matches / b.ftcScout.matchesPlayed : null);

	const tiles = $derived(
		[
			{ label: 'updated', value: ago(meta.generatedAt), sub: at(meta.generatedAt) },
			{ label: 'last run took', value: runMs ? formatMs(runMs) : '–', sub: run.fetchMs != null ? `${formatMs(run.fetchMs)} fetching · ${formatMs(run.computeMs ?? 0)} computing` : null },
			{ label: 'new matches last run', value: run.newMatches != null ? n(run.newMatches) : '–', sub: `${run.eventsRefreshed} events refreshed · ${run.requests} requests` },
			{ label: 'matches this season', value: n(meta.matches), sub: b?.ftcScout ? `${coverage ? `${Math.min(100, Math.round(coverage * 100))}% of ` : ''}FTC Scout's ${n(b.ftcScout.matchesPlayed)}, which include scrimmages and remote events` : `${n(meta.events)} events · ${n(meta.teams)} teams` },
			{ label: 'matches in database', value: b ? n(b.matchesInDb) : '–', sub: 'all seasons' },
			{ label: 'database size', value: b?.dbBytes != null ? formatBytes(b.dbBytes) : '–', sub: 'SQLite' },
			{ label: 'stats exported', value: b ? formatBytes(b.exportBytes) : '–', sub: b ? `${n(b.exportFiles)} JSON files` : null },
			{ label: 'runs in the last 24 h', value: day ? n(day.runs) : '–', sub: day ? `${day.failed} failed · ${n(day.newMatches)} matches added` : null },
			{ label: 'requests to FTC Scout (24 h)', value: day ? n(day.requests) : '–', sub: day?.avgRunMs != null ? `avg run ${formatMs(day.avgRunMs)}` : null },
			{ label: 'last full refresh', value: day?.lastFullRunAt ? ago(day.lastFullRunAt) : '–', sub: day?.trackingSince ? `tracking since ${at(day.trackingSince)}` : null }
		]
	);

	const PAGE_NAMES: Record<string, string> = {
		'/': 'home',
		'/teams': 'teams',
		'/teams/[number]': 'team page',
		'/events': 'events',
		'/events/[season]/[code]': 'event page',
		'/events/[season]/[code]/matchup': 'matchup',
		'/compare': 'compare',
		'/global': 'global breakdown',
		'/global/bin': 'global drill-down',
		'/settings': 'settings',
		'/stats': 'how the stats work',
		other: 'other',
		unknown: 'unknown'
	};
	/** Answered without a new FTC Scout request: fresh from the cache, shared with an identical request, or stale. */
	const cached = (t: ProxyTotals) => t.hits + t.coalesced + t.stale;
	const pct = (part: number, whole: number) => (whole ? `${Math.round((100 * part) / whole)}%` : '–');

	const proxyTiles = $derived.by(() => {
		if (!proxy) return [];
		const d = proxy.last24h;
		const saved = cached(d);
		return [
			{ label: 'proxied requests (24 h)', value: n(d.requests), sub: `${n(proxy.last7d.requests)} in 7 days · ${n(proxy.allTime.requests)} total` },
			{ label: 'answered from cache', value: pct(saved, d.requests), sub: `${n(d.hits)} cached · ${n(d.coalesced)} shared · ${n(d.stale)} stale` },
			{ label: 'requests to FTC Scout (24 h)', value: n(d.misses), sub: `${n(saved)} saved by the cache` },
			{ label: 'handed back to FTC Scout', value: n(d.errors + d.invalid), sub: 'the site asked FTC Scout itself' },
			{ label: 'live events watched', value: n(proxy.live.watching.length), sub: proxy.live.lastReingestAt ? `last re-ingest ${ago(proxy.live.lastReingestAt)}` : `${n(proxy.cache.entries)} answers cached` }
		];
	});
	const pageRows = $derived((proxy?.byPage ?? []).map((r) => ({ name: PAGE_NAMES[r.page] ?? r.page, t: r })));
	const queryRows = $derived((proxy?.byQuery ?? []).map((r) => ({ name: r.query, t: r })));
</script>

{#snippet usageTable(caption: string, first: string, rows: { name: string; t: ProxyTotals }[])}
	<div class="min-w-0 rounded-2xl bg-surface-2 px-3.5 py-3">
		<table class="w-full table-fixed text-sm">
			<caption class="pb-1.5 text-left text-xs text-muted">{caption}</caption>
			<thead>
				<tr class="text-xs text-muted">
					<th scope="col" class="py-1 text-left font-normal">{first}</th>
					<th scope="col" class="w-18 py-1 text-right font-normal">requests</th>
					<th scope="col" class="w-20 py-1 text-right font-normal">from cache</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as r (r.name)}
					<tr class="border-t border-line/60">
						<th scope="row" class="truncate py-1 pr-2 text-left font-normal" title={r.name}>{r.name}</th>
						<td class="py-1 text-right tabular-nums">{n(r.t.requests)}</td>
						<td class="py-1 pl-2 text-right tabular-nums text-muted">{pct(cached(r.t), r.t.requests)}</td>
					</tr>
				{:else}
					<tr><td colspan="3" class="py-1 text-muted">nothing yet</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
{/snippet}

<section class="card p-5 sm:p-6" aria-labelledby="backend-h">
	<h2 id="backend-h" class="text-lg font-semibold tracking-tight">backend stats</h2>
	<p class="text-sm text-muted">
		the numbers above are precomputed every 5 minutes from FTC Scout.
		{#if !run.ok && run.error}last run stopped early: {run.error}.{/if}
	</p>
	<dl class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
		{#each tiles as tile (tile.label)}
			<div class="rounded-2xl bg-surface-2 px-3.5 py-3">
				<dt class="text-xs text-muted">{tile.label}</dt>
				<dd class="mt-0.5 font-display text-xl tabular-nums">{tile.value}</dd>
				{#if tile.sub}<dd class="mt-0.5 text-xs text-muted">{tile.sub}</dd>{/if}
			</div>
		{/each}
	</dl>

	{#if proxy}
		<h3 class="mt-6 text-base font-semibold tracking-tight">query proxy</h3>
		<p class="text-sm text-muted">
			pages ask this server first; it answers from a shared cache and only asks FTC Scout when it has to. live events
			push new matches here, which refreshes the cache and these stats within seconds. updated {ago(proxy.generatedAt)}.
		</p>
		<dl class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
			{#each proxyTiles as tile (tile.label)}
				<div class="rounded-2xl bg-surface-2 px-3.5 py-3">
					<dt class="text-xs text-muted">{tile.label}</dt>
					<dd class="mt-0.5 font-display text-xl tabular-nums">{tile.value}</dd>
					{#if tile.sub}<dd class="mt-0.5 text-xs text-muted">{tile.sub}</dd>{/if}
				</div>
			{/each}
		</dl>
		<div class="mt-2 grid gap-2 md:grid-cols-2">
			{@render usageTable('by page, last 7 days', 'page', pageRows)}
			{@render usageTable('by query, last 7 days', 'query', queryRows)}
		</div>
	{/if}
</section>
