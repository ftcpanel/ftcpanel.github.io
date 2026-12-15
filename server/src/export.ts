import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { backtestSummary, predictSeason } from './stats/backtest.ts';
import { regions, scopeFiles } from './stats/compute.ts';
import type { SeasonData } from './stats/types.ts';

/** Writes via a temp file and rename, so nginx never serves a half-written file. */
export function writeJson(path: string, value: unknown): number {
	mkdirSync(dirname(path), { recursive: true });
	const tmp = `${path}.tmp-${process.pid}`;
	const text = JSON.stringify(value);
	writeFileSync(tmp, text);
	renameSync(tmp, path);
	return Buffer.byteLength(text);
}

/**
 * Layout under `out` (served as /api/v1/):
 *   meta.json                         freshness, run status and backend numbers (written by writeMeta, last)
 *   {season}/scopes.json              'all' plus every region code with data
 *   {season}/regions.json             region comparison
 *   {season}/{scope}/weekly.json, opr-distribution.json, margins.json, leaders.json, record-timelines.json,
 *     opr-teams.json, margin-matches.json, backtest.json
 */
export function exportAll(out: string, data: SeasonData): { files: number; bytes: number } {
	const seasonDir = join(out, String(data.season));
	const regionCodes = [...new Set(data.alliances.map((a) => a.region).filter((r): r is string => !!r))].sort();
	const scopes = ['all', ...regionCodes];
	let files = 0;
	let bytes = 0;
	const write = (path: string, value: unknown) => {
		bytes += writeJson(path, value);
		files++;
	};
	// Predicted once for the season (events don't depend on each other), then summarized per scope.
	const predictions = predictSeason(data);
	for (const scope of scopes) {
		for (const [name, value] of Object.entries(scopeFiles(data, scope === 'all' ? null : scope))) {
			write(join(seasonDir, scope, name), value);
		}
		const scoped = scope === 'all' ? predictions : predictions.filter((p) => p.region === scope);
		write(join(seasonDir, scope, 'backtest.json'), backtestSummary(data, scoped));
	}
	write(join(seasonDir, 'scopes.json'), scopes);
	write(join(seasonDir, 'regions.json'), regions(data));
	return { files, bytes };
}

/** Written after everything else, so its generatedAt never runs ahead of the files. */
export function writeMeta(out: string, meta: unknown) {
	writeJson(join(out, 'meta.json'), meta);
}
