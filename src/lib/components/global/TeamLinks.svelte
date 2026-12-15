<script lang="ts">
	import type { TeamRef } from '#lib/api/stats.ts';

	let { teams, class: cls = 'font-medium' }: { teams: TeamRef[]; class?: string } = $props();
</script>

{#each teams as t, j (t.number)}{#if j > 0}<span class="mx-1 text-muted">+</span>{/if}<a class="{cls} hover:text-accent" href="/teams/{t.number}" title={t.name}>{t.number}</a>{/each}
