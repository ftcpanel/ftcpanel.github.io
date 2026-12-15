<script lang="ts">
	import { num } from '#lib/format.ts';
	import type { SeasonInfo } from '#lib/seasons/index.ts';
	import type { TeamEventStats } from '#lib/types.ts';

	let {
		events,
		rpOpr,
		season
	}: {
		/** Events this season with results, oldest first. */
		events: { code: string; name: string; stats: TeamEventStats }[];
		/** RP OPR per event code, once the event's matches have loaded. */
		rpOpr: Map<string, number>;
		season: SeasonInfo;
	} = $props();

	const pct = (v: number) => `${Math.round(v * 100)}%`;
	const quals = $derived(events.reduce((n, e) => n + e.stats.played, 0));
	/** Season rate: every qual match counts once, so a long event weighs more than a short meet. */
	const rates = $derived(
		season.rps.map((rp) => ({
			...rp,
			season: quals ? events.reduce((s, e) => s + (e.stats.rpRate[rp.key] ?? 0) * e.stats.played, 0) / quals : 0,
			byEvent: events.map((e) => ({ code: e.code, name: e.name, rate: e.stats.rpRate[rp.key] ?? 0 }))
		}))
	);
	const fitted = $derived(events.filter((e) => Number.isFinite(rpOpr.get(e.code))).map((e) => ({ ...e, value: rpOpr.get(e.code)! })));
	const latest = $derived(fitted.at(-1));
	const best = $derived(fitted.reduce<(typeof fitted)[number] | undefined>((a, e) => (!a || e.value > a.value ? e : a), undefined));
</script>

<section class="card p-5 sm:p-6" aria-labelledby="rp-h">
	<h2 id="rp-h" class="text-lg font-semibold tracking-tight">ranking points</h2>
	<p class="text-sm text-muted">how often the team's alliance earned each bonus RP in quals this season ({quals} matches).</p>

	<div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
		{#each rates as r (r.key)}
			<div class="rounded-2xl bg-surface-2 p-4">
				<p class="text-xs text-muted">{r.label.charAt(0).toLowerCase() + r.label.slice(1)} RP</p>
				<p class="mt-0.5 font-display text-3xl tabular-nums">{pct(r.season)}</p>
				<span class="mt-2 block h-1.5 overflow-hidden rounded-full bg-line">
					<span class="block h-full rounded-full bg-accent" style:width={pct(r.season)}></span>
				</span>
				{#if r.byEvent.length > 1}
					<ul class="mt-2 space-y-0.5 text-xs text-muted">
						{#each r.byEvent as e (e.code)}
							<li class="flex justify-between gap-2"><span class="truncate">{e.name}</span><span class="tabular-nums">{pct(e.rate)}</span></li>
						{/each}
					</ul>
				{/if}
			</div>
		{/each}
	</div>

	<div class="mt-4 rounded-2xl bg-surface-2 p-4">
		<p class="text-xs text-muted" title="ranking points this team adds to its alliance per qual match (win/tie RP plus bonus RPs), fitted like OPR">
			RP OPR: ranking points the team adds to its alliance per qual match
		</p>
		{#if latest && best}
			<div class="mt-1 flex flex-wrap gap-x-8 gap-y-2">
				<p>
					<span class="font-display text-3xl tabular-nums">{num(latest.value, 2)}</span>
					<span class="block text-xs text-muted">latest · {latest.name}</span>
				</p>
				{#if best.code !== latest.code}
					<p>
						<span class="font-display text-3xl tabular-nums">{num(best.value, 2)}</span>
						<span class="block text-xs text-muted">best · {best.name}</span>
					</p>
				{/if}
			</div>
		{:else}
			<p class="mt-1 text-sm text-muted">calculating from the event matches…</p>
		{/if}
	</div>
</section>
