export type Theme = 'day' | 'night';

export type ThemeSource = 'user' | 'time';

export type ViewportVariant = 'mobile' | 'desktop';

export type TransitionDirection = 'day-to-night' | 'night-to-day';

export interface ThemeChangeEvent {
  theme: Theme;
  previousTheme: Theme;
  source: ThemeSource;
  immediate: boolean;
}

export interface InitialBgBootstrap {
  theme: Theme;
  source: ThemeSource;
  variant: ViewportVariant;
  url: string;
  celestialUrl?: string;
}

declare global {
  interface Window {
    __INITIAL_BG__?: InitialBgBootstrap;
  }
}
