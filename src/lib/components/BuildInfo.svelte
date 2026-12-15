<script lang="ts">
	// Commit and deploy (build) time of the running site, both linking to GitHub.
	const { sha, time, repoUrl, runUrl } = __BUILD__;
	const deployed = new Date(time);
	const when = deployed.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
	const link = 'underline decoration-line underline-offset-2 transition hover:text-ink hover:decoration-current';
</script>

<p class="text-xs text-muted">
	{#if sha}
		<a class={link} href="{repoUrl}/commit/{sha}" target="_blank" rel="noreferrer" title="commit {sha}">
			<span class="sr-only">commit </span><code class="font-mono">{sha.slice(0, 7)}</code>
		</a>
		<span aria-hidden="true"> · </span>
	{/if}
	<a class={link} href={runUrl ?? repoUrl} target="_blank" rel="noreferrer" title={deployed.toISOString()}>
		deployed <time datetime={time}>{when}</time>
	</a>
</p>
