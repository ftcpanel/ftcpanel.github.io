<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { vimMode } from '#lib/stores/vimMode.svelte.ts';
	import { findAll, isCaseSensitive, isTypingTarget, resolveKey, SEQUENCE_MS, type VimAction } from '#lib/vim/keys.ts';

	/** Pixels per j/k/h/l press; held keys repeat. */
	const STEP = 70;
	const HIGHLIGHT = 'vim-match';
	const HIGHLIGHT_CURRENT = 'vim-match-current';

	let helpDialog = $state<HTMLDialogElement>();
	let helpOpen = $state(false);

	let pending: string | null = null;
	let pendingTimer: ReturnType<typeof setTimeout> | undefined;

	// --- "/" search ---------------------------------------------------------------------------
	let searchOpen = $state(false);
	let searchInput = $state<HTMLInputElement>();
	let query = $state('');
	/** Query of the last committed search, for n / N after the bar closes. */
	let lastQuery = $state('');
	let matches = $state.raw<Range[]>([]);
	let current = $state(-1);
	let restoreFocus: HTMLElement | null = null;

	const highlightSupported = typeof CSS !== 'undefined' && 'highlights' in CSS;
	const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

	/** Every visible text match of `q` on the page, in document order. */
	function collect(q: string): Range[] {
		if (!q) return [];
		const caseSensitive = isCaseSensitive(q);
		const out: Range[] = [];
		const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
			acceptNode(node) {
				const el = node.parentElement;
				if (!el || !node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
				if (el.closest('script, style, noscript, [data-vim-ignore], .sr-only, [aria-hidden="true"]')) return NodeFilter.FILTER_REJECT;
				if (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return NodeFilter.FILTER_REJECT;
				return NodeFilter.FILTER_ACCEPT;
			}
		});
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			for (const start of findAll(node.nodeValue!, q, caseSensitive)) {
				const range = document.createRange();
				range.setStart(node, start);
				range.setEnd(node, start + q.length);
				out.push(range);
			}
		}
		return out;
	}

	function paint() {
		if (!highlightSupported) return;
		CSS.highlights.delete(HIGHLIGHT);
		CSS.highlights.delete(HIGHLIGHT_CURRENT);
		if (!matches.length) return;
		CSS.highlights.set(HIGHLIGHT, new Highlight(...matches));
		const cur = matches[current];
		if (cur) CSS.highlights.set(HIGHLIGHT_CURRENT, new Highlight(cur));
	}

	function reveal(range: Range | undefined) {
		if (!range) return;
		range.startContainer.parentElement?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
		if (!highlightSupported) {
			// No CSS highlights (older browsers): show the match as the text selection instead.
			const sel = getSelection();
			sel?.removeAllRanges();
			sel?.addRange(range);
		}
	}

	/** Index of the first match at or after the top of the viewport, so a search starts where you are. */
	function firstInView(list: Range[]): number {
		const i = list.findIndex((r) => r.getBoundingClientRect().bottom >= 0);
		return i === -1 ? 0 : i;
	}

	function runSearch(q: string) {
		matches = collect(q);
		current = matches.length ? firstInView(matches) : -1;
		paint();
		reveal(matches[current]);
	}

	function clearSearch() {
		matches = [];
		current = -1;
		lastQuery = '';
		paint();
	}

	async function openSearch() {
		restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		query = '';
		searchOpen = true;
		await tick();
		searchInput?.focus();
	}

	function closeSearch(keep: boolean) {
		searchOpen = false;
		if (keep && query) lastQuery = query;
		else clearSearch();
		restoreFocus?.focus({ preventScroll: true });
		restoreFocus = null;
	}

	/** n / N: step through matches, re-reading the page first since live data can change it. */
	function step(dir: 1 | -1) {
		if (!lastQuery) return;
		const prev = matches[current];
		matches = collect(lastQuery);
		if (!matches.length) {
			current = -1;
			paint();
			return;
		}
		let idx = prev ? matches.findIndex((r) => r.compareBoundaryPoints(Range.START_TO_START, prev) === 0) : -1;
		idx = idx === -1 ? (dir === 1 ? firstInView(matches) : firstInView(matches) - 1) : idx + dir;
		current = (idx + matches.length) % matches.length;
		paint();
		reveal(matches[current]);
	}

	// --- scrolling ----------------------------------------------------------------------------
	/** The widest-overflowing horizontal scroller that is mostly on screen (leaderboards, brackets). */
	function horizontalScroller(): Element | null {
		let best: Element | null = null;
		let bestArea = 0;
		const vh = innerHeight;
		for (const el of document.querySelectorAll('main *')) {
			if (el.scrollWidth <= el.clientWidth + 1) continue;
			const ox = getComputedStyle(el).overflowX;
			if (ox !== 'auto' && ox !== 'scroll') continue;
			const r = el.getBoundingClientRect();
			const visible = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) * r.width;
			if (visible > bestArea) {
				best = el;
				bestArea = visible;
			}
		}
		return best;
	}

	// Small steps jump instantly so quick taps and held keys add up; big jumps glide unless motion is reduced.
	function scrollPage(top: number, glide = false) {
		scrollBy({ top, behavior: glide && !reduceMotion ? 'smooth' : 'auto' });
	}

	function scrollSideways(left: number) {
		(horizontalScroller() ?? document.scrollingElement)?.scrollBy({ left });
	}

	function openHelp() {
		helpDialog?.showModal();
		helpOpen = true;
	}

	function run(action: VimAction, repeat: boolean) {
		switch (action) {
			case 'down':
				return scrollPage(STEP);
			case 'up':
				return scrollPage(-STEP);
			case 'left':
				return scrollSideways(-STEP * 2);
			case 'right':
				return scrollSideways(STEP * 2);
			case 'halfDown':
				return scrollPage(innerHeight / 2, !repeat);
			case 'halfUp':
				return scrollPage(-innerHeight / 2, !repeat);
			case 'top':
				return scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
			case 'bottom':
				return scrollTo({ top: document.documentElement.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
			case 'search':
				return void openSearch();
			case 'next':
				return step(1);
			case 'prev':
				return step(-1);
			case 'back':
				return history.back();
			case 'forward':
				return history.forward();
			case 'help':
				return openHelp();
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if (!vimMode.enabled || e.defaultPrevented || e.isComposing) return;
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		if (helpOpen) {
			if (e.key === '?') {
				e.preventDefault();
				helpDialog?.close();
			}
			return;
		}
		if (e.key === 'Escape' && !searchOpen && lastQuery) {
			clearSearch();
			return;
		}
		if (isTypingTarget(e.target as Element | null) || isTypingTarget(document.activeElement)) return;
		// Leave "/" to pages with their own search box (the events tab focuses it).
		if (e.key === '/' && document.querySelector('[data-slash-search]')) return;
		// Inside another open dialog (loading log, pickers) keys belong to it.
		if (document.querySelector('dialog[open]')) return;

		const { action, pending: next } = resolveKey(e.key, pending);
		clearTimeout(pendingTimer);
		pending = next;
		if (next) pendingTimer = setTimeout(() => (pending = null), SEQUENCE_MS);
		if (!action) return;
		e.preventDefault();
		run(action, e.repeat);
	}

	function onSearchKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			e.preventDefault();
			closeSearch(true);
		} else if (e.key === 'Escape') {
			e.preventDefault();
			closeSearch(false);
		}
	}

	// Typing in the bar searches as you go.
	$effect(() => {
		const q = query;
		if (searchOpen) untrack(() => runSearch(q));
	});

	// Turning vim mode off mid-search drops the highlights and the bar.
	$effect(() => {
		if (!vimMode.enabled)
			untrack(() => {
				if (searchOpen) closeSearch(false);
				else if (lastQuery) clearSearch();
				helpDialog?.close();
			});
	});

	const groups: { title: string; keys: [string[], string][] }[] = [
		{
			title: 'move around',
			keys: [
				[['j', 'k'], 'scroll down / up'],
				[['h', 'l'], 'scroll left / right (wide tables too)'],
				[['d', 'u'], 'half a page down / up'],
				[['g g'], 'go to the top'],
				[['G'], 'go to the bottom'],
				[['H', 'L'], 'back / forward']
			]
		},
		{
			title: 'search the page',
			keys: [
				[['/'], 'search (smartcase: add a capital to match case)'],
				[['enter'], 'keep the matches and close the box'],
				[['n', 'N'], 'next / previous match'],
				[['esc'], 'clear the search']
			]
		},
		{
			title: 'this box',
			keys: [
				[['?'], 'show or hide these keys'],
				[['esc'], 'close']
			]
		}
	];
</script>

<svelte:window {onkeydown} />

{#if searchOpen}
	<div
		data-vim-ignore
		class="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] mx-auto w-[min(32rem,calc(100%-2rem))] lg:bottom-6 lg:left-[17rem] lg:w-[min(32rem,calc(100%-19rem))]"
	>
		<div class="flex items-center gap-2 rounded-full bg-surface py-1.5 pr-4 pl-4 shadow-[inset_0_0_0_1px_var(--line),0_10px_30px_-12px_rgb(0_0_0/0.35)]">
			<span class="font-mono text-base text-accent" aria-hidden="true">/</span>
			<input
				bind:this={searchInput}
				bind:value={query}
				onkeydown={onSearchKeydown}
				onblur={() => searchOpen && closeSearch(true)}
				type="search"
				autocomplete="off"
				spellcheck="false"
				aria-label="search this page"
				placeholder="search this page"
				class="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
			/>
			<span class="shrink-0 text-sm text-muted tabular-nums" role="status" aria-live="polite">
				{#if query}{matches.length ? `${current + 1} of ${matches.length}` : 'no matches'}{/if}
			</span>
		</div>
	</div>
{:else if lastQuery && matches.length}
	<!-- Committed search: a quiet reminder of where n / N will go. -->
	<div
		data-vim-ignore
		class="pointer-events-none fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[60] mx-auto w-max max-w-[calc(100%-2rem)] lg:bottom-6 lg:left-[17rem]"
	>
		<p class="truncate rounded-full bg-surface px-4 py-2 text-sm text-muted shadow-[inset_0_0_0_1px_var(--line)]" role="status">
			<span class="font-mono text-accent">/{lastQuery}</span> · {current + 1} of {matches.length} · <kbd class="font-mono">n</kbd>/<kbd class="font-mono">N</kbd> to move, <kbd class="font-mono">esc</kbd> to clear
		</p>
	</div>
{/if}

<dialog
	bind:this={helpDialog}
	data-vim-ignore
	aria-labelledby="vim-help-h"
	onclose={() => (helpOpen = false)}
	onclick={(e) => e.target === helpDialog && helpDialog?.close()}
	class="card m-auto w-[min(34rem,calc(100%-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto p-0 text-ink backdrop:bg-bg/70 backdrop:backdrop-blur-sm"
>
	<!-- Focus lands on the box itself, not the close button, so no ring flashes on open. -->
	<!-- svelte-ignore a11y_autofocus -->
	<div class="p-5 outline-none sm:p-6" tabindex="-1" autofocus>
		<div class="flex items-start justify-between gap-4">
			<div>
				<h2 id="vim-help-h" class="text-lg font-semibold tracking-tight">keyboard keys</h2>
				<p class="text-sm text-muted">vim mode. keys pause while you're typing in a box.</p>
			</div>
			<button
				type="button"
				class="-mt-1 -mr-2 h-9 shrink-0 rounded-full px-3 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink"
				onclick={() => helpDialog?.close()}>close</button
			>
		</div>
		{#each groups as group (group.title)}
			<h3 class="eyebrow mt-5 text-muted">{group.title}</h3>
			<dl class="mt-1.5 divide-y divide-line">
				{#each group.keys as [keys, what] (keys.join() + what)}
					<div class="flex items-center justify-between gap-4 py-2">
						<dt class="flex shrink-0 gap-1">
							{#each keys as k (k)}
								<kbd class="min-w-7 rounded-md bg-surface-2 px-1.5 py-0.5 text-center font-mono text-sm shadow-[inset_0_-1px_0_var(--line)]">{k}</kbd>
							{/each}
						</dt>
						<dd class="text-right text-sm text-ink/85">{what}</dd>
					</div>
				{/each}
			</dl>
		{/each}
		<p class="mt-5 text-sm text-muted">
			not your thing? <a href="/settings#keys-h" class="font-medium text-accent underline underline-offset-2" onclick={() => helpDialog?.close()}>turn vim mode off in settings</a>.
		</p>
	</div>
</dialog>

<style>
	:global(::highlight(vim-match)) {
		background-color: color-mix(in srgb, var(--warn) 35%, transparent);
		color: inherit;
	}
	:global(::highlight(vim-match-current)) {
		background-color: var(--warn);
		color: #000;
	}
</style>
