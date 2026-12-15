/** Pure helpers for vim mode: key mapping, smartcase search and the "am I typing?" check. */

export type VimAction =
	| 'down'
	| 'up'
	| 'left'
	| 'right'
	| 'halfDown'
	| 'halfUp'
	| 'top'
	| 'bottom'
	| 'search'
	| 'next'
	| 'prev'
	| 'back'
	| 'forward'
	| 'help';

/** Window for the second key of a two-key sequence such as gg, in ms (vim's default timeoutlen is 1000). */
export const SEQUENCE_MS = 1000;

/** Single-key bindings. `g` is handled as a prefix (gg) by {@link resolveKey}. */
const SINGLE: Record<string, VimAction> = {
	j: 'down',
	k: 'up',
	h: 'left',
	l: 'right',
	d: 'halfDown',
	u: 'halfUp',
	G: 'bottom',
	'/': 'search',
	n: 'next',
	N: 'prev',
	H: 'back',
	L: 'forward',
	'?': 'help'
};

/**
 * Maps a key press to an action, given the previous unfinished key (`'g'` or `null`).
 * Returns the action, if any, and the new pending key.
 */
export function resolveKey(key: string, pending: string | null): { action: VimAction | null; pending: string | null } {
	if (pending === 'g') {
		if (key === 'g') return { action: 'top', pending: null };
		// Anything else drops the g and is read on its own, like vim does after a timeout.
	}
	if (key === 'g') return { action: null, pending: 'g' };
	return { action: SINGLE[key] ?? null, pending: null };
}

/** Smartcase: a query with an uppercase letter matches case exactly; an all-lowercase one ignores case. */
export function isCaseSensitive(query: string): boolean {
	return query !== query.toLowerCase();
}

/** Start offsets of every non-overlapping match of `query` in `text`, using smartcase. */
export function findAll(text: string, query: string, caseSensitive = isCaseSensitive(query)): number[] {
	if (!query) return [];
	const hay = caseSensitive ? text : text.toLowerCase();
	const needle = caseSensitive ? query : query.toLowerCase();
	const out: number[] = [];
	for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) out.push(i);
	return out;
}

/** Input types that take typed text; checkboxes, radios and buttons don't, so keys still work there. */
const TEXT_INPUTS = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', 'date', 'datetime-local', 'month', 'time', 'week', '']);

interface ElementLike {
	tagName?: string;
	isContentEditable?: boolean;
	type?: string;
	getAttribute?(name: string): string | null;
}

/** True when keys typed at `el` belong to a text field, select or editable region, not to vim mode. */
export function isTypingTarget(el: ElementLike | null | undefined): boolean {
	if (!el) return false;
	if (el.isContentEditable) return true;
	const tag = el.tagName?.toUpperCase();
	if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
	if (tag === 'INPUT') return TEXT_INPUTS.has((el.type ?? '').toLowerCase());
	const role = el.getAttribute?.('role');
	return role === 'textbox' || role === 'combobox' || role === 'searchbox';
}
