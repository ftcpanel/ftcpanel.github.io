<script lang="ts">
	import TeamPicker from '#lib/components/TeamPicker.svelte';
	import { myTeam } from '#lib/stores/myTeam.svelte.ts';
	import { seasonLabel } from '#lib/model/advancement.ts';
	import { CURRENT_SEASON, SEASONS, seasonInfo } from '#lib/seasons/index.ts';
	import { activeSeason } from '#lib/stores/season.svelte.ts';
	import { vimMode } from '#lib/stores/vimMode.svelte.ts';

	let changingTeam = $state(false);
</script>

<svelte:head><title>settings · FTCPanel</title></svelte:head>

<div class="w-full px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 lg:px-10 lg:pt-10">
	<h1 class="font-display text-4xl">settings</h1>
	<p class="mt-1 text-muted">saved on this device only.</p>

	<section class="card mt-8 p-5 sm:p-6" aria-labelledby="season-h">
		<h2 id="season-h" class="text-lg font-semibold tracking-tight">season</h2>
		<p class="text-sm text-muted">look back at an older game. team pages, events, leaderboards, compare and the global breakdown all switch over.</p>
		<select
			aria-labelledby="season-h"
			value={String(activeSeason.current)}
			onchange={(e) => activeSeason.set(Number(e.currentTarget.value))}
			class="mt-4 h-11 w-full max-w-sm rounded-full bg-surface-2 px-4 text-sm font-medium text-ink"
		>
			{#each SEASONS as s (s)}
				<option value={String(s)}>{seasonLabel(s)} · {seasonInfo(s).name}{s === CURRENT_SEASON ? ' (this season)' : ''}</option>
			{/each}
		</select>
		{#if activeSeason.isPast}
			<p class="mt-2 text-sm text-muted">
				live stuff (live now, upcoming events, predictions for matches still to play) only exists for this season.
				{#if activeSeason.current <= 2021}{seasonLabel(activeSeason.current)} had remote events too; those show stats but no match scores.{/if}
			</p>
		{/if}
	</section>
	<section class="card mt-4 p-5 sm:p-6" aria-labelledby="team-h">
		<h2 id="team-h" class="text-lg font-semibold tracking-tight">my team</h2>
		{#if myTeam.current && !changingTeam}
			<div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3">
				<div>
					<p class="font-display text-2xl leading-none">{myTeam.current.number}</p>
					<p class="mt-1 text-sm text-muted">{myTeam.current.name}</p>
				</div>
				<div class="flex gap-2">
					<button type="button" class="h-10 rounded-full bg-surface px-4 text-sm font-medium shadow-[inset_0_0_0_1px_var(--line)] hover:bg-line" onclick={() => (changingTeam = true)}>
						change
					</button>
					<button type="button" class="h-10 rounded-full px-4 text-sm font-medium text-muted hover:text-ink" onclick={() => myTeam.set(null)}>
						remove
					</button>
				</div>
			</div>
		{:else}
			<p class="mt-1 mb-3 text-sm text-muted">pick your team to get its live panel on the my team tab.</p>
			<TeamPicker
				autofocus={changingTeam}
				onpick={(picked) => {
					myTeam.set(picked);
					changingTeam = false;
				}}
			/>
			{#if changingTeam}
				<button type="button" class="mt-2 h-10 text-sm text-muted hover:text-ink" onclick={() => (changingTeam = false)}>cancel</button>
			{/if}
		{/if}
	</section>

	<section class="card mt-4 p-5 sm:p-6" aria-labelledby="keys-h">
		<div class="flex items-start justify-between gap-4">
			<div>
				<h2 id="keys-h" class="scroll-mt-6 text-lg font-semibold tracking-tight">vim mode</h2>
				<p class="text-sm text-muted">
					move around with the keyboard: <kbd class="font-mono">hjkl</kbd> to scroll, <kbd class="font-mono">gg</kbd> / <kbd class="font-mono">G</kbd> for top and
					bottom, <kbd class="font-mono">/</kbd> to search the page. press <kbd class="font-mono">?</kbd> anywhere for the full list.
				</p>
			</div>
			<label class="relative inline-flex shrink-0 cursor-pointer items-center">
				<input
					type="checkbox"
					role="switch"
					aria-labelledby="keys-h"
					class="peer sr-only"
					checked={vimMode.enabled}
					onchange={(e) => vimMode.set(e.currentTarget.checked)}
				/>
				<span
					class="h-7 w-12 rounded-full bg-line transition peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5"
				></span>
			</label>
		</div>
	</section>

	<p class="mt-6 px-1 text-xs text-muted">
		data from <a class="underline underline-offset-2" href="https://ftcscout.org" target="_blank" rel="noreferrer">FTC Scout</a>. FTCPanel is not affiliated with FIRST.
	</p>
</div>
