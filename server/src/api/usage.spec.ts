import { describe, expect, it } from 'vitest';
import { pageKey } from '../../../src/lib/api/proxyProtocol.ts';
import { openDb } from '../db.ts';
import { cleanPage, hourOf, summarize, UsageRecorder } from './usage.ts';

const extra = { cache: { entries: 0, bytes: 0 }, live: { watching: [], reingestRuns: 0, lastReingestAt: null } };
const T = Date.parse('2026-12-15T05:30:00Z');
const H = 3_600_000;

describe('UsageRecorder', () => {
	it('adds counts to the database across flushes and summarizes them by page and query', () => {
		const db = openDb(':memory:');
		const u = new UsageRecorder();
		u.record(T, '/teams/[number]', 'MyTeam', 'miss', 100);
		u.record(T, '/teams/[number]', 'MyTeam', 'hit', 100);
		u.record(T, '/teams', 'Leaderboard', 'coalesced', 50);
		u.flush(db);
		u.record(T + 60_000, '/teams/[number]', 'MyTeam', 'hit', 100);
		u.record(T - 30 * H, '/events', 'SeasonEvents', 'stale', 10);
		u.record(T, 'other', 'unknown', 'invalid', 5);
		u.flush(db);

		const s = summarize(db, T + 60_000, extra);
		expect(s.last24h).toMatchObject({ requests: 5, hits: 2, misses: 1, coalesced: 1, invalid: 1, stale: 0, bytes: 355 });
		expect(s.last7d.requests).toBe(6);
		expect(s.byPage[0]).toMatchObject({ page: '/teams/[number]', requests: 3, hits: 2 });
		expect(s.byQuery.map((q) => q.query)).toEqual(['MyTeam', 'Leaderboard', 'SeasonEvents', 'unknown']);
		expect(s.hourly).toHaveLength(24);
		expect(s.hourly.at(-1)).toEqual({ hour: hourOf(T), requests: 5, misses: 1 });
		expect(s.trackingSince).toBe(`${hourOf(T - 30 * H)}:00:00Z`);
	});

	it('keeps old hours forever', () => {
		const db = openDb(':memory:');
		const u = new UsageRecorder();
		u.record(T - 400 * 24 * H, '/', 'TeamSearch', 'hit', 1);
		u.record(T, '/', 'TeamSearch', 'hit', 1);
		u.flush(db);
		const s = summarize(db, T, extra);
		expect(s.allTime.requests).toBe(2);
		expect(s.trackingSince).toBe(`${hourOf(T - 400 * 24 * H)}:00:00Z`);
	});
});

describe('page labels', () => {
	it('turns paths into route patterns', () => {
		expect(pageKey('/teams/23381')).toBe('/teams/[number]');
		expect(pageKey('/events/2026/USTXCMP/matchup')).toBe('/events/[season]/[code]/matchup');
		expect(pageKey('/events/2026/USTXCMP/')).toBe('/events/[season]/[code]');
		expect(pageKey('/')).toBe('/');
		expect(pageKey('/global')).toBe('/global');
		expect(pageKey('/wp-admin')).toBe('other');
	});

	it('only accepts route-shaped labels from browsers', () => {
		expect(cleanPage('/teams/[number]')).toBe('/teams/[number]');
		expect(cleanPage(null)).toBe('unknown');
		expect(cleanPage('<script>')).toBe('other');
		expect(cleanPage('/' + 'a'.repeat(100))).toBe('other');
	});
});
