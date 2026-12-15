<script lang="ts">
	import { formatBytes, formatMs } from '#lib/api/requestLog.ts';
	import type { Meta } from '#lib/api/stats.ts';

	let { meta, now }: { meta: Meta; now: number } = $props();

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
			{ label: 'Updated', value: ago(meta.generatedAt), sub: at(meta.generatedAt) },
			{ label: 'Last run took', value: runMs ? formatMs(runMs) : '–', sub: run.fetchMs != null ? `${formatMs(run.fetchMs)} fetching · ${formatMs(run.computeMs ?? 0)} computing` : null },
			{ label: 'New matches last run', value: run.newMatches != null ? n(run.newMatches) : '–', sub: `${run.eventsRefreshed} events refreshed · ${run.requests} requests` },
			{ label: 'Matches this season', value: n(meta.matches), sub: b?.ftcScout ? `${coverage ? `${Math.min(100, Math.round(coverage * 100))}% of ` : ''}FTC Scout's ${n(b.ftcScout.matchesPlayed)}, which include scrimmages and remote events` : `${n(meta.events)} events · ${n(meta.teams)} teams` },
			{ label: 'Matches in database', value: b ? n(b.matchesInDb) : '–', sub: 'all seasons' },
			{ label: 'Database size', value: b?.dbBytes != null ? formatBytes(b.dbBytes) : '–', sub: 'SQLite' },
			{ label: 'Stats exported', value: b ? formatBytes(b.exportBytes) : '–', sub: b ? `${n(b.exportFiles)} JSON files` : null },
			{ label: 'Runs in the last 24 h', value: day ? n(day.runs) : '–', sub: day ? `${day.failed} failed · ${n(day.newMatches)} matches added` : null },
			{ label: 'Requests to FTC Scout (24 h)', value: day ? n(day.requests) : '–', sub: day?.avgRunMs != null ? `avg run ${formatMs(day.avgRunMs)}` : null },
			{ label: 'Last full refresh', value: day?.lastFullRunAt ? ago(day.lastFullRunAt) : '–', sub: day?.trackingSince ? `tracking since ${at(day.trackingSince)}` : null }
		]
	);
</script>

<section class="card p-5 sm:p-6" aria-labelledby="backend-h">
	<h2 id="backend-h" class="text-lg font-semibold tracking-tight">Backend stats</h2>
	<p class="text-sm text-muted">
		The numbers above are precomputed every 5 minutes from FTC Scout.
		{#if !run.ok && run.error}Last run stopped early: {run.error}.{/if}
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
</section>
