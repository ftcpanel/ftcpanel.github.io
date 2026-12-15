import type { EventInfo, LocalEvent } from './db.ts';

/** How long after an event's last day we keep refetching it, to catch late score edits. */
export const AFTER_END_DAYS = 2;
/** Minimum time between refetches of a recently finished (not ongoing) event. */
export const FINISHED_REFETCH_MIN = 120;

const DAY = 86_400_000;

/** Calendar date (YYYY-MM-DD, UTC) `days` from `now`. */
export function isoDate(now: Date, days = 0): string {
	return new Date(now.getTime() + days * DAY).toISOString().slice(0, 10);
}

/** Why an event gets (re)fetched; logged as counts so a resumed backfill is easy to read. */
export type RefreshReason = 'forced' | 'new' | 'rp-backfill' | 'ongoing' | 'changed' | 'recent';

/**
 * Why the ingest should (re)fetch an event's matches, or null to skip it. FTC Scout has no "changed
 * since" query, so:
 *   - never-fetched events with matches: 'new' (this is also the first backfill, and how a stopped run
 *     resumes: every event is committed as it's stored, so only the unstored ones come back);
 *   - full runs only: stored before RP flags were kept, 'rp-backfill' (one time, inside the full-run budget);
 *   - ongoing events: every run;
 *   - FTC Scout's updatedAt moved since our fetch: 'changed';
 *   - within AFTER_END_DAYS of the last day: at most every FINISHED_REFETCH_MIN minutes, 'recent'.
 */
export function refreshReason(e: EventInfo, local: LocalEvent | undefined, now: Date, all = false, full = false): RefreshReason | null {
	if (!e.hasMatches) return null;
	if (all) return 'forced';
	if (!local?.fetchedAt) return 'new';
	if (full && local.missingRp) return 'rp-backfill';
	if (e.ongoing) return 'ongoing';
	if (local.fetchedUpdatedAt !== e.updatedAt) return 'changed';
	if (e.end >= isoDate(now, -AFTER_END_DAYS) && now.getTime() - Date.parse(local.fetchedAt) >= FINISHED_REFETCH_MIN * 60_000) {
		return 'recent';
	}
	return null;
}

export function needsRefresh(e: EventInfo, local: LocalEvent | undefined, now: Date, all = false, full = false): boolean {
	return refreshReason(e, local, now, all, full) !== null;
}
