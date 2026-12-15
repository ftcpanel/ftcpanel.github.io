<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createQuery } from '@tanstack/svelte-query';
	import { ratingsQueryOptions } from '#lib/api/ratings.ts';
	import Icon from '#lib/components/Icon.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { num } from '#lib/format.ts';
	import { acquireLiveEvent, type LiveEvent } from '#lib/live/liveEvent.svelte.ts';
	import { ADV_METRICS, type AdvKey } from '#lib/model/advanced.ts';
	import { allianceCount, draft, planPicks, replayLive, titleOdds, type LiveAction, type PickOption } from '#lib/model/allianceSelection.ts';
	import { predictMatchup, strengthOf } from '#lib/model/matchup.ts';
	import { isSupportedSeason, seasonInfo } from '#lib/seasons/index.ts';
	import { myTeam } from '#lib/stores/myTeam.svelte.ts';

	/** 2-robot alliances and the double-elim bracket started in 2023-24; older seasons picked 2 partners. */
	const FIRST_SEASON = 2023;

	const season = $derived(Number(page.params.season));
	const code = $derived((page.params.code ?? '').toUpperCase());
	const supported = $derived(isSupportedSeason(season));
	const info = $derived(supported ? seasonInfo(season) : null);

	let feed = $state<LiveEvent | null>(null);
	$effect(() => {
		if (!supported) return;
		const { feed: f, release } = acquireLiveEvent(season, code);
		feed = f;
		return release;
	});
	// Season-best advanced stats for teams that haven't played here yet (optional backend).
	const ratings = createQuery(() => ({ ...ratingsQueryOptions(season), enabled: supported }));

	const rows = $derived(feed?.rankings ?? []);
	const names = $derived(new Map(rows.map((r) => [r.team, r.name])));
	const teamList = $derived([...rows].sort((a, b) => a.team - b.team));
	const qualsPlayed = $derived((feed?.matches ?? []).some((m) => m.level === 'Quals' && m.played));

	const param = (k: string) => page.url.searchParams.get(k);
	const me = $derived.by(() => {
		const q = Number(param('team'));
		if (names.has(q)) return q;
		const mine = myTeam.current?.number;
		return mine && names.has(mine) ? mine : null;
	});
	/**
	 * Playoff-eligible teams (manual 13.7.2): once a qual schedule exists, only teams in it; registered
	 * teams that never show up don't count toward the bracket size and can't be picked.
	 */
	const eligible = $derived.by(() => {
		const quals = (feed?.matches ?? []).filter((m) => m.level === 'Quals');
		if (!quals.length) return rows.map((r) => r.team);
		const inSchedule = new Set(quals.flatMap((m) => [...m.red.teams, ...m.blue.teams].map((t) => t.number)));
		return rows.map((r) => r.team).filter((t) => inSchedule.has(t));
	});
	const autoCount = $derived(allianceCount(eligible.length));
	const count = $derived.by(() => {
		const n = Number(param('alliances'));
		return [2, 4, 6, 8].includes(n) ? (n as 2 | 4 | 6 | 8) : autoCount;
	});
	const fixedSeed = $derived.by(() => {
		const s = Number(param('seed'));
		return Number.isInteger(s) && s >= 1 && s <= count ? s : null;
	});

	function setParam(k: string, v: string | number | null) {
		const q = new URLSearchParams(page.url.search);
		if (v === null || v === '') q.delete(k);
		else q.set(k, String(v));
		// The board depends on seeding and alliance count, so a new count starts selection over.
		if (k === 'alliances') {
			q.delete('seed');
			q.delete('log');
		}
		void goto(`?${q}`, { replace: true, reset: false });
	}

	const strength = (t: number) => (feed ? strengthOf(feed.model, t).total : 0);
	/** Seeding: live rankings once quals start, else modeled strength (best guess at the final order). */
	const order = $derived.by(() => {
		if (!feed) return [];
		if (qualsPlayed) return eligible;
		return [...eligible].sort((a, b) => strength(b) - strength(a) || a - b);
	});

	// Live mode: picks and declines entered as they happen in the room, kept in the URL (?log=p123,d456)
	// so a refresh or a shared link keeps the board.
	const live = $derived(param('live') === '1');
	const actions = $derived.by((): LiveAction[] =>
		(param('log') ?? '')
			.split(',')
			.map((a) => ({ kind: a[0] === 'd' ? ('decline' as const) : ('pick' as const), team: Number(a.slice(1)) }))
			.filter((a) => Number.isInteger(a.team) && a.team > 0)
	);
	const room = $derived(live ? replayLive(order, count, actions) : null);
	function setLog(next: LiveAction[]) {
		setParam('log', next.map((a) => `${a.kind === 'pick' ? 'p' : 'd'}${a.team}`).join(',') || null);
	}
	const act = (kind: LiveAction['kind'], team: number) => room && setLog([...room.actions, { kind, team }]);
	let chosen = $state<number | ''>('');

	const winProb = (r: number[], b: number[]) => (feed ? predictMatchup(feed.model, r, b).pRed : 0.5);
	const draftBase = $derived({
		order,
		strength,
		count,
		seed: live ? null : fixedSeed,
		locked: room?.locked ?? [],
		declined: room?.declined ?? new Set<number>()
	});
	/** Another lead picked us: our alliance is set. */
	const pickedOnto = $derived(room && me !== null ? (room.formed.findIndex((a) => a[1] === me) + 1 || null) : null);
	const ready = $derived(Boolean(feed?.model.hasData) && order.length >= count * 2);
	const plan = $derived.by(() => {
		if (!ready || me === null || pickedOnto) return null;
		return planPicks({ ...draftBase, me }, winProb);
	});
	/** Projected alliances with nobody protected: the live board when we've been picked or no team is chosen. */
	const neutral = $derived(ready ? draft({ ...draftBase, me: null }, null) : null);
	const board = $derived(plan?.projected ?? neutral?.alliances ?? []);
	const pickedOdds = $derived(pickedOnto && neutral ? titleOdds(neutral.alliances, winProb)[pickedOnto - 1] : null);
	const myStrength = $derived(me === null ? 0 : strength(me));
	const bestAvailable = $derived(plan?.options.find((o) => o.goneTo === null) ?? null);
	const top = $derived(plan?.options[0]?.odds ?? 1);

	/** Advanced stats: this event's fit once the team has played here, else its season best. */
	function adv(team: number, key: AdvKey): { v: number; here: boolean } {
		const local = feed?.powerRatings.get(team);
		if (local && local.matches > 0) {
			const v = key === 'rs' ? (rows.find((r) => r.team === team)?.stats?.rs ?? NaN) : local[key];
			return { v, here: true };
		}
		return { v: ratings.data?.best(team, key)?.value ?? NaN, here: false };
	}
	const advCols = ADV_METRICS.filter((m) => m.key !== 'rs' && m.key !== 'rpOpr');
	const pctOf = (p: number) => (p > 0 && p < 0.0005 ? '<0.1%' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`);
	const label = (t: number) => `${t} ${names.get(t) ?? ''}`.trim();
	const sourceNote = (t: number) => {
		const s = feed ? strengthOf(feed.model, t) : null;
		if (!s) return '';
		return s.source === 'event' ? `${s.matches} matches here` : s.source === 'prior' ? 'from an earlier event' : 'no data: field average';
	};
</script>

<svelte:head><title>alliance picker · {code} · FTCPanel</title></svelte:head>

{#snippet status(o: PickOption)}
	{#if o.goneTo !== null}
		<span class="chip rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap text-muted" title="the greedy projection has alliance {o.goneTo} taking this team before your pick">
			likely gone · A{o.goneTo}
		</span>
	{:else}
		<span class="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-accent">likely there</span>
	{/if}
{/snippet}

<!-- Live mode: one tap records that the lead on the clock invited this team. -->
{#snippet quick(team: number)}
	{#if room?.onClock != null && room.pickable.includes(team)}
		<span class="inline-flex gap-1">
			<button type="button" onclick={() => act('pick', team)} class="h-8 rounded-full bg-ink px-3 text-xs font-medium whitespace-nowrap text-bg" title="alliance {room.formed.length + 1} invited this team and they accepted">
				{room.onClock === me ? 'pick' : `to A${room.formed.length + 1}`}
			</button>
			<button type="button" onclick={() => act('decline', team)} class="chip h-8 rounded-full px-3 text-xs font-medium whitespace-nowrap" title="this team declined an invitation">declined</button>
		</span>
	{/if}
{/snippet}

{#snippet oddsBar(p: number)}
	<span class="flex items-center justify-end gap-2.5">
		<span class="hidden h-1.5 w-16 overflow-hidden rounded-full bg-surface-2 sm:block">
			<span class="block h-full rounded-full bg-accent" style:width="{Math.max(2, (p / top) * 100)}%"></span>
		</span>
		<span class="w-12 text-right font-semibold">{pctOf(p)}</span>
	</span>
{/snippet}

<div class="w-full px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	{#if !supported || !info}
		<p class="card p-6 text-sm">season {page.params.season} isn't supported yet.</p>
	{:else if feed}
		<section class="hero relative text-ink">
			<div class="flex items-center gap-3">
				<a href="/events/{season}/{code}" class="chip grid size-11 shrink-0 place-items-center rounded-full" aria-label="back to event">
					<Icon name="back" class="size-5" />
				</a>
				<div class="min-w-0">
					<h1 class="font-display text-3xl leading-tight">alliance picker</h1>
					<p class="text-sm text-ink/75 sm:truncate">{feed.info?.name ?? code}</p>
				</div>
			</div>

			{#if season >= FIRST_SEASON && rows.length}
				<Segmented
					bind:value={() => (live ? 'live' : 'plan'), (v) => setParam('live', v === 'live' ? '1' : null)}
					options={[
						{ value: 'plan', label: 'plan ahead' },
						{ value: 'live', label: 'live selection' }
					]}
					class="mt-6 sm:max-w-sm"
				/>
				<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,22rem)_minmax(0,12rem)_minmax(0,18rem)]">
					<label class="relative block min-w-0">
						<span class="mb-1 block px-2 text-xs text-ink/75">picking for</span>
						<select
							value={me ?? ''}
							onchange={(e) => setParam('team', e.currentTarget.value)}
							class="chip h-12 w-full min-w-0 appearance-none truncate rounded-full pr-9 pl-4 text-sm font-semibold text-ink"
						>
							{#if me === null}<option value="" disabled>choose a team</option>{/if}
							{#each teamList as t (t.team)}
								<option value={t.team}>{t.team} {t.name}</option>
							{/each}
						</select>
						<Icon name="chevron" class="pointer-events-none absolute right-3.5 bottom-4 size-4 text-ink/70" />
					</label>
					{#if !live}
					<label class="relative block min-w-0">
						<span class="mb-1 block px-2 text-xs text-ink/75">your seed</span>
						<select
							value={fixedSeed ?? ''}
							onchange={(e) => setParam('seed', e.currentTarget.value)}
							class="chip h-12 w-full min-w-0 appearance-none rounded-full pr-9 pl-4 text-sm font-semibold text-ink"
						>
							<option value="">projected{plan && fixedSeed === null ? ` (A${plan.mySeed})` : ''}</option>
							{#each Array.from({ length: count }, (_, i) => i + 1) as s (s)}
								<option value={s}>alliance {s}</option>
							{/each}
						</select>
						<Icon name="chevron" class="pointer-events-none absolute right-3.5 bottom-4 size-4 text-ink/70" />
					</label>
					{/if}
					<div class="min-w-0 {live ? '' : 'sm:col-span-2 lg:col-span-1'}">
						<span class="mb-1 block px-2 text-xs text-ink/75">alliances{count === autoCount ? '' : ` (event size says ${autoCount})`}</span>
						<Segmented
							bind:value={() => String(count) as '2' | '4' | '6' | '8', (v) => setParam('alliances', Number(v) === autoCount ? null : v)}
							options={[2, 4, 6, 8].map((n) => ({ value: String(n) as '2' | '4' | '6' | '8', label: String(n) }))}
						/>
					</div>
				</div>
			{/if}

			{#if pickedOnto && me !== null && room}
				<div class="mt-8">
					<p class="text-ink/80">you're on alliance {pickedOnto}</p>
					<p class="mt-1 font-display text-5xl leading-none sm:text-6xl">{room.formed[pickedOnto - 1].join(' + ')}</p>
					<p class="mt-2 text-ink/80">{pickedOdds === null ? '' : `${pctOf(pickedOdds)} to win the event with the rest projected`}</p>
				</div>
			{:else if plan?.done && me !== null}
				<div class="mt-8">
					<p class="text-ink/80">your alliance (alliance {plan.mySeed})</p>
					<p class="mt-1 font-display text-5xl leading-none sm:text-6xl">{plan.projected[plan.mySeed - 1].join(' + ')}</p>
					<p class="mt-2 text-ink/80">{pctOf(plan.odds)} to win the event with the rest projected</p>
				</div>
			{:else if plan && me !== null}
				{@const best = plan.options[0]}
				<div class="mt-8 grid gap-6 sm:grid-cols-2 lg:max-w-4xl">
					<div>
						<p class="text-ink/80">{live && room?.onClock === me ? "you're on the clock: pick" : "best pick if they're there"}</p>
						<p class="mt-1 font-display text-5xl leading-none sm:text-6xl">{best?.team ?? '–'}</p>
						<p class="mt-2 truncate text-ink/80">{best ? `${names.get(best.team)} · ${pctOf(best.odds)} to win the event` : ''}</p>
					</div>
					{#if bestAvailable && bestAvailable !== best}
						<div>
							<p class="text-ink/80">best pick likely still there</p>
							<p class="mt-1 font-display text-5xl leading-none sm:text-6xl">{bestAvailable.team}</p>
							<p class="mt-2 truncate text-ink/80">{names.get(bestAvailable.team)} · {pctOf(bestAvailable.odds)} to win the event</p>
						</div>
					{/if}
				</div>
				<p class="mt-6 max-w-3xl text-sm text-ink/80">
					{#if live && room?.onClock === me}
						alliance {plan.mySeed} is yours. everyone still listed is available.
					{:else if fixedSeed !== null && !live}
						{label(me)} as the alliance {plan.mySeed} lead.
					{:else if plan.naturalLead}
						{label(me)} projects to lead alliance {plan.mySeed} of {plan.count}.
					{:else}
						{label(me)} doesn't project to lead an alliance, so this shows it leading the last one (alliance {plan.mySeed}).
					{/if}
					{#if !qualsPlayed}seeds are a guess from team strength until quals start.{:else if (feed.matches ?? []).some((m) => m.level === 'Quals' && !m.played)}seeds use the current rankings and will shift as quals finish.{/if}
					{#if feed.playoffs && !live}alliances here are already set; this is the pre-selection projection.{/if}
				</p>
			{/if}
		</section>

		<div class="mt-8">
			{#if season < FIRST_SEASON}
				<p class="card p-6 text-sm">the alliance picker covers 2-team alliances and double-elim playoffs, which started in the {FIRST_SEASON} season.</p>
			{:else if feed.status === 'loading' && !feed.info}
				<div class="card h-64 animate-pulse"></div>
			{:else if feed.status === 'error' && !feed.info}
				<p class="card p-6 text-sm text-red-al">couldn't load this event: {feed.error}</p>
			{:else if me === null && !live}
				<p class="card p-6 text-sm">choose a team above to see its best partners. set <a href="/settings" class="text-accent underline">your team</a> to have it picked here automatically.</p>
			{:else if !feed.model.hasData}
				<p class="card p-6 text-sm">no matches here yet and no earlier-event stats for these teams, so there's nothing to rank partners by.</p>
			{:else if !ready || (me !== null && !pickedOnto && !plan)}
				<p class="card p-6 text-sm">not enough teams for {count} alliances. try fewer alliances above.</p>
			{:else}
				{#if live && room}
					{@const clockSeed = room.formed.length + 1}
					<section class="card mb-6 p-5" aria-label="live selection">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<div>
								<h2 class="text-lg font-semibold tracking-tight">live selection</h2>
								<p class="text-sm text-muted" aria-live="polite">
									{#if room.onClock === null}
										selection's done.
									{:else if room.onClock === me}
										<span class="font-semibold text-accent">you're on the clock</span> for alliance {clockSeed}.
									{:else}
										alliance {clockSeed} is picking: <span class="font-semibold text-ink">{label(room.onClock)}</span>
									{/if}
								</p>
							</div>
							<div class="flex gap-2">
								<button type="button" class="chip h-10 rounded-full px-4 text-sm font-medium disabled:opacity-40" disabled={!room.actions.length} onclick={() => setLog(room.actions.slice(0, -1))}>undo</button>
								<button type="button" class="chip h-10 rounded-full px-4 text-sm font-medium disabled:opacity-40" disabled={!room.actions.length} onclick={() => setLog([])}>reset</button>
							</div>
						</div>

						{#if room.onClock !== null}
							<div class="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
								<label class="relative col-span-2 block min-w-0 sm:col-span-1">
									<span class="sr-only">team alliance {clockSeed} invited</span>
									<select bind:value={chosen} class="h-12 w-full min-w-0 appearance-none truncate rounded-full bg-surface-2 pr-9 pl-4 text-sm font-semibold text-ink">
										<option value="">who did they invite?</option>
										<!-- By number: that's what gets called out in the room. -->
										{#each [...room.pickable].sort((a, b) => a - b) as t (t)}
											<option value={t}>{label(t)}</option>
										{/each}
									</select>
									<Icon name="chevron" class="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted" />
								</label>
								<button
									type="button"
									disabled={chosen === ''}
									onclick={() => {
										if (chosen !== '') act('pick', chosen);
										chosen = '';
									}}
									class="h-12 rounded-full bg-ink px-5 text-sm font-medium text-bg disabled:opacity-40"
								>accepted</button>
								<button
									type="button"
									disabled={chosen === ''}
									onclick={() => {
										if (chosen !== '') act('decline', chosen);
										chosen = '';
									}}
									class="chip h-12 rounded-full px-5 text-sm font-medium disabled:opacity-40"
								>declined</button>
							</div>
						{/if}

						<ol class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
							{#each Array.from({ length: count }, (_, i) => i) as i (i)}
								{@const real = room.formed[i]}
								{@const a = real ?? board[i] ?? []}
								{@const clock = !real && i === room.formed.length}
								<li class="rounded-2xl p-3 text-sm {clock ? 'bg-accent-soft ring-2 ring-accent' : real ? 'bg-surface-2' : 'border border-dashed border-line'}">
									<span class="flex items-baseline justify-between text-xs text-muted">
										<span>alliance {i + 1}</span>
										<span>{real ? 'set' : clock ? 'on the clock' : 'projected'}</span>
									</span>
									{#each a as t, j (t)}
										<span class="block truncate {t === me ? 'text-accent' : !real && (j > 0 || !clock) ? 'text-ink/60' : ''}">
											<span class="font-semibold">{t}</span> {names.get(t)}
										</span>
									{/each}
								</li>
							{/each}
						</ol>
						{#if room.declined.size}
							<p class="mt-3 text-xs text-muted">declined (can't be picked): {[...room.declined].map(label).join(', ')}</p>
						{/if}
					</section>
				{/if}

				{#if plan && !plan.done}
				<!-- md+: table -->
				<div class="card hidden overflow-hidden p-2 md:block">
					<div class="flex items-baseline justify-between px-4 pt-3 pb-1">
						<h2 class="text-lg font-semibold tracking-tight">pick list</h2>
						<p class="text-xs text-muted">ranked by your odds to win the event with each partner · <a href="#how" class="text-accent hover:underline">how this works</a></p>
					</div>
					<div class="overflow-x-auto">
						<table class="w-full text-sm">
							<thead class="text-left text-xs font-medium text-muted">
								<tr>
									<th class="py-2 pr-1 pl-5 font-medium">#</th>
									<th class="px-2 py-2 font-medium">team</th>
									<th class="px-2 py-2 text-right font-medium" title="your odds to win the event if you pick this team">win event</th>
									<th class="px-2 py-2 text-right font-medium" title="projected alliance score with this partner (no penalties)">alliance</th>
									<th class="px-2 py-2 text-right font-medium" title="partner's modeled points per match (no penalties)">OPR</th>
									{#each info.components as c (c.key)}
										<th class="px-2 py-2 text-right font-medium" title="{c.label} OPR">{c.short}</th>
									{/each}
									{#each advCols as m (m.key)}
										<th class="px-2 py-2 text-right font-medium" title={m.title}>{m.label}</th>
									{/each}
									<th class="px-2 py-2 pr-4 font-medium">at your pick</th>
								</tr>
							</thead>
							<tbody>
								{#each plan.options as o, i (o.team)}
									{@const s = strengthOf(feed.model, o.team)}
									<tr class="transition hover:bg-surface-2 [&>td:first-child]:rounded-l-2xl [&>td:last-child]:rounded-r-2xl {o.goneTo !== null ? 'text-ink/70' : ''}">
										<td class="w-12 py-3 pr-1 pl-5"><span class="font-display text-xl">{i + 1}</span></td>
										<td class="max-w-64 px-2 py-3">
											<a href="/teams/{o.team}" class="flex min-w-0 items-baseline gap-2 hover:text-accent hover:underline">
												<span class="font-semibold">{o.team}</span>
												<span class="truncate">{names.get(o.team)}</span>
											</a>
											<span class="block truncate text-xs text-muted">{sourceNote(o.team)}</span>
										</td>
										<td class="px-2 py-3">{@render oddsBar(o.odds)}</td>
										<td class="px-2 py-3 text-right text-muted">{num(myStrength + s.total)}</td>
										<td class="px-2 py-3 text-right font-semibold">{num(s.total)}</td>
										{#each info.components as c (c.key)}
											<td class="px-2 py-3 text-right text-muted">{num(s.components[c.key])}</td>
										{/each}
										{#each advCols as m (m.key)}
											{@const a = adv(o.team, m.key)}
											<td class="px-2 py-3 text-right text-muted" title={Number.isFinite(a.v) ? (a.here ? 'this event' : 'season best') : undefined}>
												{num(a.v, m.digits)}{#if Number.isFinite(a.v) && !a.here}<sup class="ml-0.5">s</sup>{/if}
											</td>
										{/each}
										<td class="px-2 py-3 pr-4"><span class="flex items-center gap-2">{@render status(o)}{#if live}{@render quick(o.team)}{/if}</span></td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>

				<!-- Phones: cards -->
				<div class="md:hidden">
					<h2 class="mb-2 px-2 text-lg font-semibold tracking-tight">pick list</h2>
					<ul class="card overflow-hidden p-2">
						{#each plan.options as o, i (o.team)}
							{@const s = strengthOf(feed.model, o.team)}
							<li class="rounded-2xl px-3 py-3 {o.goneTo !== null ? 'text-ink/70' : ''}">
								<div class="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2">
									<span class="font-display text-xl">{i + 1}</span>
									<a href="/teams/{o.team}" class="min-w-0">
										<span class="line-clamp-2 wrap-anywhere"><span class="font-semibold">{o.team}</span> {names.get(o.team)}</span>
										<span class="block text-xs text-muted">OPR {num(s.total)} · {sourceNote(o.team)}</span>
									</a>
									<span class="text-right">
										<span class="block font-semibold">{pctOf(o.odds)}</span>
										<span class="block text-xs text-muted">win event</span>
									</span>
								</div>
								<div class="mt-2 flex flex-wrap items-center gap-1.5 pl-10 text-xs text-muted">
									{@render status(o)}{#if live}{@render quick(o.team)}{/if}
									{#each info.components as c (c.key)}
										<span class="rounded-full bg-surface-2 px-2 py-0.5">{c.short} {num(s.components[c.key])}</span>
									{/each}
									{#each advCols as m (m.key)}
										{@const a = adv(o.team, m.key)}
										{#if Number.isFinite(a.v)}
											<span class="rounded-full bg-surface-2 px-2 py-0.5" title={a.here ? 'this event' : 'season best'}>{m.label} {num(a.v, m.digits)}{a.here ? '' : 's'}</span>
										{/if}
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</div>

				{/if}

				{#if plan && !plan.done && !live && plan.ahead.length}
					<section class="card mt-6 p-5" aria-label="picking ahead of you">
						<h2 class="text-lg font-semibold tracking-tight">picking ahead of you</h2>
						<p class="mt-1 text-xs text-muted">each lead takes the strongest team left in this projection</p>
						<ol class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
							{#each plan.ahead as a, i (i)}
								<li class="rounded-2xl bg-surface-2 p-3 text-sm">
									<span class="text-xs text-muted">alliance {i + 1}</span>
									{#each a as t (t)}
										<span class="block truncate"><span class="font-semibold">{t}</span> {names.get(t)}</span>
									{/each}
								</li>
							{/each}
						</ol>
					</section>
				{/if}
			{/if}
		</div>

		<p id="how" class="mt-6 max-w-4xl px-2 text-xs text-ink/75">
			how this works: team strength is the matchup model's OPR per scoring phase, fitted live on this event's matches and blended
			with each team's earlier-event stats (for league tournaments that's their league meets, whichever session they played in).
			for each possible partner, the leads ahead of you take the strongest team left (skipping that partner), you take the
			partner, and the leads after you take the strongest left. then every path through the {count === 2 ? 'best-of-3 finals' : `${count}-alliance double-elim bracket`}
			is added up, each match won with the model's win probability, to get your odds of winning the event. "likely gone" means
			a lead ahead of you takes that team when everyone picks greedily. OPR adds up, so it can't tell when two robots fight over the
			same part of the field; the phase columns help spot that. DPR, adj DPR and CWM are from this event once a team has played
			here, else their season best (marked s). live selection: record each invitation as it happens (it's saved in the link, so a
			refresh keeps it). accepted picks lock in, leads move up when a lead is picked, declined teams can't be picked again, and the
			pick list re-ranks from what's actually left.
		</p>
	{/if}
</div>
