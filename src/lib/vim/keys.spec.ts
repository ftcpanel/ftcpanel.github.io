import { describe, expect, it } from 'vitest';
import { findAll, isCaseSensitive, isTypingTarget, resolveKey } from './keys.ts';

describe('resolveKey', () => {
	it('maps single keys', () => {
		expect(resolveKey('j', null)).toEqual({ action: 'down', pending: null });
		expect(resolveKey('G', null)).toEqual({ action: 'bottom', pending: null });
		expect(resolveKey('?', null)).toEqual({ action: 'help', pending: null });
		expect(resolveKey('x', null)).toEqual({ action: null, pending: null });
	});

	it('reads gg as top', () => {
		const first = resolveKey('g', null);
		expect(first).toEqual({ action: null, pending: 'g' });
		expect(resolveKey('g', first.pending)).toEqual({ action: 'top', pending: null });
	});

	it('drops a lone g and reads the next key on its own', () => {
		expect(resolveKey('j', 'g')).toEqual({ action: 'down', pending: null });
	});
});

describe('smartcase', () => {
	it('is case-insensitive for lowercase queries', () => {
		expect(isCaseSensitive('opr')).toBe(false);
		expect(findAll('OPR opr Opr', 'opr')).toEqual([0, 4, 8]);
	});

	it('is case-sensitive once the query has an uppercase letter', () => {
		expect(isCaseSensitive('Opr')).toBe(true);
		expect(findAll('OPR opr Opr', 'Opr')).toEqual([8]);
	});

	it('treats digits and symbols as lowercase', () => {
		expect(isCaseSensitive('23381')).toBe(false);
		expect(findAll('team 23381 and 23381', '23381')).toEqual([5, 15]);
	});

	it('returns no matches for an empty query and does not overlap', () => {
		expect(findAll('aaa', '')).toEqual([]);
		expect(findAll('aaaa', 'aa')).toEqual([0, 2]);
	});
});

describe('isTypingTarget', () => {
	it('blocks text fields, selects and editable regions', () => {
		expect(isTypingTarget({ tagName: 'INPUT', type: 'search' })).toBe(true);
		expect(isTypingTarget({ tagName: 'INPUT', type: 'text' })).toBe(true);
		expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true);
		expect(isTypingTarget({ tagName: 'SELECT' })).toBe(true);
		expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
		expect(isTypingTarget({ tagName: 'DIV', getAttribute: () => 'combobox' })).toBe(true);
	});

	it('lets keys through on buttons, links, checkboxes and the page', () => {
		expect(isTypingTarget({ tagName: 'INPUT', type: 'checkbox' })).toBe(false);
		expect(isTypingTarget({ tagName: 'BUTTON' })).toBe(false);
		expect(isTypingTarget({ tagName: 'A', getAttribute: () => null })).toBe(false);
		expect(isTypingTarget(null)).toBe(false);
	});
});
