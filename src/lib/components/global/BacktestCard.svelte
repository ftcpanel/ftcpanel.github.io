<script lang="ts">
	import type { Backtest } from '#lib/api/stats.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import { accuracyByWeek, calibrationBars, shortDate } from '#lib/global/charts.ts';
	import TeamLinks from './TeamLinks.svelte';

	let { backtest: b, season }: { backtest: Backtest; season: number } = $props();

	const n = (v: number) => v.toLocaleString();
	const signed = (v: number) => `${v > 0 ? '+' : ''}${v}`;
	const skewWord = $derived(
		Math.abs(b.favorite.skew) < 1.5 ? 'about right' : b.favorite.skew > 0 ? 'overconfident' : 'underconfident'
	);
	const redSkew = $derived(b.red.actual == null ? null : Math.round((b.red.predicted - b.red.actual) * 10) / 10);
	const tiles = $derived([
		{ label: 'accuracy', value: b.accuracy != null ? `${b.accuracy}%` : '–', sub: `called ${n(b.called)} of ${n(b.matches)} decided matches` },
		{
			label: 'win/lose skew',
			value: `${signed(b.favorite.skew)} pts`,
			sub: `${skewWord}: favorites were given ${b.favorite.predicted}% and won ${b.favorite.actual}%`
		},
		{
			label: 'red/blue skew',
			value: redSkew == null ? '–' : `${signed(redSkew)} pts`,
			sub: `red was given ${b.red.predicted}% on average and won ${b.red.actual ?? '–'}%`
		},
		{
			label: 'score skew',
			value: `${signed(b.score.bias)} pts`,
			sub: `predicted minus actual per alliance · off by ${b.score.meanAbsError} on average`
		}
	]);
</script>

<section class="card p-5 sm:p-6" aria-labelledby="backtest-h">
	<h2 id="backtest-h" class="text-lg font-semibold tracking-tight">prediction backtest</h2>
	<p class="text-sm text-muted">
		every played match, predicted again by the event pages' model using only the matches before it at that event (and each
		team's previous event). {n(b.ties)} ties left out. brier score {b.brier} (lower is better, 0.25 is a coin flip).
	</p>

	<div class="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
		{#each tiles as tile (tile.label)}
			<div class="rounded-2xl bg-surface-2 px-3.5 py-3">
				<p class="text-xs text-muted">{tile.label}</p>
				<p class="mt-0.5 font-display text-2xl tabular-nums">{tile.value}</p>
				<p class="mt-0.5 text-xs text-muted">{tile.sub}</p>
			</div>
		{/each}
	</div>

	{#if b.slices?.length}
		<div class="mt-5">
			<h3 class="font-semibold">all matches vs experienced teams</h3>
			<p class="text-sm text-muted">
				"experienced" = every team on the field had already played {b.slices.find((s) => s.minMatches)?.minMatches ?? 5}+ matches this
				season (earlier events' quals plus this event so far).
			</p>
			<div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
				{#each b.slices as s (s.key)}
					<div class="rounded-2xl bg-surface-2 px-3.5 py-3">
						<p class="text-xs text-muted">{s.label}</p>
						<p class="mt-0.5 font-display text-2xl tabular-nums">{s.accuracy != null ? `${s.accuracy}%` : '–'}</p>
						<p class="mt-0.5 text-xs text-muted tabular-nums">
							called {n(s.called)} of {n(s.matches)} · brier {s.brier} · win/lose skew {signed(s.favorite.skew)} pts · score off by
							{s.score.meanAbsError}
						</p>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
		<div>
			<h3 class="font-semibold">is it too sure of itself?</h3>
			<p class="text-sm text-muted">how sure it was of the favorite vs how often the favorite won. matching bars mean well calibrated.</p>
			<div class="mt-2"><Chart option={(t) => calibrationBars(t, b.calibration)} height={240} label="predicted favorite chance vs actual favorite win rate, by bucket" /></div>
		</div>
		<div>
			<h3 class="font-semibold">accuracy by week</h3>
			<p class="text-sm text-muted">share of decided matches it called right.</p>
			<div class="mt-2"><Chart option={(t) => accuracyByWeek(t, b.byWeek)} height={240} label="prediction accuracy by week" /></div>
		</div>
	</div>

	<div class="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
		<div>
			<h3 class="font-semibold">by confidence and round</h3>
			<table class="mt-2 w-full text-sm">
				<tbody>
					{#each [...b.byConfidence.map((r) => ({ key: `${r.confidence} confidence`, r })), ...b.byLevel.map((r) => ({ key: r.level, r }))] as row (row.key)}
						<tr class="border-t border-line">
							<td class="py-2 pr-3">{row.key}</td>
							<td class="py-2 text-right text-muted tabular-nums">{n(row.r.called)} / {n(row.r.matches)}</td>
							<td class="w-16 py-2 text-right font-semibold tabular-nums">{row.r.accuracy != null ? `${row.r.accuracy}%` : '–'}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if b.upsets.length}
			<div>
				<h3 class="font-semibold">biggest upsets</h3>
				<ol class="mt-2 divide-y divide-line text-sm">
					{#each b.upsets.slice(0, 5) as u, i (i)}
						{@const winner = u.favorite === 'red' ? 'blue' : 'red'}
						<li class="flex items-baseline gap-2 py-2">
							<span class="w-5 text-muted tabular-nums">{i + 1}</span>
							<span class="min-w-0 flex-1">
								<span class={winner === 'red' ? 'text-red-al' : 'text-blue-al'}><TeamLinks teams={u[winner].teams} /></span>
								<span class="text-muted">beat</span>
								<span class={winner === 'red' ? 'text-blue-al' : 'text-red-al'}><TeamLinks teams={u[u.favorite].teams} /></span>
								<span class="tabular-nums">{u[winner].actual}–{u[u.favorite].actual}</span>
								<span class="block truncate text-xs text-muted">
									<a class="hover:text-accent hover:underline" href="/events/{season}/{u.event}">{u.eventName}</a>&nbsp;· {u.match} · {shortDate(u.date)}
								</span>
							</span>
							<span class="text-right text-xs text-muted"><span class="font-semibold text-ink tabular-nums">{u.chance}%</span><br />favorite</span>
						</li>
					{/each}
				</ol>
			</div>
		{/if}
	</div>
</section>
