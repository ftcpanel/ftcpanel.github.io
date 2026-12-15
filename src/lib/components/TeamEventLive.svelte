<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import LiveDot from '#lib/components/LiveDot.svelte';
	import MyTeamAtEvent from '#lib/components/MyTeamAtEvent.svelte';
	import { dateRange, num } from '#lib/format.ts';
	import type { LiveEvent } from '#lib/live/liveEvent.svelte.ts';
	import { ADV_METRICS, blankAdv, type AdvValues } from '#lib/model/advanced.ts';
	import { seasonInfo } from '#lib/seasons/index.ts';
	import type { TeamEventStats } from '#lib/types.ts';

	let {
		team,
		event,
		feed,
		previous
	}: {
		team: number;
		/** The event the team is competing at right now. */
		event: { season: number; code: string; name: string; start: string; end: string };
		/** Live feed for `event`; null until acquired. */
		feed: LiveEvent | null;
		/** The team's earlier events this season with results, oldest first (advanced stats fitted from their matches). */
		previous: { name: string; start: string; stats: TeamEventStats; adv: AdvValues | null }[];
	} = $props();

	const eventPath = $derived(`/events/${event.season}/${event.code}`);
	const loaded = $derived(feed?.info != null);
	const row = $derived(feed?.rankings.find((r) => r.team === team) ?? null);
	const now = $derived(row?.stats ?? null);
	const nowAdv = $derived.by((): AdvValues => {
		const r = feed?.powerRatings.get(team);
		return { ...blankAdv(), ...(r ? { rpOpr: r.rpOpr, dpr: r.dpr, adjDpr: r.adjDpr, ccwm: r.ccwm } : {}), rs: now?.rs ?? NaN };
	});
	const last = $derived(previous.at(-1) ?? null);

	type Source = { stats: TeamEventStats; adv: AdvValues | null };
	type Metric = { label: string; title?: string; digits: number; lower: boolean; get: (s: Source) => number };
	const metrics = $derived<Metric[]>([
		{ label: 'total OPR', digits: 1, lower: false, get: (s) => s.stats.oprNp },
		...seasonInfo(event.season).components.map((c) => ({ label: c.label, digits: 1, lower: false, get: (s: Source) => s.stats.opr[c.key] ?? NaN })),
		{ label: 'avg score', digits: 1, lower: false, get: (s) => s.stats.avgNp },
		...ADV_METRICS.map((m) => ({
			label: m.label,
			title: m.title,
			digits: m.digits,
			lower: m.lower,
			get: (s: Source) => (m.key === 'rs' ? s.stats.rs : (s.adv?.[m.key] ?? NaN))
		}))
	]);
	/** Best value of a metric over all earlier events (only meaningful with 2+). */
	const bestBefore = (m: Metric) => {
		const vals = previous.map((p) => m.get(p)).filter((v) => Number.isFinite(v));
		return vals.length ? (m.lower ? Math.min(...vals) : Math.max(...vals)) : NaN;
	};
	const rows = $derived(
		metrics.map((m) => ({
			label: m.label,
			title: m.title,
			digits: m.digits,
			lower: m.lower,
			now: now ? m.get({ stats: now, adv: nowAdv }) : NaN,
			last: last ? m.get(last) : NaN,
			best: previous.length >= 2 ? bestBefore(m) : NaN
		}))
	);
	const shortDate = (d: string) =>
		new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
</script>

{#snippet delta(value: number, before: number, digits: number, lower: boolean)}
	{@const d = value - before}
	{@const eps = digits >= 2 ? 0.005 : 0.05}
	{@const good = lower ? d <= -eps : d >= eps}
	{@const bad = lower ? d >= eps : d <= -eps}
	{#if Number.isNaN(d)}
		<span class="block font-semibold text-muted">–</span>
	{:else}
		<span class="block font-semibold whitespace-nowrap {good ? 'text-live' : bad ? 'text-warn' : 'text-muted'}">
			{d >= eps ? '▲ +' : d <= -eps ? '▼ −' : '±'}{num(Math.abs(d), digits)}
		</span>
	{/if}
	<span class="block text-xs whitespace-nowrap text-muted">from {num(before, digits)}</span>
{/snippet}

<section class="space-y-3 sm:space-y-4" aria-label="at {event.name}">
	<a href={eventPath} class="card group flex items-center gap-4 p-5 transition hover:-translate-y-0.5 sm:p-6">
		<div class="min-w-0 flex-1">
			<p class="eyebrow flex items-center gap-2 text-live"><LiveDot /> competing now</p>
			<h2 class="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">at {event.name}</h2>
			<p class="text-sm text-muted">{dateRange(event.start, event.end)} · Event page</p>
		</div>
		<span class="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 transition group-hover:bg-ink group-hover:text-bg">
			<Icon name="arrow-up-right" class="size-5" />
		</span>
	</a>

	{#if !loaded || !feed}
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
			{#each { length: 3 } as _, i (i)}
				<div class="card h-32 animate-pulse {i === 1 ? 'col-span-2 sm:col-span-1' : ''}"></div>
			{/each}
		</div>
	{:else}
		{#if row}
			<MyTeamAtEvent {team} matches={feed.matches} rankings={feed.rankings} predictions={feed.predictions} power={feed.powerRatings} {eventPath} />
		{:else}
			<p class="card p-5 text-sm text-muted">{team} isn't on this event's team list.</p>
		{/if}

		<section class="card p-5 sm:p-6" aria-label="compared to before">
			<div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
				<h2 class="text-lg font-semibold tracking-tight">compared to before</h2>
				{#if last}
					<p class="text-sm text-muted">
						vs {last.name} ({shortDate(last.start)}){#if previous.length >= 2}&nbsp;and best of {previous.length} earlier events{/if}
					</p>
				{:else}
					<p class="text-sm text-muted">first event of the season</p>
				{/if}
			</div>
			<table class="w-full text-sm tabular-nums">
				<thead>
					<tr class="eyebrow text-muted">
						<th class="pb-2 text-left font-medium"><span class="sr-only">stat</span></th>
						<th class="pb-2 text-right font-medium">this event</th>
						{#if last}<th class="pb-2 pl-3 text-right font-medium">last event</th>{/if}
						{#if previous.length >= 2}<th class="pb-2 pl-3 text-right font-medium">season best</th>{/if}
					</tr>
				</thead>
				<tbody class="divide-y divide-line">
					{#each rows as r (r.label)}
						<tr>
							<th class="py-2.5 pr-2 text-left font-medium" title={r.title}>{r.label}</th>
							<td class="py-2.5 text-right font-display text-xl">{num(r.now, r.digits)}</td>
							{#if last}<td class="py-2.5 pl-3 text-right">{@render delta(r.now, r.last, r.digits, r.lower)}</td>{/if}
							{#if previous.length >= 2}<td class="py-2.5 pl-3 text-right">{@render delta(r.now, r.best, r.digits, r.lower)}</td>{/if}
						</tr>
					{/each}
				</tbody>
			</table>
			{#if now && Number.isNaN(now.oprNp)}
				<p class="mt-3 text-xs text-muted">OPR appears once FTC Scout publishes stats for this event.</p>
			{/if}
		</section>
	{/if}
</section>
