import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestLog, formatArgs, formatBytes, formatMs, operationName } from './requestLog.ts';

const timing = { showDelay: 250, armWindow: 800, settle: 200, linger: 350 };

describe('RequestLog', () => {
	let log: RequestLog;
	beforeEach(() => {
		vi.useFakeTimers();
		log = new RequestLog(() => Date.now(), timing);
	});
	afterEach(() => vi.useRealTimers());

	it('never shows for a load that finishes before the show delay', () => {
		log.navigate('/teams');
		const id = log.begin('Leaderboard', 'season=2026');
		vi.advanceTimersByTime(100);
		log.finish(id, { status: 200, bytes: 1200 });
		for (let t = 0; t < 2000; t += 10) {
			vi.advanceTimersByTime(10);
			expect(log.snapshot().visible).toBe(false);
		}
	});

	it('shows a slow load, logs sends and responses, then hides once all finish', () => {
		log.navigate('/teams?scope=league');
		const a = log.begin('RegionLeagueEvents', 'season=2026 region=USMI');
		vi.advanceTimersByTime(300);
		expect(log.snapshot().visible).toBe(true);

		log.finish(a, { status: 200, bytes: 5000 });
		// A dependent request starts right after the first resolves: same session, still visible.
		vi.advanceTimersByTime(50);
		const b = log.begin('EventTeamStats', 'code=X');
		vi.advanceTimersByTime(500);
		expect(log.snapshot().visible).toBe(true);
		expect(log.pending).toBe(1);

		log.finish(b, { status: 200, bytes: 9000 });
		vi.advanceTimersByTime(timing.settle);
		const s = log.snapshot();
		expect(s.finished).toBe(true);
		expect(s.lines.map((l) => l.kind)).toEqual(['cmd', 'send', 'recv', 'send', 'recv', 'done']);
		expect(s.lines.at(-1)).toMatchObject({ kind: 'done', count: 2, failed: 0, ms: 850 });

		vi.advanceTimersByTime(timing.linger);
		expect(log.snapshot().visible).toBe(false);
	});

	it('shows a dependent request that starts after the first finished fast', () => {
		log.navigate('/teams');
		const a = log.begin('RegionLeagueEvents', '');
		vi.advanceTimersByTime(240);
		log.finish(a, { status: 200 });
		vi.advanceTimersByTime(20);
		log.begin('EventTeamStats', '');
		expect(log.snapshot().visible).toBe(false);
		vi.advanceTimersByTime(1);
		expect(log.snapshot().visible).toBe(true);
	});

	it('ignores requests outside a page load (search, polling)', () => {
		log.navigate('/');
		vi.advanceTimersByTime(timing.armWindow);
		const id = log.begin('TeamSearch', 'text=12');
		vi.advanceTimersByTime(1000);
		expect(log.snapshot().visible).toBe(false);
		expect(log.snapshot().lines.map((l) => l.kind)).toEqual(['cmd']);
		log.finish(id, { status: 200 });
		expect(log.snapshot().entries.size).toBe(0);
	});

	it('stays hidden after dismiss until the next navigation', () => {
		log.navigate('/events');
		const a = log.begin('SeasonEvents', '');
		vi.advanceTimersByTime(300);
		log.dismiss();
		vi.advanceTimersByTime(300);
		expect(log.snapshot().visible).toBe(false);
		log.finish(a, { status: 200 });
		vi.advanceTimersByTime(1000);
		log.navigate('/teams');
		log.begin('Leaderboard', '');
		vi.advanceTimersByTime(300);
		expect(log.snapshot().visible).toBe(true);
	});

	it('comes back on a failure and stays up with the hints until dismissed', () => {
		log.navigate('/teams');
		const a = log.begin('Leaderboard', '');
		const b = log.begin('Leaderboard', 'skip=50');
		const c = log.begin('Leaderboard', 'skip=100');
		log.finish(a, { status: 200 });
		// Fails fast, before the show delay: shown anyway.
		log.retrying(b, { status: null, error: 'no response', delay: 2000 });
		log.finish(b, { error: 'no response', hint: 'Wait about a minute, then press Retry.' });
		expect(log.snapshot().visible).toBe(true);
		log.finish(c, { aborted: true });
		vi.advanceTimersByTime(timing.settle + timing.linger + 5000);
		const s = log.snapshot();
		expect(s.visible).toBe(true);
		expect(s.failed).toBe(true);
		expect(s.hints).toEqual(['Wait about a minute, then press Retry.']);
		expect(s.lines.map((l) => l.kind)).toEqual(['cmd', 'send', 'send', 'send', 'recv', 'retry', 'recv', 'recv', 'done']);
		expect(s.lines.at(-1)).toMatchObject({ kind: 'done', count: 3, failed: 1 });

		// Requests while the failure is shown (e.g. background refetches) don't join it.
		log.begin('TeamSearch', '');
		expect(log.snapshot().lines).toHaveLength(9);

		log.dismiss();
		expect(log.snapshot().visible).toBe(false);
		expect(log.snapshot().failed).toBe(false);
	});

	it('Retry on the same page starts a fresh load', () => {
		log.navigate('/teams?scope=league');
		const a = log.begin('EventTeamStats', '');
		log.finish(a, { error: 'no response', hint: 'Wait.' });
		vi.advanceTimersByTime(timing.settle);
		expect(log.snapshot().failed).toBe(true);
		log.navigate('/teams?scope=league');
		expect(log.snapshot().failed).toBe(false);
		expect(log.snapshot().lines).toEqual([{ kind: 'cmd', text: '/teams?scope=league' }]);
	});

	it('does not pop up for failures outside a page load', () => {
		log.navigate('/');
		vi.advanceTimersByTime(timing.armWindow);
		const id = log.begin('EventLive', '');
		log.finish(id, { error: 'no response' });
		expect(log.snapshot().visible).toBe(false);
	});

	it('keeps loading when the same page only changes its query string', () => {
		log.navigate('/teams?scope=league');
		const a = log.begin('RegionLeagueEvents', '');
		vi.advanceTimersByTime(300);
		log.navigate('/teams?scope=league&league=USMIC');
		expect(log.snapshot().visible).toBe(true);
		expect(log.snapshot().lines[0]).toEqual({ kind: 'cmd', text: '/teams?scope=league&league=USMIC' });
		log.finish(a, { status: 200 });
		vi.advanceTimersByTime(timing.settle);
		expect(log.snapshot().finished).toBe(true);
	});

	it('a new navigation drops the previous page’s pending requests', () => {
		log.navigate('/a');
		const a = log.begin('Slow', '');
		vi.advanceTimersByTime(300);
		log.navigate('/b');
		expect(log.snapshot().visible).toBe(false);
		log.finish(a, { aborted: true });
		expect(log.snapshot().lines).toEqual([{ kind: 'cmd', text: '/b' }]);
	});
});

describe('formatting', () => {
	it('names the operation', () => {
		expect(operationName('query EventTeamStats($season: Int!) { x }')).toBe('EventTeamStats');
		expect(operationName('fragment F on T { a } query Leaderboard { b }')).toBe('Leaderboard');
		expect(operationName('{ x }')).toBe('query');
	});

	it('summarises scalar variables', () => {
		expect(formatArgs({ season: 2026, region: 'USMI', filter: { a: 1 }, nation: null })).toBe('season=2026 region=USMI');
		expect(formatArgs({ text: 'a'.repeat(40) })).toBe(`text=${'a'.repeat(23)}…`);
		expect(formatArgs(undefined)).toBe('');
	});

	it('formats times and sizes', () => {
		expect(formatMs(412.4)).toBe('412 ms');
		expect(formatMs(1440)).toBe('1.4 s');
		expect(formatBytes(830)).toBe('830 B');
		expect(formatBytes(18_240)).toBe('18.2 kB');
		expect(formatBytes(1_300_000)).toBe('1.3 MB');
	});
});
