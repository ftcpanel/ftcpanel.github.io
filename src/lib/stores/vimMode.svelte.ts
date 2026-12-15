const KEY = 'ftcpanel:vim-mode';

function load(): boolean {
	if (typeof localStorage === 'undefined') return true;
	// On unless turned off in settings.
	return localStorage.getItem(KEY) !== 'off';
}

class VimModeStore {
	enabled = $state(load());

	set(on: boolean) {
		this.enabled = on;
		localStorage.setItem(KEY, on ? 'on' : 'off');
	}
}

/** Vim-style keyboard navigation (hjkl, gg/G, / search, ? help). Stored on this device only. */
export const vimMode = new VimModeStore();
