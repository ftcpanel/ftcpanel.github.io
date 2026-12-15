<script lang="ts">
	// Terminal-style loading screen: prints each FTC Scout request as it is sent and its response as it
	// comes in, and hides itself once the page's requests have finished (see requestLog.ts).
	import { onDestroy, tick } from 'svelte';
	import { fade } from 'svelte/transition';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { formatBytes, formatMs, requestLog, type Snapshot } from '#lib/api/requestLog.ts';

	const FTCSCOUT_HOST = 'api.ftcscout.org';

	let snap = $state.raw<Snapshot>(requestLog.snapshot());
	let now = $state(performance.now());
	let logEl = $state<HTMLElement>();

	const unsubscribe = requestLog.subscribe((s) => (snap = s));
	onDestroy(unsubscribe);

	// Tick pending requests' elapsed time while the screen is up.
	$effect(() => {
		if (!snap.visible || snap.pending === 0) return;
		const t = setInterval(() => (now = performance.now()), 100);
		return () => clearInterval(t);
	});

	// Keep the newest line in view.
	$effect(() => {
		void snap.lines.length;
		void tick().then(() => logEl?.scrollTo({ top: logEl.scrollHeight }));
	});

	const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	function onkeydown(e: KeyboardEvent) {
		if (snap.visible && e.key === 'Escape') requestLog.dismiss();
	}

	const queryClient = useQueryClient();

	/** Starts a fresh load of whatever failed on this page. */
	function retry() {
		requestLog.navigate(location.pathname + location.search);
		void queryClient.refetchQueries({ type: 'active', predicate: (q) => q.state.status === 'error' });
	}

	const total = $derived(snap.lines.filter((l) => l.kind === 'send').length);
</script>

<svelte:window {onkeydown} />

{#if snap.visible}
	<div
		class="fixed inset-0 z-40 flex items-start justify-center bg-bg/70 px-3 pt-[max(1rem,10vh)] pb-[calc(6rem+env(safe-area-inset-bottom))] backdrop-blur-sm lg:left-[17rem] lg:pb-8"
		transition:fade={{ duration: reduceMotion ? 0 : 120 }}
	>
		<section
			aria-label={snap.failed ? 'data failed to load' : 'loading data'}
			aria-busy={!snap.finished}
			class="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-[#0c0c12] font-mono text-[12px] leading-relaxed text-[#d6d6e0] shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_24px_60px_-20px_rgb(0_0_0/0.6)] sm:text-[13px]"
		>
			<header class="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
				<span class="flex gap-1.5" aria-hidden="true">
					<span class="size-2.5 rounded-full bg-[#ff5f57]"></span>
					<span class="size-2.5 rounded-full bg-[#febc2e]"></span>
					<span class="size-2.5 rounded-full bg-[#28c840]"></span>
				</span>
				<span class="ml-2 min-w-0 flex-1 truncate text-[#8a8a9c]">ftcpanel — {snap.failed ? 'failed' : 'loading'}</span>
				{#if snap.failed}
					<button
						type="button"
						onclick={retry}
						class="-my-1 rounded-md bg-white/10 px-2 py-1 text-white transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b7cf6]"
					>
						retry
					</button>
				{/if}
				<button
					type="button"
					onclick={() => requestLog.dismiss()}
					class="-my-1 rounded-md px-2 py-1 text-[#8a8a9c] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b7cf6]"
				>
					{snap.failed ? 'close' : 'hide'} <kbd class="ml-1 hidden rounded border border-white/15 px-1 text-[10px] sm:inline">Esc</kbd>
				</button>
			</header>

			<!-- Screen readers get the short status below instead of every line. -->
			<ol bind:this={logEl} role="log" aria-live="off" class="min-h-0 flex-1 overflow-y-auto px-4 py-3">
				{#each snap.lines as line, i (i)}
					{#if line.kind === 'cmd'}
						<li class="break-all">
							<span class="text-[#28c840]">$</span> <span class="text-white">fetch</span>
							<span class="text-[#8b7cf6]">{line.text}</span>
						</li>
					{:else if line.kind === 'send'}
						{@const e = snap.entries.get(line.id)}
						{#if e}
							<li class="flex gap-2">
								<span class="shrink-0 text-[#3bb8d4]" aria-hidden="true">→</span>
								<span class="min-w-0 break-words">
									<span class="hidden text-[#8a8a9c] sm:inline">{e.host === FTCSCOUT_HOST ? 'POST' : 'GET'} {e.host}</span>
									<span class="text-white">{e.op}</span>
									{#if e.args}<span class="text-[#8a8a9c]">{e.args}</span>{/if}
									{#if e.outcome === 'pending'}
										<span class="text-[#febc2e]">… {formatMs(Math.max(now, snap.now) - e.start)}</span>
									{/if}
								</span>
							</li>
						{/if}
					{:else if line.kind === 'recv'}
						{@const e = snap.entries.get(line.id)}
						{#if e}
							{@const ok = e.outcome === 'ok'}
							<li class="flex gap-2">
								<span class="shrink-0 {ok ? 'text-[#28c840]' : e.outcome === 'aborted' ? 'text-[#8a8a9c]' : 'text-[#ff5f57]'}" aria-hidden="true">←</span>
								<span class="min-w-0 break-words">
									{#if e.outcome === 'aborted'}
										<span class="text-[#8a8a9c]">cancelled</span>
									{:else if e.status !== null}
										<span class={e.status < 400 ? 'text-[#28c840]' : 'text-[#ff5f57]'}>{e.status}</span>
									{:else}
										<span class="text-[#ff5f57]">ERR</span>
									{/if}
									<span class="text-white">{e.op}</span>
									<span class="text-[#8a8a9c]">
										{formatMs((e.end ?? e.start) - e.start)}{#if e.bytes !== null}&ensp;{formatBytes(e.bytes)}{/if}
									</span>
									{#if e.error}<span class="text-[#ff5f57]">{e.error}</span>{/if}
								</span>
							</li>
						{/if}
					{:else if line.kind === 'retry'}
						{@const e = snap.entries.get(line.id)}
						{#if e}
							<li class="flex gap-2">
								<span class="shrink-0 text-[#febc2e]" aria-hidden="true">↻</span>
								<span class="min-w-0 break-words">
									<span class="text-[#ff5f57]">{line.error}</span>
									<span class="text-white">{e.op}</span>
									<span class="text-[#febc2e]">retrying in {formatMs(line.delay)}</span>
								</span>
							</li>
						{/if}
					{:else if line.failed}
						<li class="mt-1 text-[#ff5f57]">
							✗ {line.failed} of {line.count} request{line.count === 1 ? '' : 's'} failed
						</li>
						{#each snap.hints as hint (hint)}
							<li class="mt-1 flex gap-2 text-[#febc2e]">
								<span class="shrink-0" aria-hidden="true">!</span>
								<span class="min-w-0 break-words">{hint}</span>
							</li>
						{/each}
					{:else}
						<li class="mt-1 text-[#28c840]">
							✓ {line.count} request{line.count === 1 ? '' : 's'} in {formatMs(line.ms)}
						</li>
					{/if}
				{/each}
				{#if !snap.finished}
					<li aria-hidden="true">
						<span class="inline-block h-[1.1em] w-[0.6em] translate-y-[0.2em] bg-[#d6d6e0] motion-safe:animate-pulse"></span>
					</li>
				{/if}
			</ol>

			{#if snap.failed}
				<p role="alert" class="sr-only">some data failed to load. {snap.hints.join(' ')}</p>
			{:else}
				<p role="status" class="sr-only">
					{snap.finished ? 'loaded.' : `loading data: ${total - snap.pending} of ${total} requests done.`}
				</p>
			{/if}
		</section>
	</div>
{/if}
