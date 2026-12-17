/** Player's globe preferences, remembered in localStorage. */
export interface Settings {
  /** White dots marking tiny countries. */
  dots: boolean;
  /** White border lines between countries. */
  borders: boolean;
  /** Slow spin while idle (before a game and on the results screen). */
  spin: boolean;
}

const KEY = 'globechan:settings';
export const DEFAULTS: Settings = { dots: false, borders: true, spin: true };

export function loadSettings(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode: settings just won't be remembered */
  }
}
