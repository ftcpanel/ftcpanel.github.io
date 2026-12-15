import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { backtestSummary, predictSeason } from './stats/backtest.ts';
import { regions, scopeFiles } from './stats/compute.ts';
import { advancedSummary, ratingsFile, teamEventAdv } from './stats/ratings.ts';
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
 *   meta.json                         freshness, run status, backend numbers and every exported season's
 *                                     summary (written by writeMeta, last)
 *   {season}/summary.json             matches, teams, events and export time for that season
 *   {season}/scopes.json              'all' plus every region code with data
 *   {season}/regions.json             region comparison
 *   {season}/ratings.json             every team-event's RS, RP OPR, DPR, adj DPR and CWM (site-wide tables)
 *   {season}/{scope}/weekly.json, opr-distribution.json, margins.json, leaders.json, record-timelines.json,
 *     opr-teams.json, margin-matches.json, backtest.json, advanced.json
 */
export function exportAll(out: string, data: SeasonData, generatedAt: string): { files: number; bytes: number } {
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
	const adv = teamEventAdv(data);
	for (const scope of scopes) {
		for (const [name, value] of Object.entries(scopeFiles(data, scope === 'all' ? null : scope))) {
			write(join(seasonDir, scope, name), value);
		}
		const scoped = scope === 'all' ? predictions : predictions.filter((p) => p.region === scope);
		write(join(seasonDir, scope, 'backtest.json'), backtestSummary(data, scoped));
		write(join(seasonDir, scope, 'advanced.json'), advancedSummary(data, scope === 'all' ? adv : adv.filter((r) => r.region === scope)));
	}
	write(join(seasonDir, 'ratings.json'), ratingsFile(data, adv));
	write(join(seasonDir, 'scopes.json'), scopes);
	write(join(seasonDir, 'regions.json'), regions(data));
	// Last: its presence means the season's files are complete (seasonSummaries lists only these).
	const summary: SeasonSummary = {
		season: data.season,
		matches: data.alliances.length / 2,
		teams: new Set(data.teamEvents.map((t) => t.team)).size,
		events: new Set(data.alliances.map((a) => a.event)).size,
		generatedAt
	};
	write(join(seasonDir, 'summary.json'), summary);
	return { files, bytes };
}

export interface SeasonSummary {
	season: number;
	/** Played matches in the stats (remote events excluded). */
	matches: number;
	teams: number;
	events: number;
	/** When this season's files were last written. */
	generatedAt: string;
}

/** Every exported season's summary, newest first, read back from `{season}/summary.json`. */
export function seasonSummaries(out: string): SeasonSummary[] {
	if (!existsSync(out)) return [];
	return readdirSync(out)
		.filter((d) => /^\d{4}$/.test(d) && existsSync(join(out, d, 'summary.json')))
		.map((d) => JSON.parse(readFileSync(join(out, d, 'summary.json'), 'utf8')) as SeasonSummary)
		.sort((a, b) => b.season - a.season);
}

/** Written after everything else, so its generatedAt never runs ahead of the files. */
export function writeMeta(out: string, meta: unknown) {
	writeJson(join(out, 'meta.json'), meta);
}
