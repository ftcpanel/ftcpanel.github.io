import { describe, expect, it } from 'vitest';
import { advancementFlow, entryEvents, leagueName, levelOf, seasonLabel, type FlowEvent } from './advancement.ts';

describe('levelOf', () => {
	it('maps FTC Scout event types to advancement levels', () => {
		expect(levelOf('LeagueMeet')).toBe('league');
		expect(levelOf('LeagueTournament')).toBe('entry');
		expect(levelOf('Qualifier')).toBe('entry');
		expect(levelOf('SuperQualifier')).toBe('sqt');
		expect(levelOf('Championship')).toBe('rcmp');
		expect(levelOf('Pilot')).toBe('rcmp');
		expect(levelOf('Premier')).toBe('premier');
		expect(levelOf('FIRSTChampionship')).toBe('worlds');
		expect(levelOf('Scrimmage')).toBeNull();
		expect(levelOf('NonAdvancement')).toBeNull();
	});
});

describe('entryEvents', () => {
	const ev = (code: string, type: string, start: string, regionCode = 'USWA') => ({ code, name: code, type, start, regionCode });
	it('makes the first three home-region QT/LT events eligible, oldest first', () => {
		const out = entryEvents(
			[
				ev('Q4', 'Qualifier', '2027-01-20'),
				ev('LM', 'LeagueMeet', '2026-10-01'),
				ev('Q1', 'Qualifier', '2026-11-01'),
				ev('OUT', 'Qualifier', '2026-11-15', 'USOR'),
				ev('LT', 'LeagueTournament', '2026-12-10'),
				ev('Q3', 'Qualifier', '2027-01-05'),
				ev('CMP', 'Championship', '2027-02-28')
			],
			'USWA'
		);
		expect(out.map((e) => [e.event.code, e.reason])).toEqual([
			['Q1', 'eligible'],
			['OUT', 'out-of-region'],
			['LT', 'eligible'],
			['Q3', 'eligible'],
			['Q4', 'after-third']
		]);
	});
});

describe('leagueName', () => {
	it('derives a league name from its events', () => {
		expect(leagueName('HAWK', ['Hawking League Meet 1', 'Hawking League Tournament'])).toBe('Hawking League');
		expect(leagueName('OR', ['Orca Meet 2'])).toBe('Orca League');
		expect(leagueName('X', [])).toBe('League X');
	});
});

describe('advancementFlow', () => {
	const e = (code: string, type: string, teams: number[], leagueCode: string | null = null): FlowEvent => ({
		code,
		name: code === 'CMP' ? 'Washington Championship' : code,
		type,
		leagueCode,
		start: '2026-01-01',
		teams
	});
	// League A: 1-4, league B: 5-8, qualifier-only: 9-10.
	const region = [
		e('A1', 'LeagueMeet', [1, 2, 3, 4], 'A'),
		e('AT', 'LeagueTournament', [1, 2, 3, 4], 'A'),
		e('B1', 'LeagueMeet', [5, 6, 7, 8], 'B'),
		e('Q', 'Qualifier', [9, 10, 5]),
		e('SQ', 'SuperQualifier', [1, 2, 5, 9]),
		e('CMP', 'Championship', [1, 5, 9]),
		e('SCRIM', 'Scrimmage', [11])
	];

	it("counts teams per level, grouped by the viewer's league", () => {
		// Team 2 went to a Premier Event without reaching the championship: not counted as advancing.
		const f = advancementFlow(region, [1], [5, 1, 2], 'A');
		const nodes = Object.fromEntries(f.nodes.map((n) => [n.id, [n.label, n.teams]]));
		expect(nodes).toEqual({
			'my-league': ['A1 League', 4],
			leagues: ['Other leagues', 4],
			qualifiers: ['Qualifiers only', 2],
			sqt: ['Super Qualifiers', 4],
			rcmp: ['Washington Championship', 3],
			worlds: ['FIRST Championship', 1],
			premier: ['Premier Events', 1]
		});
		expect(f.entrants).toBe(10);
		expect(f.reached['my-league']).toEqual({ start: 4, sqt: 2, rcmp: 1, worlds: 1, premier: 0 });
		expect(f.reached.qualifiers).toEqual({ start: 2, sqt: 1, rcmp: 1, worlds: 0, premier: 0 });
		const links = Object.fromEntries(f.links.map((l) => [`${l.source}>${l.target}`, l.value]));
		expect(links).toEqual({
			'my-league>sqt': 2,
			'leagues>sqt': 1,
			'qualifiers>sqt': 1,
			'sqt>rcmp': 3,
			'rcmp>worlds': 1,
			'rcmp>premier': 1
		});
	});

	it('groups all leagues together without a viewer league', () => {
		const f = advancementFlow(region, [], [], null);
		expect(f.nodes.find((n) => n.id === 'leagues')!.teams).toBe(8);
		expect(f.nodes.some((n) => n.id === 'my-league')).toBe(false);
	});

	it('handles a season with no results yet', () => {
		const f = advancementFlow([e('A1', 'LeagueMeet', [], 'A')], [], [], 'A');
		expect(f.nodes).toEqual([]);
		expect(f.links).toEqual([]);
	});
});

describe('seasonLabel', () => {
	it('formats seasons', () => {
		expect(seasonLabel(2025)).toBe('2025–26');
		expect(seasonLabel(2099)).toBe('2099–00');
	});
});
