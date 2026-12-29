import { THEME_CONFIG } from '../config/animation';
import type { Theme, ThemeChangeEvent, ThemeSource } from '../types/theme';

type ThemeListener = (event: ThemeChangeEvent) => void;

export function resolveThemeByLocalTime(date: Date = new Date()): Theme {
  const hour = date.getHours();
  return hour >= THEME_CONFIG.dayStartHour && hour < THEME_CONFIG.nightStartHour
    ? 'day'
    : 'night';
}

function readStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_CONFIG.storageKey);
    return value === 'day' || value === 'night' ? value : null;
  } catch {
    return null;
  }
}

function persistTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_CONFIG.storageKey, theme);
  } catch {
    /* Ignore storage failures in private or restricted browsing modes */
  }
}

/**
 * Shared single-source-of-truth theme controller.
 * Future navigation, typography, and glass surfaces subscribe here or read
 * CSS custom properties bound to html[data-theme="day" | "night"].
 */
export class ThemeController {
  private currentTheme: Theme;
  private source: ThemeSource;
  private readonly listeners = new Set<ThemeListener>();

  constructor() {
    const bootstrapTheme = document.documentElement.dataset.theme;
    const bootstrapSource = document.documentElement.dataset.themeSource;

    if (bootstrapTheme === 'day' || bootstrapTheme === 'night') {
      this.currentTheme = bootstrapTheme;
      this.source = bootstrapSource === 'user' ? 'user' : 'time';
    } else {
      const stored = readStoredTheme();
      if (stored) {
        this.currentTheme = stored;
        this.source = 'user';
      } else {
        this.currentTheme = resolveThemeByLocalTime();
        this.source = 'time';
      }
    }

    this.applyRootAttributes(this.currentTheme, this.source);
  }

  getTheme(): Theme {
    return this.currentTheme;
  }

  getSource(): ThemeSource {
    return this.source;
  }

  setTheme(
    nextTheme: Theme,
    options: { persist?: boolean; immediate?: boolean } = {},
  ): void {
    const { persist = true, immediate = false } = options;

    if (nextTheme === this.currentTheme) {
      if (persist) {
        this.source = 'user';
        persistTheme(nextTheme);
        this.applyRootAttributes(nextTheme, this.source);
      }
      return;
    }

    const previousTheme = this.currentTheme;
    this.currentTheme = nextTheme;
    this.source = persist ? 'user' : 'time';

    if (persist) {
      persistTheme(nextTheme);
    }

    this.applyRootAttributes(nextTheme, this.source);

    const event: ThemeChangeEvent = {
      theme: nextTheme,
      previousTheme,
      source: this.source,
      immediate,
    };

    for (const listener of this.listeners) {
      listener(event);
    }
  }

  toggleTheme(): Theme {
    const nextTheme: Theme = this.currentTheme === 'day' ? 'night' : 'day';
    this.setTheme(nextTheme, { persist: true });
    return nextTheme;
  }

  subscribe(listener: ThemeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private applyRootAttributes(theme: Theme, source: ThemeSource): void {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.themeSource = source;
    root.style.colorScheme = theme === 'night' ? 'dark' : 'light';

    const metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.content = THEME_CONFIG.themeColors[theme];
    }
  }
}
