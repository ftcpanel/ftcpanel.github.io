import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { execSync } from 'node:child_process';

/** Commit and time of this build, shown in the page footer. CI sets the GITHUB_* vars; locally, ask git. */
function buildInfo() {
	const git = (cmd: string) => {
		try {
			return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
		} catch {
			return '';
		}
	};
	const server = process.env.GITHUB_SERVER_URL ?? 'https://github.com';
	const repo = process.env.GITHUB_REPOSITORY ?? 'ftcpanel/ftcpanel.github.io';
	const runId = process.env.GITHUB_RUN_ID;
	return {
		sha: process.env.GITHUB_SHA ?? git('rev-parse HEAD'),
		time: new Date().toISOString(),
		repoUrl: `${server}/${repo}`,
		runUrl: runId ? `${server}/${repo}/actions/runs/${runId}` : null
	};
}

export default defineConfig({
	define: { __BUILD__: JSON.stringify(buildInfo()) },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// GitHub Pages serves 404.html for unknown paths; it boots the SPA for dynamic routes
			// such as /events/2026/USCAFFFAQ.
			adapter: adapter({ fallback: '404.html' })
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
