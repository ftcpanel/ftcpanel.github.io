import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveWatcher, Reingest, type LiveEvent, type RunResult } from './live.ts';

afterEach(() => vi.useRealTimers());

describe('LiveWatcher', () => {
	it('keeps one subscription per ongoing event and drops finished ones', () => {
		let ongoing: LiveEvent[] = [
			{ season: 2026, code: 'A' },
			{ season: 2026, code: 'B' }
		];
		const active = new Set<string>();
		const hits: [string, number[]][] = [];
		const pushers = new Map<string, (teams: number[]) => void>();
		const w = new LiveWatcher({
			ongoing: () => ongoing,
			subscribe: (e, on) => {
				active.add(e.code);
				pushers.set(e.code, on);
				return () => active.delete(e.code);
			},
			onMatch: (e, teams) => hits.push([e.code, teams])
		});
		w.sync();
		w.sync();
		expect([...active].sort()).toEqual(['A', 'B']);
		pushers.get('A')!([1, 2]);
		expect(hits).toEqual([['A', [1, 2]]]);
		ongoing = [{ season: 2026, code: 'B' }, { season: 2026, code: 'C' }];
		w.sync();
		expect([...active].sort()).toEqual(['B', 'C']);
		w.stop();
		expect(active.size).toBe(0);
	});

	it('keeps its subscriptions when listing events fails', () => {
		let fail = false;
		const active = new Set<string>();
		const w = new LiveWatcher({
			ongoing: () => {
				if (fail) throw new Error('db locked');
				return [{ season: 2026, code: 'A' }];
			},
			subscribe: (e) => (active.add(e.code), () => active.delete(e.code)),
			onMatch: () => {}
		});
		w.sync();
		fail = true;
		w.sync();
		expect([...active]).toEqual(['A']);
	});
});

describe('Reingest', () => {
	it('batches pushes that arrive together into one run', async () => {
		vi.useFakeTimers();
		const runs: string[][] = [];
		const r = new Reingest(async (codes) => (runs.push(codes), 'ok'), { debounceMs: 3000, retryMs: 15000, maxRetries: 2 });
		r.request('A');
		await vi.advanceTimersByTimeAsync(1000);
		r.request('B');
		r.request('A');
		await vi.advanceTimersByTimeAsync(3000);
		expect(runs).toEqual([['A', 'B']]);
	});

	it('retries while another ingest holds the lock, then gives up', async () => {
		vi.useFakeTimers();
		let result: RunResult = 'busy';
		const runs: string[][] = [];
		const r = new Reingest(async (codes) => (runs.push(codes), result), { debounceMs: 10, retryMs: 100, maxRetries: 2 });
		r.request('A');
		await vi.advanceTimersByTimeAsync(10);
		await vi.advanceTimersByTimeAsync(100);
		expect(runs).toHaveLength(2);
		await vi.advanceTimersByTimeAsync(100);
		await vi.advanceTimersByTimeAsync(1000);
		expect(runs).toHaveLength(3); // first try + 2 retries
		result = 'ok';
		r.request('B');
		await vi.advanceTimersByTimeAsync(10);
		expect(runs.at(-1)).toEqual(['B']);
	});

	it('runs one at a time and picks up pushes from during a run', async () => {
		vi.useFakeTimers();
		const runs: string[][] = [];
		let finish!: () => void;
		const r = new Reingest(
			(codes) => {
				runs.push(codes);
				return new Promise<RunResult>((res) => (finish = () => res('ok')));
			},
			{ debounceMs: 10, retryMs: 100, maxRetries: 2 }
		);
		r.request('A');
		await vi.advanceTimersByTimeAsync(10);
		r.request('B');
		await vi.advanceTimersByTimeAsync(50);
		expect(runs).toEqual([['A']]);
		finish();
		await vi.advanceTimersByTimeAsync(10);
		expect(runs).toEqual([['A'], ['B']]);
	});
});
