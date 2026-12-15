// The season the whole site shows. Defaults to the current season; switching it in settings makes
// team pages, events, leaderboards, compare and the global breakdown read that season instead.
// Stored on this device. Event pages carry their own season in the URL (/events/2024/CODE).

import { CURRENT_SEASON, SEASONS, seasonInfo } from '#lib/seasons/index.ts';

const KEY = 'ftcpanel:season';

function saved(): number {
	try {
		const n = Number(localStorage.getItem(KEY));
		return SEASONS.includes(n) ? n : CURRENT_SEASON;
	} catch {
		return CURRENT_SEASON;
	}
}

class SeasonStore {
	current = $state<number>(typeof localStorage !== 'undefined' ? saved() : CURRENT_SEASON);

	/** True when looking at a past season (the site shows a "viewing 2024" chip). */
	get isPast(): boolean {
		return this.current !== CURRENT_SEASON;
	}

	get info() {
		return seasonInfo(this.current);
	}

	set(season: number) {
		if (!SEASONS.includes(season)) return;
		this.current = season;
		try {
			if (season === CURRENT_SEASON) localStorage.removeItem(KEY);
			else localStorage.setItem(KEY, String(season));
		} catch {
			// Private mode: the choice lasts for this visit only.
		}
	}
}

export const activeSeason = new SeasonStore();

