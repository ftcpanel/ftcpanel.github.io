<script lang="ts" module>
	import type { AdvValues } from '#lib/model/advanced.ts';
	import type { TeamEventStats } from '#lib/types.ts';

	export interface LeaderRow {
		/** Rank in this list (unique-team OPR rank); null when the team has no matches yet. */
		rank: number | null;
		team: number;
		name: string;
		location: string;
		stats: TeamEventStats | null;
		/** The event the OPR comes from (season lists). */
		event: { season: number; code: string; name: string } | null;
		/** Qualification rank at the event (event lists). */
		eventRank: number | null;
		/**
		 * League lists: whether the best OPR came at the team's most recent league event (green) or an
		 * earlier one (red), and that latest event's name.
		 */
		peak?: { latest: boolean; latestName: string } | null;
		/** RP OPR, DPR, adj DPR and CCWM at the same event (stats backend); RS comes from `stats`. */
		adv?: AdvValues | null;
	}

	/** Tooltip text for the best-event peak marker. */
	export function peakNote(event: string, peak: { latest: boolean; latestName: string }): string {
		return peak.latest
			? `Green: ${event} was this team's best OPR and also their latest league event, so they're at their peak right now.`
			: `Red: this team's best OPR came at ${event}, not their latest league event (${peak.latestName}), where they scored lower. they may have slipped since.`;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { num, record } from '#lib/format.ts';
	import { ADV_METRICS, blankAdv, goodness, type AdvKey } from '#lib/model/advanced.ts';
	import type { SeasonInfo } from '#lib/seasons/index.ts';

	let {
		rows,
		season,
		highlight = null,
		mode,
		head
	}: {
		rows: LeaderRow[];
		season: SeasonInfo;
		highlight?: number | null;
		/** `season`: best OPR across events (shows its event); `event`: one event (shows the event rank). */
		mode: 'season' | 'event';
		/** Card header: title and caption. */
		head: Snippet;
	} = $props();

	/** RS from FTC Scout's event stats; the rest from the stats backend. */
	const advOf = (r: LeaderRow) => ({ ...(r.adv ?? blankAdv()), rs: r.stats?.rs ?? r.adv?.rs ?? NaN });

	// Sorting: OPR (the list's own order) or any advanced stat. The # column keeps the OPR rank.
	type SortKey = 'opr' | AdvKey;
	let sort = $state<SortKey>('opr');
	const sortOptions: { value: SortKey; label: string }[] = [
		{ value: 'opr', label: 'OPR' },
		...ADV_METRICS.map((m) => ({ value: m.key, label: m.label }))
	];
	const sorted = $derived.by(() => {
		if (sort === 'opr') return rows;
		const m = ADV_METRICS.find((x) => x.key === sort)!;
		const key = (r: LeaderRow) => {
			const v = advOf(r)[m.key];
			return Number.isFinite(v) ? goodness(m, v) : -Infinity;
		};
		return [...rows].sort((a, b) => key(b) - key(a));
	});

	const maxOpr = $derived(Math.max(1, ...rows.map((r) => r.stats?.oprNp ?? 0).filter((v) => !Number.isNaN(v))));
	const barWidth = (v: number | undefined) => `${Math.max(0, ((v ?? 0) / maxOpr) * 100)}%`;
</script>

<section class="card p-2" aria-label="team leaderboard">
	<div class="px-3 pt-3 pb-2 sm:px-4">
		{@render head()}
	</div>

	{#if rows.length === 0}
		<p class="px-4 py-10 text-center text-sm text-muted">no teams with results here yet.</p>
	{:else}
		<!-- md+: table. Below 2xl it scrolls sideways so the advanced stats stay visible.
		     At 2xl everything fits and the header sticks to the top of the page. -->
		<div class="hidden overflow-x-auto md:block 2xl:overflow-visible">
		<table class="w-full min-w-[60rem] text-sm">
			<thead class="text-left text-xs text-muted">
				<tr class="[&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:bg-surface [&>th]:py-2.5 [&>th]:font-medium">
					<th class="w-14 pl-5" title="rank">#</th>
					<th class="px-2">team</th>
					<th class="px-2 text-right" title="offensive power rating (no penalties)" aria-sort={sort === 'opr' ? 'descending' : undefined}>
						<button type="button" class="font-medium hover:text-ink {sort === 'opr' ? 'text-accent' : ''}" onclick={() => (sort = 'opr')}>OPR{sort === 'opr' ? ' ▾' : ''}</button>
					</th>
					{#each season.components as c (c.key)}
						<th class="px-2 text-right" title="{c.label} OPR">
							<span class="2xl:hidden">{c.short}</span><span class="hidden 2xl:inline">{c.label}</span>
						</th>
					{/each}
					{#each ADV_METRICS as m, i (m.key)}
						<th class="px-2 text-right whitespace-nowrap {i === 0 ? 'border-l border-line pl-3' : ''}" title={m.title} aria-sort={sort === m.key ? 'descending' : undefined}>
							<button type="button" class="font-medium hover:text-ink {sort === m.key ? 'text-accent' : ''}" onclick={() => (sort = sort === m.key ? 'opr' : m.key)}>
								{m.label}{sort === m.key ? ' ▾' : ''}
							</button>
						</th>
					{/each}
					<th class="hidden px-2 text-right lg:table-cell" title="wins-losses-ties at that event">W-L-T</th>
					<th class="hidden px-2 text-right lg:table-cell" title="average alliance score at that event (no penalties)">avg</th>
					{#if mode === 'season'}
						<th class="hidden pr-5 pl-3 lg:table-cell">best event</th>
					{:else}
						<th class="pr-5 pl-2 text-right" title="qualification rank at the event">event rank</th>
					{/if}
				</tr>
			</thead>
			<tbody>
				{#each sorted as r (r.team)}
					{@const mine = r.team === highlight}
					{@const adv = advOf(r)}
					<tr
						data-team={r.team}
						class="scroll-mt-16 transition {mine ? 'bg-accent-soft' : 'hover:bg-surface-2'} [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl"
					>
						<td class="py-3 pl-5">
							<span class="font-display text-xl {mine ? 'text-accent' : ''}">{r.rank ?? '–'}</span>
						</td>
						<td class="w-[26%] max-w-0 min-w-44 px-2 py-3">
							<a href="/teams/{r.team}" class="flex min-w-0 items-baseline gap-2 hover:text-accent hover:underline">
								<span class="font-semibold">{r.team}</span>
								<span class="truncate">{r.name}</span>
							</a>
							<span class="block truncate text-xs text-muted">{r.location}</span>
						</td>
						<td class="px-2 py-3">
							<span class="flex items-center justify-end gap-2.5">
								<span class="hidden h-1.5 w-14 overflow-hidden rounded-full bg-surface-2 2xl:block" aria-hidden="true">
									<span class="block h-full rounded-full bg-accent" style:width={barWidth(r.stats?.oprNp)}></span>
								</span>
								<span class="w-12 text-right font-semibold">{num(r.stats?.oprNp)}</span>
							</span>
						</td>
						{#each season.components as c (c.key)}
							<td class="px-2 py-3 text-right text-muted">{num(r.stats?.opr[c.key])}</td>
						{/each}
						{#each ADV_METRICS as m, i (m.key)}
							<td class="px-2 py-3 text-right tabular-nums {sort === m.key ? 'font-semibold' : ''} {i === 0 ? 'border-l border-line pl-3' : ''}">{num(adv[m.key], m.digits)}</td>
						{/each}
						<td class="hidden px-2 py-3 text-right whitespace-nowrap text-muted lg:table-cell">{r.stats ? record(r.stats) : '–'}</td>
						<td class="hidden px-2 py-3 text-right text-muted lg:table-cell">{num(r.stats?.avgNp)}</td>
						{#if mode === 'season'}
							<td class="hidden max-w-0 py-3 pr-5 pl-3 lg:table-cell lg:w-[22%]">
								{#if r.event && r.peak}
									<!-- League lists: green = best OPR at the latest event, red = at an earlier one. -->
									<span class="group relative block">
										<a
											href="/events/{r.event.season}/{r.event.code}"
											aria-describedby="peak-{r.team}"
											class="flex items-center gap-1.5 text-xs font-medium hover:underline {r.peak.latest ? 'text-live' : 'text-red-al'}"
										>
											<span class="size-1.5 shrink-0 rounded-full bg-current" aria-hidden="true"></span>
											<span class="truncate">{r.event.name}</span>
										</a>
										<span
											id="peak-{r.team}"
											role="tooltip"
											class="pointer-events-none invisible absolute right-0 bottom-full z-20 mb-2 w-72 rounded-2xl bg-ink px-3 py-2 text-xs leading-snug font-normal whitespace-normal text-bg opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
										>
											{peakNote(r.event.name, r.peak)}
										</span>
									</span>
								{:else if r.event}
									<a
										href="/events/{r.event.season}/{r.event.code}"
										title={r.event.name}
										class="block truncate text-xs text-muted hover:text-accent hover:underline">{r.event.name}</a
									>
								{/if}
							</td>
						{:else}
							<td class="py-3 pr-5 pl-2 text-right text-muted">{r.eventRank ?? '–'}</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
		</div>

		<!-- Phones: compact row cards, with a sort picker in place of clickable headers -->
		<label class="flex items-center justify-end gap-2 px-3 pb-1 text-xs text-muted md:hidden">
			sort by
			<select bind:value={sort} class="h-9 rounded-full bg-surface-2 px-3 text-sm font-medium text-ink">
				{#each sortOptions as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
			</select>
		</label>
		<ul class="md:hidden">
			{#each sorted as r (r.team)}
				{@const mine = r.team === highlight}
				{@const adv = advOf(r)}
				<li data-team={r.team} class="scroll-mt-4 rounded-2xl {mine ? 'bg-accent-soft' : ''}">
					<a
						href="/teams/{r.team}"
						class="grid min-h-16 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-2xl px-3 py-2.5 transition {mine
							? ''
							: 'active:bg-surface-2'}"
					>
						<span class="font-display text-xl {mine ? 'text-accent' : ''}">{r.rank ?? '–'}</span>
						<span class="min-w-0">
							<span class="line-clamp-2 wrap-anywhere"><span class="font-semibold">{r.team}</span> {r.name}</span>
							<span class="block text-xs break-words text-muted">
								{[r.location, mode === 'event' && r.eventRank !== null ? `rank ${r.eventRank}` : '', r.stats ? record(r.stats) : 'no matches']
									.filter(Boolean)
									.join(' · ')}
							</span>
							{#if r.stats}
								<span class="mt-0.5 block text-xs text-muted">
									{#each season.components as c, i (c.key)}{i ? ' · ' : ''}{c.short}&nbsp;<span class="text-ink">{num(r.stats.opr[c.key])}</span>{/each}
								</span>
								<span class="mt-0.5 block text-xs text-muted">
									{#each ADV_METRICS as m, i (m.key)}{i ? ' · ' : ''}<span class="whitespace-nowrap {sort === m.key ? 'font-semibold text-accent' : ''}">{m.label}&nbsp;<span class={sort === m.key ? '' : 'text-ink'}>{num(adv[m.key], m.digits)}</span></span>{/each}
								</span>
							{/if}
						</span>
						<span class="shrink-0 text-right">
							<span class="block font-display text-2xl leading-7">{num(r.stats?.oprNp)}</span>
							<span class="block text-[11px] text-muted">OPR</span>
						</span>
					</a>
					<!-- The event links to its page, so it sits below the row link (links can't nest). -->
					{#if mode === 'season' && r.event && r.peak}
						<a
							href="/events/{r.event.season}/{r.event.code}"
							class="-mt-2 mb-1 line-clamp-2 block pr-3 pl-14 text-[11px] font-medium wrap-anywhere hover:underline {r.peak.latest ? 'text-live' : 'text-red-al'}"
							title={peakNote(r.event.name, r.peak)}
							><span class="mr-1 inline-block size-1.5 rounded-full bg-current align-middle" aria-hidden="true"></span>{r.event.name}<span
								class="sr-only">. {peakNote(r.event.name, r.peak)}</span
							></a
						>
					{:else if mode === 'season' && r.event}
						<a
							href="/events/{r.event.season}/{r.event.code}"
							class="-mt-2 mb-1 line-clamp-2 block pr-3 pl-14 text-[11px] text-muted wrap-anywhere hover:text-accent hover:underline">{r.event.name}</a
						>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
