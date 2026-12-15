// Bundles the ingest job and the engine lab, including the shared model/season code from ../src/lib, into one file.
// better-sqlite3 is a native module, so it stays external and loads from node_modules at runtime.
import { build } from 'esbuild';

await build({
	// ingest: the systemd job. lab: the engine backtest CLI (src/lab/cli.ts).
	entryPoints: { ingest: 'src/ingest.ts', lab: 'src/lab/cli.ts' },
	outdir: 'dist',
	bundle: true,
	platform: 'node',
	format: 'esm',
	target: 'node22',
	sourcemap: true,
	external: ['better-sqlite3'],
	logLevel: 'info'
});
