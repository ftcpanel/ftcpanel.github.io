<script lang="ts">
	import './layout.css';
	import { QueryClient, QueryClientProvider } from '@tanstack/svelte-query';
	import { onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { ApiError } from '#lib/api/client.ts';
	import { requestLog } from '#lib/api/requestLog.ts';
	import favicon from '#lib/assets/favicon.svg';
	import BuildInfo from '#lib/components/BuildInfo.svelte';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import LoadingTerminal from '#lib/components/LoadingTerminal.svelte';
	import Logo from '#lib/components/Logo.svelte';
	import VimKeys from '#lib/components/VimKeys.svelte';
	import { seasonLabel } from '#lib/model/advancement.ts';
	import { CURRENT_SEASON, seasonInfo } from '#lib/seasons/index.ts';
	import { myTeam } from '#lib/stores/myTeam.svelte.ts';
	import { activeSeason } from '#lib/stores/season.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Each client-side navigation starts a new loading-screen session (the first page load already has one).
	onNavigate(({ to }) => {
		if (to) requestLog.navigate(to.url.pathname + to.url.search);
	});

	const queryClient = new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: 60_000,
				// query() already retries rate limits and dropped connections itself; retrying those again
				// here would only add to the burst that caused them.
				retry: (failures, err) => failures < 1 && !(err instanceof ApiError && err.retried),
				refetchOnWindowFocus: true
			}
		}
	});

	const nav: { href: string; label: string; short?: string; icon: IconName; match: (path: string) => boolean }[] = [
		{ href: '/', label: 'my team', icon: 'team', match: (p) => p === '/' },
		{ href: '/events', label: 'events', icon: 'calendar', match: (p) => p.startsWith('/events') },
		{ href: '/teams', label: 'teams', icon: 'podium', match: (p) => p.startsWith('/teams') || p.startsWith('/compare') },
		{ href: '/global', label: 'global breakdown', short: 'global', icon: 'globe', match: (p) => p.startsWith('/global') },
		{ href: '/settings', label: 'settings', icon: 'settings', match: (p) => p.startsWith('/settings') }
	];
	const path = $derived(page.url.pathname);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<QueryClientProvider client={queryClient}>
	<div class="relative min-h-dvh overflow-x-clip">
		<div class="relative min-h-dvh lg:pl-[17rem]">
			<main class="relative isolate min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-0">
				{#if activeSeason.isPast && !path.startsWith('/events/')}
					<!-- Past season picked in settings: say so on every page, with a way back. Event pages carry their season in the URL. -->
					<div class="px-4 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-10 lg:pt-6" role="status">
						<p class="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-accent-soft px-4 py-2.5 text-sm text-accent">
							<span>viewing <strong class="font-semibold">{seasonLabel(activeSeason.current)} · {seasonInfo(activeSeason.current).name}</strong></span>
							<button type="button" class="font-medium underline underline-offset-2" onclick={() => activeSeason.set(CURRENT_SEASON)}>back to this season</button>
						</p>
					</div>
				{/if}
				{@render children()}
				{#if !path.startsWith('/stats')}
					<!-- Phones / tablets: the rail's stats link, at the end of every page. -->
					<p class="px-4 pt-2 pb-6 text-center lg:hidden">
						<a href="/stats" class="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-accent">
							<Icon name="info" class="size-4" />
							how the stats work
						</a>
					</p>
				{/if}
				<footer class="space-y-1 px-4 pb-6 text-center lg:pt-2">
					<p class="text-xs text-muted">
						made with ❤️ by
						<a
							class="underline decoration-line underline-offset-2 transition hover:text-ink hover:decoration-current"
							href="https://github.com/St-Marks-Robotics-FTC"
							target="_blank"
							rel="noreferrer">team 23381</a
						>
					</p>
					<BuildInfo />
					<p class="text-xs text-muted">
						<a
							class="font-mono underline decoration-line underline-offset-2 transition hover:text-ink hover:decoration-current"
							href="https://0rwx.com/"
							target="_blank"
							rel="noreferrer">AI:W</a
						>
					</p>
				</footer>
			</main>
		</div>

		<!-- Desktop: persistent rail -->
		<aside
			class="squircle fixed top-4 bottom-4 left-4 z-20 hidden w-64 rounded-[2rem] bg-surface shadow-[inset_0_0_0_1px_var(--line)] lg:block [@supports(corner-shape:squircle)]:rounded-[3rem]"
		>
			<div class="flex h-full flex-col gap-6 px-5 pt-7 pb-9">
				<a href="/" class="flex items-center gap-2.5 px-2">
					<Logo class="size-9" />
					<span class="text-lg font-semibold tracking-tight">FTC<span class="text-muted">Panel</span></span>
				</a>
				<div class="mx-2 h-px bg-line"></div>
				<nav class="flex flex-col gap-1" aria-label="main">
					{#each nav as item (item.href)}
						{@const active = item.match(path)}
						<a
							href={item.href}
							aria-current={active ? 'page' : undefined}
							class="flex h-11 items-center gap-3 rounded-full px-4 text-sm font-medium transition {active
								? 'bg-accent-soft text-accent'
								: 'text-ink/85 hover:bg-surface-2 hover:text-ink'}"
						>
							<Icon name={item.icon} class="size-[18px]" />
							{item.label}
						</a>
					{/each}
				</nav>
				<div class="mt-auto space-y-4">
					{#if myTeam.current}
						<a href="/" class="card block p-4 transition hover:-translate-y-0.5">
							<p class="eyebrow text-muted">my team</p>
							<p class="mt-0.5 font-display text-2xl">{myTeam.current.number}</p>
							<p class="truncate text-sm text-muted">{myTeam.current.name}</p>
						</a>
					{/if}
					<a
						href="/stats"
						aria-current={path.startsWith('/stats') ? 'page' : undefined}
						class="flex h-10 items-center gap-2.5 rounded-full px-4 text-sm font-medium transition {path.startsWith('/stats')
							? 'bg-accent-soft text-accent'
							: 'text-muted hover:bg-surface-2 hover:text-ink'}"
					>
						<Icon name="info" class="size-4" />
						how the stats work
					</a>
					<p class="px-2 text-xs text-muted">
						data from <a class="underline underline-offset-2" href="https://ftcscout.org" target="_blank" rel="noreferrer">FTC Scout</a>
					</p>
				</div>
			</div>
		</aside>

		<!-- Phones / tablets: floating tab pill within thumb reach. -->
		<nav
			aria-label="main"
			class="fixed inset-x-0 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex w-max gap-1 rounded-full bg-surface p-1.5 shadow-[inset_0_0_0_1px_var(--line),0_10px_30px_-12px_rgb(0_0_0/0.25)] lg:hidden"
		>
			{#each nav as item (item.href)}
				{@const active = item.match(path)}
				<!-- Icon over label: five tabs fit a 360 px phone. -->
				<a
					href={item.href}
					aria-current={active ? 'page' : undefined}
					class="flex h-14 w-[4.1rem] flex-col sm:w-[4.75rem] items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition {active
						? 'bg-ink text-bg'
						: 'text-muted hover:text-ink'}"
				>
					<Icon name={item.icon} class="size-5" />
					{item.short ?? item.label}
				</a>
			{/each}
		</nav>
	</div>
	<LoadingTerminal />
	<VimKeys />
</QueryClientProvider>
