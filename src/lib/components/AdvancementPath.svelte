<script lang="ts">
	// "Advancing": how a team moves up from its league/qualifiers to its Regional Championship and on
	// to the FIRST Championship or a Premier Event, which of its events count, how advancement points
	// work, and a flow graph of how many of the region's teams reached each level.
	import { createQueries } from '@tanstack/svelte-query';
	import { query } from '#lib/api/client.ts';
	import type { RegionOption } from '#lib/api/gql/graphql.ts';
	import { AdvancementFlowQuery } from '#lib/api/queries.ts';
	import Chart from '#lib/charts/Chart.svelte';
	import { baseOption } from '#lib/charts/theme.ts';
	import {
		advancementFlow,
		ELIGIBLE_ENTRY_EVENTS,
		entryEvents,
		levelOf,
		MANUAL_URL,
		MANUAL_VERSION,
		seasonLabel,
		type Flow,
		type FlowEvent,
		type Level,
		type PendingReason,
		pendingAdvancement
	} from '#lib/model/advancement.ts';
	import { shortDate } from '#lib/global/charts.ts';
	import { homeRegion, regionName } from '#lib/regions.ts';
	import { CURRENT_SEASON } from '#lib/seasons/index.ts';
	import Segmented from './Segmented.svelte';

	interface TeamEvent {
		code: string;
		name: string;
		type: string;
		start: string;
		finished: boolean;
		ongoing: boolean;
		regionCode?: string | null;
		leagueCode?: string | null;
	}

	let { team, events }: { team: number; events: TeamEvent[] } = $props();

	const region = $derived(homeRegion(events));
	const regionLabel = $derived(region ? regionName(region) : null);
	const myLeague = $derived(events.find((e) => e.leagueCode && levelOf(e.type) !== null)?.leagueCode ?? null);

	const seasons = [CURRENT_SEASON, CURRENT_SEASON - 1];
	const flows = createQueries(() => ({
		queries: seasons.map((season) => ({
			queryKey: ['advancementFlow', season, region],
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				query(AdvancementFlowQuery, { season, region: region as RegionOption }, signal),
			enabled: region !== null,
			// A finished season never changes; this season's registrations do.
			staleTime: season < CURRENT_SEASON ? Infinity : 10 * 60_000
		}))
	}));

	function toFlow(i: number): { flow: Flow; regionEvents: FlowEvent[] } | null {
		const data = flows[i]?.data;
		if (!data) return null;
		const regionEvents: FlowEvent[] = data.region.map((e) => ({ ...e, teams: e.teams.map((t) => t.teamNumber) }));
		const numbers = (list: { teams: { teamNumber: number }[] }[]) => list.flatMap((e) => e.teams.map((t) => t.teamNumber));
		return { flow: advancementFlow(regionEvents, numbers(data.worlds), numbers(data.premier), myLeague), regionEvents };
	}
	const byseason = $derived(seasons.map((_, i) => toFlow(i)));

	// Last season is complete, so it's the default view until this season's championship has teams.
	let picked = $state<number | null>(null);
	const shownSeason = $derived(
		picked ?? ((byseason[0]?.flow.nodes.find((n) => n.id === 'rcmp')?.teams ?? 0) > 0 ? seasons[0] : seasons[1])
	);
	const shownIndex = $derived(seasons.indexOf(shownSeason));
	const shown = $derived(byseason[shownIndex]);
	const shownQuery = $derived(flows[shownIndex]);

	/** Which optional levels this region runs (this season, else last season). */
	const regionEvents = $derived(byseason[0]?.regionEvents.length ? byseason[0].regionEvents : (byseason[1]?.regionEvents ?? []));
	const has = (level: Level, type?: string) =>
		regionEvents.some((e) => levelOf(e.type) === level && (!type || e.type === type));
	const rcmpName = $derived(regionEvents.filter((e) => levelOf(e.type) === 'rcmp').map((e) => e.name)[0] ?? 'regional championship');

	const entries = $derived(entryEvents(events, region));
	const eligibleCount = $derived(entries.filter((e) => e.eligible).length);
	const at = (level: Level) => events.filter((e) => levelOf(e.type) === level);
	const statusOf = (e: TeamEvent) => (e.finished ? 'played' : e.ongoing ? 'playing now' : 'registered');

	interface Step {
		key: string;
		title: string;
		body: string;
		events: TeamEvent[];
	}
	const steps = $derived.by((): Step[] => {
		const out: Step[] = [];
		if (myLeague || has('league')) {
			out.push({
				key: 'league',
				title: 'league meets',
				body: myLeague
					? "meets don't advance anyone by themselves: your top 10 meet matches count toward your League Tournament ranking."
					: 'leagues in this region play meets, then a League Tournament. your top 10 meet matches count toward the tournament ranking.',
				events: at('league')
			});
		}
		const entryTitle = has('entry', 'LeagueTournament') && has('entry', 'Qualifier')
			? 'league or qualifying tournaments'
			: has('entry', 'Qualifier')
				? 'qualifying tournaments'
				: 'league tournament';
		out.push({
			key: 'entry',
			title: entryTitle,
			body: `your first ${ELIGIBLE_ENTRY_EVENTS} of these in ${regionLabel ?? 'your home region'} can advance you. the top teams by advancement points that haven't already advanced take the event's slots.`,
			events: []
		});
		if (has('sqt') || at('sqt').length) {
			out.push({
				key: 'sqt',
				title: 'super qualifier',
				body: 'an extra level in larger regions: teams advance here from League and Qualifying Tournaments, then on to the championship. a team plays only one.',
				events: at('sqt')
			});
		}
		out.push({
			key: 'rcmp',
			title: rcmpName,
			body: `${regionLabel ?? 'the region'}'s championship. the local Program Delivery Partner sets how many teams advance to it from each event.`,
			events: at('rcmp')
		});
		out.push({
			key: 'next',
			title: 'FIRST Championship or a Premier Event',
			body: 'FIRST HQ gives each region its slots (published on FTC-Events from early December). a team can advance to only one of them.',
			events: [...at('worlds'), ...at('premier')]
		});
		return out;
	});

	const groupLabel = (id: string) => shown?.flow.nodes.find((n) => n.id === id)?.label ?? id;
	const nodeTeams = (id: string) => shown?.flow.nodes.find((n) => n.id === id)?.teams ?? 0;
	const GROUP_ORDER = ['my-league', 'leagues', 'qualifiers'];
	const groups = $derived(
		Object.entries(shown?.flow.reached ?? {}).sort((a, b) => GROUP_ORDER.indexOf(a[0]) - GROUP_ORDER.indexOf(b[0]))
	);

	/** Phones: one bar per level (a Sankey's labels don't fit), the team's league highlighted. */
	const funnel = $derived.by(() => {
		const flow = shown?.flow;
		if (!flow) return [];
		const mine = flow.reached['my-league'];
		const rows: { label: string; teams: number; mine: number }[] = [
			{ label: 'played league or qualifying events', teams: flow.entrants, mine: mine?.start ?? 0 }
		];
		if (nodeTeams('sqt')) rows.push({ label: 'super qualifiers', teams: nodeTeams('sqt'), mine: mine?.sqt ?? 0 });
		rows.push({ label: groupLabel('rcmp'), teams: nodeTeams('rcmp'), mine: mine?.rcmp ?? 0 });
		rows.push({ label: 'FIRST Championship', teams: nodeTeams('worlds'), mine: mine?.worlds ?? 0 });
		rows.push({ label: 'premier events', teams: nodeTeams('premier'), mine: mine?.premier ?? 0 });
		return rows;
	});
	const offersQualifiers = $derived(has('entry', 'Qualifier'));

	// Zeros this season usually mean "not decided or not published yet", not a dead end.
	const today = new Date().toLocaleDateString('en-CA');
	const pending = $derived<PendingReason[]>(
		shownSeason === CURRENT_SEASON && shown ? pendingAdvancement(shown.regionEvents, shown.flow, myLeague, today) : []
	);
	function pendingText(p: PendingReason): string {
		const on = (e: FlowEvent) => `${e.name} on ${shortDate(e.start)}`;
		switch (p.kind) {
			case 'entry-upcoming':
				if (p.group === 'my-league') return `${groupLabel(p.group)} hasn't played its league tournament yet, so no one from it has advanced. it's decided at ${on(p.next)}.`;
				if (p.group === 'qualifiers') return `qualifying tournaments here haven't been played yet. the first is ${on(p.next)}.`;
				return `${
					p.left === p.total
						? p.total === 1
							? "the other league tournament here hasn't"
							: `none of the ${p.total} other league tournaments here have`
						: `${p.left} of the ${p.total} other league tournaments here haven't`
				} been played yet, so those leagues show no one advancing. next up: ${on(p.next)}.`;
			case 'entry-unpublished':
				return `${groupLabel(p.group)} shows 0 advancing because advancement hasn't been published yet. ${p.lastPlayed.name} was played ${shortDate(p.lastPlayed.start)}, but none of its teams are on ${p.rcmp ? `${p.rcmp.name}'s` : 'the championship'} team list. advancing teams usually show up once they register for the championship, often within a couple of weeks${p.rcmp ? ` and before it starts on ${shortDate(p.rcmp.start)}` : ''}.`;
			case 'rcmp-upcoming':
				return `FIRST Championship and Premier spots are handed out at ${on(p.rcmp)}, so nobody shows there yet.`;
			case 'rcmp-unpublished':
				return `FIRST Championship and Premier invitations usually go out about a week after ${p.rcmp.name} (played ${shortDate(p.rcmp.start)}), so those counts fill in after that.`;
		}
	}
</script>

{#snippet pendingNotes()}
	<div class="mt-4 rounded-2xl bg-warn/10 p-3 text-sm sm:p-4" role="note">
		<p class="flex items-center gap-2 font-semibold text-warn"><span aria-hidden="true">⚠</span> advancement isn't all published yet</p>
		<ul class="mt-1.5 list-disc space-y-1 pl-5 text-ink/85">
			{#each pending as p, i (i)}<li>{pendingText(p)}</li>{/each}
		</ul>
	</div>
{/snippet}

<section class="card p-5 sm:p-6" aria-labelledby="advance-h">
	<h2 id="advance-h" class="text-lg font-semibold tracking-tight">advancing</h2>
	<p class="text-sm text-muted">
		{#if regionLabel}home region: {regionLabel} (from {team}'s events).{:else}home region unknown until {team} is registered for an event.{/if}
		teams can only advance from events in their home region.
	</p>

	<!-- The path, with this team's status at each level -->
	<ol class="mt-5 space-y-2">
		{#each steps as step, i (step.key)}
			<li class="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 rounded-2xl bg-surface-2 p-3 sm:p-4">
				<span class="grid size-8 place-items-center rounded-full bg-surface font-display text-lg">{i + 1}</span>
				<div class="min-w-0">
					<p class="font-semibold">{step.title}</p>
					<p class="mt-0.5 text-sm text-muted">{step.body}</p>
					{#if step.key === 'entry'}
						{#if entries.length}
							<ul class="mt-2 space-y-1 text-sm">
								{#each entries as e (e.event.code)}
									<li class="flex flex-wrap items-baseline justify-between gap-x-3">
										<a class="min-w-0 hover:text-accent hover:underline" href="/events/{CURRENT_SEASON}/{e.event.code}">{e.event.name}</a>
										<span class="shrink-0 text-xs font-medium {e.eligible ? 'text-accent' : 'text-muted'}">
											{e.eligible ? `can advance · ${statusOf(e.event)}` : e.reason === 'out-of-region' ? 'out of region: not eligible' : `not eligible: after your first ${ELIGIBLE_ENTRY_EVENTS}`}
										</span>
									</li>
								{/each}
							</ul>
							<p class="mt-2 text-xs text-muted">
								{#if offersQualifiers}
									{Math.max(0, ELIGIBLE_ENTRY_EVENTS - eligibleCount)} of {ELIGIBLE_ENTRY_EVENTS} chances left to register for.
								{:else}
									teams play one League Tournament per season.
								{/if}
							</p>
						{:else}
							<p class="mt-2 text-xs text-muted">not registered for one yet this season.</p>
						{/if}
					{:else if step.events.length}
						<ul class="mt-2 space-y-1 text-sm">
							{#each step.events as e (e.code)}
								<li class="flex flex-wrap items-baseline justify-between gap-x-3">
									<a class="min-w-0 hover:text-accent hover:underline" href="/events/{CURRENT_SEASON}/{e.code}">{e.name}</a>
									<span class="shrink-0 text-xs font-medium text-accent">{statusOf(e)}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</li>
		{/each}
	</ol>

	<details class="mt-4 rounded-2xl bg-surface-2 p-3 sm:p-4">
		<summary class="cursor-pointer font-semibold">how advancement points work</summary>
		<p class="mt-2 text-sm">
			at each event, teams are ranked by advancement points. the top teams not already advanced take that event's slots.
		</p>
		<div class="mt-3 overflow-x-auto">
			<table class="w-full text-sm">
				<tbody>
					<tr class="border-t border-line"><td class="py-2 pr-3 align-top font-medium">qualification rank</td><td class="py-2">2 to 16 by rank, on a bell curve (at a 28-team event: 1st gets 16, 12th–14th get 10, 28th gets 4)</td></tr>
					<tr class="border-t border-line"><td class="py-2 pr-3 align-top font-medium">alliance selection</td><td class="py-2">21 − alliance number for captains; 21 − pick position for picked teams (the 3rd captain and the 3rd pick both get 18)</td></tr>
					<tr class="border-t border-line"><td class="py-2 pr-3 align-top font-medium">playoffs</td><td class="py-2">40 winners · 20 finalists · 10 third · 5 fourth</td></tr>
					<tr class="border-t border-line"><td class="py-2 pr-3 align-top font-medium">judged awards</td><td class="py-2">Inspire 60 / 30 / 15; other awards 12 / 6 / 3 for 1st / 2nd / 3rd</td></tr>
				</tbody>
			</table>
		</div>
		<p class="mt-3 text-sm">
			ties go to judged award points, then playoff points, alliance selection points, qualification points, average qualification
			score, average auto score, and the best and second-best qualification scores. at a League Tournament the qualification rank
			includes your top 10 meet matches; the other points come from the tournament itself.
		</p>
		<p class="mt-3 text-xs text-muted">
			source: <a class="underline underline-offset-2" href={MANUAL_URL} target="_blank" rel="noreferrer">{MANUAL_VERSION}</a>. how many
			teams advance from each event is published on FTC-Events by alliance selection at the latest.
		</p>
	</details>

	<!-- How many of the region's teams reached each level -->
	{#if region}
		<div class="mt-6">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<div>
					<h3 class="font-semibold">how {regionLabel} teams advanced</h3>
					<p class="text-sm text-muted">teams at each level in {seasonLabel(shownSeason)}, and where they came from.</p>
				</div>
				<Segmented
					bind:value={() => String(shownSeason), (v) => (picked = Number(v))}
					options={seasons.map((s) => ({ value: String(s), label: s === CURRENT_SEASON ? 'this season' : seasonLabel(s) }))}
					class="w-full sm:w-auto"
				/>
			</div>

			{#if shownQuery?.isError}
				<p class="mt-4 text-sm text-muted">no advancement data for {regionLabel} on FTC Scout.</p>
			{:else if !shown}
				<div class="mt-4 h-72 animate-pulse rounded-2xl bg-surface-2"></div>
			{:else if shown.flow.links.length === 0}
				{#if pending.length}
					{@render pendingNotes()}
				{:else}
					<p class="mt-4 text-sm text-muted">
						{shownSeason === CURRENT_SEASON
							? `no one has advanced past the first level in ${regionLabel} yet this season.`
							: `no advancement recorded for ${regionLabel} in ${seasonLabel(shownSeason)}.`}
					</p>
				{/if}
			{:else}
				{#if pending.length}{@render pendingNotes()}{/if}
				{@const flow = shown.flow}
				<!-- Phones: funnel bars -->
				<ul class="mt-4 space-y-3 sm:hidden" aria-label="teams from {regionLabel} at each advancement level in {seasonLabel(shownSeason)}">
					{#each funnel as row (row.label)}
						<li>
							<p class="flex items-baseline justify-between gap-3 text-sm">
								<span class="min-w-0">{row.label}</span>
								<span class="shrink-0 font-semibold">{row.teams}</span>
							</p>
							<span class="mt-1 flex h-3 overflow-hidden rounded-full bg-surface-2">
								<span class="block h-full bg-accent" style:width="{(row.mine / Math.max(1, funnel[0].teams)) * 100}%"></span>
								<span class="block h-full bg-muted/50" style:width="{((row.teams - row.mine) / Math.max(1, funnel[0].teams)) * 100}%"></span>
							</span>
						</li>
					{/each}
				</ul>
				{#if flow.reached['my-league']}
					<p class="mt-2 flex items-center gap-2 text-xs text-muted sm:hidden">
						<span class="size-2.5 rounded-full bg-accent"></span>{groupLabel('my-league')} (your league)
					</p>
				{/if}
				<div class="mt-4 hidden sm:block">
					<Chart
						label="teams from {regionLabel} at each advancement level in {seasonLabel(shownSeason)}, flowing from leagues and qualifiers to the championship and beyond"
						height={320}
						option={(t) => ({
							...baseOption(t),
							tooltip: {
								...baseOption(t).tooltip,
								trigger: 'item',
								formatter: (p: { dataType: string; data: { source?: string; target?: string; value?: number; name?: string } }) =>
									p.dataType === 'edge'
										? `${groupLabel(p.data.source!)} → ${groupLabel(p.data.target!)}: <b>${p.data.value}</b> teams`
										: `${groupLabel(p.data.name!)}: <b>${nodeTeams(p.data.name!)}</b> teams`
							},
							series: [
								{
									type: 'sankey',
									left: 4,
									right: 150,
									top: 8,
									bottom: 8,
									nodeAlign: 'left',
									nodeGap: 14,
									nodeWidth: 12,
									layoutIterations: 0,
									draggable: false,
									emphasis: { focus: 'adjacency' },
									// A node's size is every team that reached it, so the part with no
									// outgoing flow is the teams whose season ended there.
									data: flow.nodes.map((n) => ({
										name: n.id,
										value: n.teams,
										itemStyle: { color: n.mine ? t.accent : t.muted, borderWidth: 0 },
										label: {
											color: t.ink,
											fontSize: 12,
											position: 'right',
											formatter: `${n.label} · ${n.teams}`
										}
									})),
									links: flow.links.map((l) => ({
										...l,
										lineStyle: {
											color: l.source === 'my-league' ? t.accent : t.muted,
											opacity: l.source === 'my-league' ? 0.45 : 0.22,
											curveness: 0.5
										}
									}))
								}
							]
						})}
					/>
				</div>
				<ul class="mt-3 space-y-1 text-sm">
					{#each groups as [id, r] (id)}
						<li>
							<span class="font-medium {id === 'my-league' ? 'text-accent' : ''}">{groupLabel(id)}{id === 'my-league' ? ' (your league)' : ''}:</span>
							{r.start} teams
							{#if nodeTeams('sqt')}→ {r.sqt} at Super Qualifiers{/if}
							→ {r.rcmp} at {groupLabel('rcmp')} → {r.worlds} FIRST Championship, {r.premier} Premier
						</li>
					{/each}
				</ul>
				<p class="mt-3 text-xs text-muted">
					from who attended each event on FTC Scout. FIRST Championship and Premier counts include only teams that came through
					{groupLabel('rcmp')}.
					{#if shownSeason === CURRENT_SEASON}this season shows registrations so far.{/if}
				</p>
			{/if}
		</div>
	{/if}
</section>
