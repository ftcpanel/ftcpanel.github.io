import { describe, expect, it } from 'vitest';
import type { EventInfo } from './db.ts';
import { needsRefresh, refreshReason } from './selection.ts';

const now = new Date('2026-12-12T18:00:00Z');
const event = (over: Partial<EventInfo> = {}): EventInfo => ({
	season: 2026,
	code: 'USTXHOQ1',
	name: 'Test',
	type: 'Qualifier',
	regionCode: 'USTXHO',
	leagueCode: null,
	remote: false,
	start: '2026-11-01',
	end: '2026-11-01',
	ongoing: false,
	finished: true,
	hasMatches: true,
	updatedAt: '2026-11-02T00:00:00Z',
	...over
});
const fetched = (at: string, updatedAt = '2026-11-02T00:00:00Z') => ({ fetchedAt: at, fetchedUpdatedAt: updatedAt });

describe('needsRefresh', () => {
	it('skips events without matches', () => {
		expect(needsRefresh(event({ hasMatches: false, ongoing: true }), undefined, now)).toBe(false);
	});
	it('fetches never-fetched events (backfill)', () => {
		expect(needsRefresh(event(), undefined, now)).toBe(true);
	});
	it('refetches ongoing events every run', () => {
		expect(needsRefresh(event({ ongoing: true, finished: false, end: '2026-12-12' }), fetched('2026-12-12T17:59:00Z'), now)).toBe(true);
	});
	it('refetches when FTC Scout updatedAt moved', () => {
		expect(needsRefresh(event({ updatedAt: '2026-12-01T00:00:00Z' }), fetched('2026-11-03T00:00:00Z'), now)).toBe(true);
	});
	it('refetches events stored without RP flags in full runs only', () => {
		const old = { ...fetched('2026-11-03T00:00:00Z'), missingRp: true };
		expect(needsRefresh(event(), old, now, false, true)).toBe(true);
		expect(needsRefresh(event(), old, now)).toBe(false);
	});
	it('leaves old unchanged events alone', () => {
		expect(needsRefresh(event(), fetched('2026-11-03T00:00:00Z'), now)).toBe(false);
	});
	it('refetches recently finished events at most every 2 hours', () => {
		const recent = event({ end: '2026-12-11' });
		expect(needsRefresh(recent, fetched('2026-12-12T17:45:00Z'), now)).toBe(false);
		expect(needsRefresh(recent, fetched('2026-12-12T15:59:00Z'), now)).toBe(true);
	});
	it('refetches everything with --all', () => {
		expect(needsRefresh(event(), fetched('2026-11-03T00:00:00Z'), now, true)).toBe(true);
	});
});

describe('refreshReason', () => {
	it('says why, so a resumed backfill reads clearly in the log', () => {
		expect(refreshReason(event(), undefined, now)).toBe('new');
		expect(refreshReason(event(), { ...fetched('2026-11-02T01:00:00Z'), missingRp: true }, now, false, true)).toBe('rp-backfill');
		expect(refreshReason(event(), fetched('2026-11-02T01:00:00Z', 'older'), now)).toBe('changed');
		expect(refreshReason(event({ ongoing: true }), fetched('2026-11-02T01:00:00Z'), now)).toBe('ongoing');
		expect(refreshReason(event(), fetched('2026-11-02T01:00:00Z'), now, true)).toBe('forced');
		expect(refreshReason(event(), fetched('2026-11-02T01:00:00Z'), now)).toBeNull();
	});
});
