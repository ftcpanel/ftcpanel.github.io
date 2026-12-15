import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { regions, scopeFiles } from './stats/compute.ts';
import type { SeasonData } from './stats/types.ts';

/** Writes via a temp file and rename, so nginx never serves a half-written file. */
export function writeJson(path: string, value: unknown) {
	mkdirSync(dirname(path), { recursive: true });
	const tmp = `${path}.tmp-${process.pid}`;
	writeFileSync(tmp, JSON.stringify(value));
	renameSync(tmp, path);
}

export interface Meta {
	generatedAt: string;
	season: number;
	matches: number;
	teams: number;
	events: number;
	lastRun: { mode: string; ok: boolean; requests: number; eventsRefreshed: number; error: string | null };
}

/**
 * Layout under `out` (served as /api/v1/):
 *   meta.json                         freshness and run status
 *   {season}/scopes.json              'all' plus every region code with data
 *   {season}/regions.json             region comparison
 *   {season}/{scope}/weekly.json, opr-distribution.json, margins.json, leaders.json, record-timelines.json
 * meta.json is written last, so its generatedAt never runs ahead of the files.
 */
export function exportAll(out: string, data: SeasonData, meta: Meta) {
	const seasonDir = join(out, String(data.season));
	const regionCodes = [...new Set(data.alliances.map((a) => a.region).filter((r): r is string => !!r))].sort();
	const scopes = ['all', ...regionCodes];
	for (const scope of scopes) {
		const files = scopeFiles(data, scope === 'all' ? null : scope);
		for (const [name, value] of Object.entries(files)) writeJson(join(seasonDir, scope, name), value);
	}
	writeJson(join(seasonDir, 'scopes.json'), scopes);
	writeJson(join(seasonDir, 'regions.json'), regions(data));
	writeJson(join(out, 'meta.json'), meta);
}
