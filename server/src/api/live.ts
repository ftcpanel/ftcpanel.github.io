// Live events: the proxy listens to FTC Scout's push socket for every event that's happening now, the
// same NewMatches subscription the site's live view uses. When a match is posted it
//   1. drops the cached answers it affects, so the next page load gets fresh data, and
//   2. re-ingests just that event, so the Global Breakdown stats update within seconds instead of
//      waiting for the 5-minute quick run.
// Live event pages in the browser keep their own direct socket to FTC Scout; this is for everything else.

import { spawn } from 'node:child_process';
import { log } from '../log.ts';

export interface LiveEvent {
	season: number;
	code: string;
}

export interface LiveWatcherDeps {
	/** Events to watch right now (from the database the ingest keeps up to date). */
	ongoing(): LiveEvent[];
	/** Subscribes to new matches of one event; returns the unsubscribe function. */
	subscribe(event: LiveEvent, onMatches: (teams: number[]) => void): () => void;
	/** A match was posted at `event`, played by `teams`. */
	onMatch(event: LiveEvent, teams: number[]): void;
}

/** Keeps exactly one push subscription per ongoing event. */
export class LiveWatcher {
	private readonly subs = new Map<string, () => void>();
	private timer: ReturnType<typeof setInterval> | null = null;

	constructor(private readonly deps: LiveWatcherDeps) {}

	get watching(): string[] {
		return [...this.subs.keys()];
	}

	sync() {
		let want: LiveEvent[];
		try {
			want = this.deps.ongoing();
		} catch (err) {
			log.warn(`live: could not list ongoing events: ${(err as Error).message}`);
			return;
		}
		const keys = new Set(want.map(key));
		for (const [k, unsubscribe] of this.subs) {
			if (keys.has(k)) continue;
			unsubscribe();
			this.subs.delete(k);
			log.info(`live: stopped watching ${k}`);
		}
		for (const event of want) {
			const k = key(event);
			if (this.subs.has(k)) continue;
			this.subs.set(
				k,
				this.deps.subscribe(event, (teams) => this.deps.onMatch(event, teams))
			);
			log.info(`live: watching ${k}`);
		}
	}

	start(intervalMs: number) {
		this.sync();
		this.timer = setInterval(() => this.sync(), intervalMs);
		this.timer.unref();
	}

	stop() {
		if (this.timer) clearInterval(this.timer);
		for (const unsubscribe of this.subs.values()) unsubscribe();
		this.subs.clear();
	}
}

const key = (e: LiveEvent) => `${e.season}/${e.code}`;

export type RunResult = 'ok' | 'busy' | 'failed';

export interface ReingestOptions {
	/** Wait this long after a push before starting, so matches posted together share one run. */
	debounceMs: number;
	/** When another ingest holds the lock, try again after this long ... */
	retryMs: number;
	/** ... at most this many times (a nightly full run can hold the lock for over an hour). */
	maxRetries: number;
}

export const DEFAULT_REINGEST: ReingestOptions = { debounceMs: 3_000, retryMs: 15_000, maxRetries: 40 };

/** Batches pushed events into `--events=` ingest runs, one run at a time. */
export class Reingest {
	private readonly pending = new Set<string>();
	private timer: ReturnType<typeof setTimeout> | null = null;
	private running = false;
	private retries = 0;
	readonly stats = { runs: 0, busy: 0, failed: 0, lastRunAt: null as string | null };

	constructor(
		private readonly run: (codes: string[]) => Promise<RunResult>,
		private readonly opts: ReingestOptions = DEFAULT_REINGEST
	) {}

	request(code: string) {
		this.pending.add(code);
		this.retries = 0;
		this.schedule(this.opts.debounceMs);
	}

	private schedule(ms: number) {
		if (this.running) return; // fire() reschedules when the current run ends
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => void this.fire(), ms);
	}

	private async fire() {
		this.timer = null;
		if (this.running || !this.pending.size) return;
		const codes = [...this.pending];
		this.pending.clear();
		this.running = true;
		let result: RunResult;
		try {
			result = await this.run(codes);
		} catch (err) {
			log.warn(`live: ingest for ${codes.join(', ')} failed to start: ${(err as Error).message}`);
			result = 'failed';
		}
		this.running = false;
		this.stats.runs++;
		this.stats.lastRunAt = new Date().toISOString();
		if (result === 'busy') {
			this.stats.busy++;
			if (this.retries++ < this.opts.maxRetries) for (const c of codes) this.pending.add(c);
			else log.warn(`live: gave up re-ingesting ${codes.join(', ')}; the next quick run will pick them up`);
			if (this.pending.size) this.schedule(this.opts.retryMs);
			return;
		}
		if (result === 'failed') this.stats.failed++;
		this.retries = 0;
		// Pushes that came in during the run.
		if (this.pending.size) this.schedule(this.opts.debounceMs);
	}
}

/** flock's exit status when the ingest lock is taken (`-E`), told apart from the ingest's own failures. */
const LOCK_BUSY = 75;

/** Runs `ingest.js --events=...` under the shared ingest lock, without waiting for it. */
export function spawnIngest(opts: { ingestJs: string; lockFile: string }): (codes: string[]) => Promise<RunResult> {
	return (codes) =>
		new Promise((resolve, reject) => {
			const child = spawn(
				'/usr/bin/flock',
				[
					'--nonblock',
					'-E',
					String(LOCK_BUSY),
					opts.lockFile,
					process.execPath,
					'--enable-source-maps',
					opts.ingestJs,
					'--mode=quick',
					`--events=${codes.join(',')}`
				],
				{ stdio: ['ignore', 'inherit', 'inherit'] }
			);
			child.on('error', reject);
			child.on('exit', (code) => resolve(code === 0 ? 'ok' : code === LOCK_BUSY ? 'busy' : 'failed'));
		});
}
