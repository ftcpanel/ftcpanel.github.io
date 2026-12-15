<script lang="ts">
	import { activeSeason } from '#lib/stores/season.svelte.ts';
	import { createQuery } from '@tanstack/svelte-query';
	import { page } from '$app/state';
	import { fetchStats, type MarginMatchesFile, type OprTeamsFile } from '#lib/api/stats.ts';
	import { binHref, inBin, parseBin, type BinRef } from '#lib/global/bins.ts';
	import { shortDate } from '#lib/global/charts.ts';
	import { regionName } from '#lib/regions.ts';

	const season = $derived(activeSeason.current);
	const bin = $derived(parseBin(page.url.searchParams));
	const file = $derived(bin?.kind === 'margin' ? 'margin-matches.json' : 'opr-teams.json');

	const data = createQuery(() => ({
		queryKey: ['stats', season, bin?.scope, file],
		queryFn: ({ signal }) => fetchStats<OprTeamsFile | MarginMatchesFile>(`${season}/${bin!.scope}/${file}`, signal),
		enabled: !!bin,
		staleTime: 5 * 60_000,
		retry: 1
	}));

	const fmt = (n: number) => String(Math.round(n * 10) / 10);
	const where = $derived(!bin || bin.scope === 'all' ? 'everywhere' : regionName(bin.scope));
	const backHref = $derived(bin && bin.scope !== 'all' ? `/global?region=${bin.scope}` : '/global');

	interface TeamRow {
		team: number;
		name: string;
		value: number;
		event: string;
	}
	interface MatchRow {
		event: string;
		match: string;
		date: string;
		red: number[];
		blue: number[];
		redTotal: number;
		blueTotal: number;
		value: number;
	}

	/** Every value of the stat in this scope, for the prev/next bar links. */
	const values = $derived.by<number[]>(() => {
		const d = data.data;
		if (!d || !bin) return [];
		if (bin.kind === 'opr') {
			const f = d as OprTeamsFile;
			const col = f.metrics.indexOf(bin.metric ?? 'total');
			if (col < 0) return [];
			return f.rows.map((r) => r[2 + col] as [number, string] | null).filter((c) => c != null).map((c) => c[0]);
		}
		return (d as MarginMatchesFile).rows.map((r) => Math.abs(r[5] - r[6]));
	});

	const teams = $derived.by<TeamRow[]>(() => {
		const d = data.data;
		if (!d || !bin || bin.kind !== 'opr') return [];
		const f = d as OprTeamsFile;
		const col = f.metrics.indexOf(bin.metric ?? 'total');
		if (col < 0) return [];
		const out: TeamRow[] = [];
		for (const r of f.rows) {
			const c = r[2 + col] as [number, string] | null;
			if (c && inBin(c[0], bin)) out.push({ team: r[0], name: r[1], value: c[0], event: c[1] });
		}
		return out.sort((a, b) => b.value - a.value || a.team - b.team);
	});

	const matches = $derived.by<MatchRow[]>(() => {
		const d = data.data;
		if (!d || !bin || bin.kind !== 'margin') return [];
		const out: MatchRow[] = [];
		for (const [event, match, date, red, blue, redTotal, blueTotal] of (d as MarginMatchesFile).rows) {
			const value = Math.abs(redTotal - blueTotal);
			if (inBin(value, bin)) out.push({ event, match, date, red, blue, redTotal, blueTotal, value });
		}
		return out.sort((a, b) => b.value - a.value || b.date.localeCompare(a.date));
	});

	const count = $derived(bin?.kind === 'margin' ? matches.length : teams.length);
	const lo = $derived(values.reduce((a, b) => Math.min(a, b), Infinity));
	const hi = $derived(values.reduce((a, b) => Math.max(a, b), -Infinity));
	const step = (b: BinRef, dir: 1 | -1): string | null => {
		const from = Math.round((b.from + dir * b.width) * 1e6) / 1e6;
		if (dir > 0 ? from > hi : from + b.width <= lo) return null;
		return binHref({ ...b, from });
	};
	const eventName = (code: string) => data.data?.events[code] ?? code;
	const title = $derived(
		!bin
			? 'nothing to show'
			: bin.kind === 'opr'
				? `best ${bin.metric === 'total' ? '' : `${bin.metric} `}OPR ${fmt(bin.from)}–${fmt(bin.from + bin.width)}`
				: `matches won by ${fmt(bin.from)}–${fmt(bin.from + bin.width)}`
	);
	/** Big bars (close matches) hold thousands of rows; render them in pages. */
	const PAGE = 200;
	let shown = $state(PAGE);
	$effect(() => {
		void page.url.search;
		shown = PAGE;
	});
	const missing = $derived(data.error?.message.includes('HTTP 404'));
</script>

<svelte:head><title>{title} · global breakdown · FTCPanel</title></svelte:head>

<div class="w-full px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<a class="text-sm font-medium text-accent hover:underline" href={backHref}>← global breakdown</a>
	<h1 class="mt-2 font-display text-3xl sm:text-4xl">{title}</h1>

	{#if !bin}
		<p class="mt-2 text-muted">this link is missing which bar to show. pick one from a histogram on the global breakdown.</p>
	{:else}
		<p class="mt-1 text-muted">
			{where}{#if data.data}&nbsp;· {count.toLocaleString()} {bin.kind === 'opr' ? (count === 1 ? 'team' : 'teams') : count === 1 ? 'match' : 'matches'}, highest first{/if}
		</p>

		{#if data.data}
			{@const prev = step(bin, -1)}
			{@const next = step(bin, 1)}
			<nav class="mt-4 flex gap-2 text-sm" aria-label="other bars">
				{#if prev}<a class="rounded-full bg-surface px-4 py-2 font-medium shadow-[var(--card-shadow)] hover:text-accent" href={prev}>← lower bar</a>{/if}
				{#if next}<a class="rounded-full bg-surface px-4 py-2 font-medium shadow-[var(--card-shadow)] hover:text-accent" href={next}>higher bar →</a>{/if}
			</nav>
		{/if}

		{#if data.isPending}
			<div class="card mt-4 h-64 animate-pulse" aria-busy="true"></div>
		{:else if data.isError}
			<p class="card mt-4 p-5 text-sm text-muted">
				{#if missing}
					the backend hasn't built this list yet. it will after its next code update.
				{:else}
					couldn't reach the stats backend. my dog probably ate it again. <button class="font-medium text-accent hover:underline" onclick={() => data.refetch()}>try again</button>
				{/if}
			</p>
		{:else if count === 0}
			<p class="card mt-4 p-5 text-sm text-muted">nothing in this bar.</p>
		{:else if bin.kind === 'opr'}
			<ol class="card mt-4 divide-y divide-line px-5 text-sm">
				{#each teams.slice(0, shown) as r, i (r.team)}
					<li class="flex items-baseline gap-3 py-2.5">
						<span class="w-8 text-muted tabular-nums">{i + 1}</span>
						<span class="min-w-0 flex-1">
							<a class="font-medium hover:text-accent" href="/teams/{r.team}">{r.team}</a>
							<span class="text-muted">{r.name}</span>
							<a class="block truncate text-xs text-muted hover:text-accent hover:underline" href="/events/{season}/{r.event}">{eventName(r.event)}</a>
						</span>
						<span class="font-semibold tabular-nums">{r.value.toFixed(1)}</span>
					</li>
				{/each}
			</ol>
		{:else}
			<ol class="card mt-4 divide-y divide-line px-5 text-sm">
				{#each matches.slice(0, shown) as r, i (`${r.event}/${r.match}`)}
					<li class="flex items-baseline gap-3 py-2.5">
						<span class="w-8 text-muted tabular-nums">{i + 1}</span>
						<span class="min-w-0 flex-1">
							<span class="text-red-al">{#each r.red as t, j (t)}{#if j > 0}<span class="mx-1 text-muted">+</span>{/if}<a class="font-medium hover:text-accent" href="/teams/{t}">{t}</a>{/each}</span>
							<span class="mx-1 text-xs text-muted">vs</span>
							<span class="text-blue-al">{#each r.blue as t, j (t)}{#if j > 0}<span class="mx-1 text-muted">+</span>{/if}<a class="font-medium hover:text-accent" href="/teams/{t}">{t}</a>{/each}</span>
							<span class="block text-xs tabular-nums"><span class="font-semibold text-red-al">{r.redTotal}</span><span class="text-muted">–</span><span class="font-semibold text-blue-al">{r.blueTotal}</span></span>
							<span class="block truncate text-xs text-muted">
								<a class="hover:text-accent hover:underline" href="/events/{season}/{r.event}">{eventName(r.event)}</a>&nbsp;· {r.match} · {shortDate(r.date)}
							</span>
						</span>
						<span class="font-semibold tabular-nums">+{r.value}</span>
					</li>
				{/each}
			</ol>
		{/if}
		{#if data.data && count > shown}
			<button type="button" class="mt-4 text-sm font-medium text-accent hover:underline" onclick={() => (shown += PAGE * 5)}>
				show {Math.min(PAGE * 5, count - shown).toLocaleString()} more of {(count - shown).toLocaleString()}
			</button>
		{/if}
	{/if}
</div>
