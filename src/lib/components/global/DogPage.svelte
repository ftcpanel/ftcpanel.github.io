<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';

	let { onretry, retrying = false, detail }: { onretry: () => void; retrying?: boolean; detail?: string } = $props();
</script>

<section class="card mx-auto mt-6 max-w-xl px-6 py-10 text-center sm:px-10" aria-labelledby="dog-h">
	<p class="text-7xl leading-none" aria-hidden="true">🐕</p>
	<h2 id="dog-h" class="mt-5 font-display text-3xl sm:text-4xl">my dog ate the server.</h2>
	<p class="mt-3 text-muted">
		the stats backend behind global breakdown isn't answering right now, so there's nothing to break down. the rest of
		FTCPanel still works, since it talks to FTC Scout directly.
	</p>
	<p class="mt-3 text-muted">
		this is probably the fault of
		<a class="font-semibold text-ink underline decoration-line underline-offset-2 hover:decoration-current" href="https://github.com/WheatleyFromPortal2" target="_blank" rel="noreferrer">WheatleyFromPortal2</a>.
	</p>
	<button
		type="button"
		onclick={onretry}
		disabled={retrying}
		class="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-60"
	>
		<Icon name="refresh" class="size-4 {retrying ? 'animate-spin' : ''}" />
		{retrying ? 'checking…' : 'try again'}
	</button>
	{#if detail}<p class="mt-4 text-xs text-muted">{detail}</p>{/if}
</section>
