// Request log behind the terminal-style loading screen (LoadingTerminal.svelte).
//
// Every FTC Scout request goes through `query()` in client.ts, which reports it here when it is sent
// and when its response (or error) comes in. A "session" starts with each page load or navigation:
// requests that start while a session is open are printed on the loading screen, and the session
// ends once none of them is still in flight. Requests outside a session (search-as-you-type, live
// polling, refetch on window focus) are never shown, so the screen only covers real page loads.

export type Outcome = 'pending' | 'ok' | 'error' | 'aborted';

export interface RequestEntry {
	id: number;
	/** GraphQL operation name, e.g. `EventTeamStats`. */
	op: string;
	/** Short `key=value` summary of the variables. */
	args: string;
	/** Where it was sent: Hunter's server, or FTC Scout directly (also after the server couldn't help). */
	host: string;
	/** `performance.now()`-style times in ms. */
	start: number;
	end: number | null;
	outcome: Outcome;
	/** HTTP status, when a response came back. */
	status: number | null;
	/** Response body size in bytes, when known. */
	bytes: number | null;
	/** Short error label for `error`. */
	error: string | null;
	/** What the person can do about the error. */
	hint: string | null;
}

export type Line =
	| { kind: 'cmd'; text: string }
	| { kind: 'send'; id: number }
	| { kind: 'recv'; id: number }
	/** A failed attempt that `query()` will try again after `delay` ms. */
	| { kind: 'retry'; id: number; status: number | null; error: string; delay: number }
	| { kind: 'done'; count: number; failed: number; ms: number };

export interface Snapshot {
	visible: boolean;
	/** True between the last response and hiding, while the summary line is shown. */
	finished: boolean;
	/** True when the load finished with failed requests: the screen stays up until dismissed. */
	failed: boolean;
	/** Distinct hints of the failed requests. */
	hints: string[];
	lines: Line[];
	entries: ReadonlyMap<number, RequestEntry>;
	pending: number;
	now: number;
}

export interface Timing {
	/** Only show the screen for loads still running after this long, so fast pages never flash it. */
	showDelay: number;
	/** If a navigation starts no request within this long, it needs no screen. */
	armWindow: number;
	/** Wait this long after the last response in case a dependent request follows (e.g. league → events). */
	settle: number;
	/** Keep the finished log (with its summary line) up this long before hiding. */
	linger: number;
}

export const DEFAULT_TIMING: Timing = { showDelay: 250, armWindow: 800, settle: 300, linger: 250 };

type Phase = 'idle' | 'armed' | 'loading' | 'settling' | 'lingering' | 'failed';

export class RequestLog {
	#phase: Phase = 'idle';
	#visible = false;
	#dismissed = false;
	#lines: Line[] = [];
	#entries = new Map<number, RequestEntry>();
	#session = new Set<number>();
	#sessionStart = 0;
	#nextId = 1;
	#showQueued = false;
	#timers = new Set<ReturnType<typeof setTimeout>>();
	#listeners = new Set<(s: Snapshot) => void>();

	constructor(
		private readonly clock: () => number = () => performance.now(),
		private readonly timing: Timing = DEFAULT_TIMING
	) {}

	/** Starts a session for a page load or navigation to `label` (a path). */
	navigate(label: string): void {
		const path = (l: string) => l.split('?')[0];
		const head = this.#lines[0];
		const loading = this.#phase === 'armed' || this.#phase === 'loading' || this.#phase === 'settling';
		if (loading && head?.kind === 'cmd' && path(head.text) === path(label)) {
			// Same page, new query string (a page syncing its filters into the URL): keep loading.
			this.#lines[0] = { kind: 'cmd', text: label };
			this.#emit();
			return;
		}
		this.#clearTimers();
		this.#phase = 'armed';
		this.#visible = false;
		this.#dismissed = false;
		this.#session.clear();
		this.#lines = [{ kind: 'cmd', text: label }];
		this.#sessionStart = this.clock();
		this.#later(this.timing.armWindow, () => {
			if (this.#phase === 'armed') this.#end(false);
		});
		this.#emit();
	}

	/** Records a request being sent; returns its id for `finish`. */
	begin(op: string, args: string, host = 'api.ftcscout.org'): number {
		const id = this.#nextId++;
		const entry: RequestEntry = { id, op, args, host, start: this.clock(), end: null, outcome: 'pending', status: null, bytes: null, error: null, hint: null };
		this.#entries.set(id, entry);
		if (this.#phase === 'armed' || this.#phase === 'loading' || this.#phase === 'settling') {
			if (!this.#visible && !this.#showQueued) {
				// Show once the session has run for `showDelay`, counted from the navigation.
				this.#showQueued = true;
				this.#later(Math.max(0, this.#sessionStart + this.timing.showDelay - this.clock()), () => {
					this.#showQueued = false;
					if (this.#phase === 'loading' && this.pending > 0) {
						this.#visible = !this.#dismissed;
						this.#emit();
					}
				});
			}
			this.#phase = 'loading';
			this.#session.add(id);
			this.#lines.push({ kind: 'send', id });
			this.#emit();
		}
		// Otherwise it is not part of a page load and is forgotten once it finishes.
		return id;
	}

	/** Request `id` moved to another host (the server couldn't help, so FTC Scout is asked directly). */
	reroute(id: number, host: string): void {
		const entry = this.#entries.get(id);
		if (!entry || entry.outcome !== 'pending') return;
		entry.host = host;
		this.#emit();
	}

	/** Records a failed attempt of request `id` that will be retried after `delay` ms. */
	retrying(id: number, attempt: { status: number | null; error: string; delay: number }): void {
		if (!this.#session.has(id) || this.#entries.get(id)?.outcome !== 'pending') return;
		this.#lines.push({ kind: 'retry', id, ...attempt });
		this.#emit();
	}

	/** Records the response (or failure) of request `id`. */
	finish(id: number, result: { status?: number; bytes?: number; error?: string; hint?: string; aborted?: boolean }): void {
		const entry = this.#entries.get(id);
		if (!entry || entry.outcome !== 'pending') return;
		entry.end = this.clock();
		entry.status = result.status ?? null;
		entry.bytes = result.bytes ?? null;
		entry.error = result.error ?? null;
		entry.hint = result.hint ?? null;
		entry.outcome = result.aborted ? 'aborted' : result.error ? 'error' : 'ok';
		if (!this.#session.has(id)) {
			this.#entries.delete(id);
			return;
		}
		this.#lines.push({ kind: 'recv', id });
		// A failure brings the screen back, even if it was hidden or the load was too quick to show it.
		if (entry.outcome === 'error') this.#visible = true;
		if (this.#phase === 'loading' && this.pending === 0) {
			this.#phase = 'settling';
			this.#later(this.timing.settle, () => {
				if (this.#phase === 'settling') this.#end(true);
			});
		}
		this.#emit();
	}

	/** Hides the screen until the next navigation (Esc / Hide button). */
	dismiss(): void {
		if (this.#phase === 'failed') {
			this.#finishSession();
			return;
		}
		this.#dismissed = true;
		this.#visible = false;
		this.#emit();
	}

	/** Session requests still in flight. */
	get pending(): number {
		let n = 0;
		for (const id of this.#session) if (this.#entries.get(id)?.outcome === 'pending') n++;
		return n;
	}

	snapshot(): Snapshot {
		return {
			visible: this.#visible,
			finished: this.#phase === 'lingering' || this.#phase === 'failed',
			failed: this.#phase === 'failed',
			hints: [...new Set([...this.#session].map((id) => this.#entries.get(id)?.hint).filter((h): h is string => !!h))],
			lines: [...this.#lines],
			// Copies, so the screen sees each change (entries are updated in place here).
			entries: new Map([...this.#entries].map(([id, e]) => [id, { ...e }])),
			pending: this.pending,
			now: this.clock()
		};
	}

	subscribe(listener: (s: Snapshot) => void): () => void {
		this.#listeners.add(listener);
		listener(this.snapshot());
		return () => this.#listeners.delete(listener);
	}

	#end(hadRequests: boolean): void {
		this.#clearTimers();
		if (!hadRequests || !this.#visible) {
			this.#finishSession();
			return;
		}
		const ids = [...this.#session];
		const failed = ids.filter((id) => this.#entries.get(id)?.outcome === 'error').length;
		const lastEnd = Math.max(...ids.map((id) => this.#entries.get(id)?.end ?? 0));
		this.#lines.push({ kind: 'done', count: ids.length, failed, ms: lastEnd - this.#sessionStart });
		if (failed > 0) {
			// Stay up with the explanation until dismissed, retried or navigated away from.
			this.#phase = 'failed';
			this.#visible = true;
			this.#emit();
			return;
		}
		this.#phase = 'lingering';
		this.#emit();
		this.#later(this.timing.linger, () => this.#finishSession());
	}

	#finishSession(): void {
		this.#phase = 'idle';
		this.#visible = false;
		for (const id of this.#session) {
			if (this.#entries.get(id)?.outcome !== 'pending') this.#entries.delete(id);
		}
		// Requests still pending (none, unless the session was cut short) stop being shown.
		this.#session.clear();
		this.#emit();
	}

	#later(ms: number, fn: () => void): void {
		const t = setTimeout(() => {
			this.#timers.delete(t);
			fn();
		}, ms);
		this.#timers.add(t);
	}

	#clearTimers(): void {
		this.#showQueued = false;
		for (const t of this.#timers) clearTimeout(t);
		this.#timers.clear();
	}

	#emit(): void {
		const s = this.snapshot();
		for (const l of this.#listeners) l(s);
	}
}

export { operationName } from './proxyProtocol.ts';

/** `season=2026 code=USMIC1`: scalar variables only, long values shortened. */
export function formatArgs(variables: unknown): string {
	if (!variables || typeof variables !== 'object') return '';
	return Object.entries(variables as Record<string, unknown>)
		.filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')
		.map(([k, v]) => {
			const s = String(v);
			return `${k}=${s.length > 24 ? `${s.slice(0, 23)}…` : s}`;
		})
		.join(' ');
}

/** `412 ms`, `1.4 s`. */
export function formatMs(ms: number): string {
	return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

/** `830 B`, `18.2 kB`, `1.3 MB`. */
export function formatBytes(bytes: number): string {
	if (bytes < 1000) return `${bytes} B`;
	if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(1)} kB`;
	return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/** The app-wide log that `query()` reports to. Starts armed for the first page load. */
export const requestLog = new RequestLog();
if (typeof window !== 'undefined') requestLog.navigate(location.pathname + location.search);
