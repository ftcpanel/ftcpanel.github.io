import { describe, expect, it } from 'vitest';
import { CURRENT_SEASON, SEASONS } from '../../src/lib/seasons/index.ts';
import { loadConfig } from './config.ts';

describe('loadConfig seasons', () => {
	it('quick runs fetch only the current season', () => {
		expect(loadConfig(['--mode=quick'], {}).seasons).toEqual([CURRENT_SEASON]);
	});
	it('full runs fetch every season, current first then newest to oldest', () => {
		const { seasons } = loadConfig(['--mode=full'], {});
		expect(seasons).toEqual(SEASONS);
		expect(seasons[0]).toBe(CURRENT_SEASON);
		expect(seasons.at(-1)).toBe(2019);
	});
	it('--season narrows a run and rejects unknown seasons', () => {
		expect(loadConfig(['--mode=full', '--season=2025,2024'], {}).seasons).toEqual([2025, 2024]);
		expect(() => loadConfig(['--season=2018'], {})).toThrow(/2018/);
	});
});
