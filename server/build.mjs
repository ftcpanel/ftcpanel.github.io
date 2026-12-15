// Bundles the ingest job, including the shared model/season code from ../src/lib, into one file.
// better-sqlite3 is a native module, so it stays external and loads from node_modules at runtime.
import { build } from 'esbuild';

await build({
	entryPoints: ['src/ingest.ts'],
	outfile: 'dist/ingest.js',
	bundle: true,
	platform: 'node',
	format: 'esm',
	target: 'node22',
	sourcemap: true,
	external: ['better-sqlite3'],
	logLevel: 'info'
});
