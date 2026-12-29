import { MOBILE_MEDIA_QUERY, PRELOAD_CONFIG } from '../config/animation';
import type { Theme, ViewportVariant } from '../types/theme';

export function getBackgroundUrl(theme: Theme, variant: ViewportVariant): string {
  return `/backgrounds/${theme}-${variant}-v2.webp`;
}

export function getCelestialUrl(theme: Theme): string {
  return theme === 'day' ? '/backgrounds/sun-sprite-v2.webp' : '/backgrounds/moon-sprite-v2.webp';
}

export function getAlternateTheme(theme: Theme): Theme {
  return theme === 'day' ? 'night' : 'day';
}

export class AssetManager {
  private readonly mediaQuery: MediaQueryList;
  private readonly readyCache = new Map<string, Promise<string>>();
  private readonly loadedUrls = new Set<string>();
  private idleHandle: number | null = null;
  private timeoutHandle: number | null = null;

  constructor() {
    this.mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
  }

  getActiveVariant(): ViewportVariant {
    return this.mediaQuery.matches ? 'mobile' : 'desktop';
  }

  onVariantChange(callback: (variant: ViewportVariant) => void): () => void {
    const handler = (event: MediaQueryListEvent): void => {
      callback(event.matches ? 'mobile' : 'desktop');
    };

    if (typeof this.mediaQuery.addEventListener === 'function') {
      this.mediaQuery.addEventListener('change', handler);
      return () => this.mediaQuery.removeEventListener('change', handler);
    }

    // Legacy Safari fallback
    this.mediaQuery.addListener(handler);
    return () => this.mediaQuery.removeListener(handler);
  }

  getLoadedUrls(): string[] {
    return Array.from(this.loadedUrls);
  }

  markLoaded(url: string): void {
    this.loadedUrls.add(url);
  }

  /**
   * Ensures the requested clean landscape plate is downloaded and decoded
   * directly on its DOM <img> element so its GPU texture is warm before animating.
   */
  ensureImageReady(theme: Theme, variant: ViewportVariant): Promise<string> {
    const url = getBackgroundUrl(theme, variant);
    const domImg = document.querySelector<HTMLImageElement>(
      `[data-theme-layer="${theme}"]`,
    );
    return this.ensureUrlReady(url, domImg);
  }

  /**
   * Ensures the requested transparent celestial sprite (sun/moon) is downloaded
   * and decoded directly on its DOM <img> element before animating.
   */
  ensureCelestialReady(theme: Theme): Promise<string> {
    const url = getCelestialUrl(theme);
    const kind = theme === 'day' ? 'sun' : 'moon';
    const domImg = document.querySelector<HTMLImageElement>(`[data-celestial="${kind}"]`);
    return this.ensureUrlReady(url, domImg);
  }

  private ensureUrlReady(url: string, domImg: HTMLImageElement | null): Promise<string> {
    const existing = this.readyCache.get(url);
    if (existing) {
      return existing;
    }

    const promise = new Promise<string>((resolve, reject) => {
      const target = domImg ?? new Image();

      const finish = (): void => {
        this.loadedUrls.add(url);
        if (typeof target.decode === 'function') {
          target.decode().then(() => resolve(url), () => resolve(url));
        } else {
          resolve(url);
        }
      };

      if (target.getAttribute('src') === url && target.complete && target.naturalWidth > 0) {
        finish();
        return;
      }

      const onLoad = (): void => {
        cleanup();
        finish();
      };
      const onError = (): void => {
        cleanup();
        this.readyCache.delete(url);
        reject(new Error(`Failed to load background asset: ${url}`));
      };
      const cleanup = (): void => {
        target.removeEventListener('load', onLoad);
        target.removeEventListener('error', onError);
      };

      target.decoding = 'async';
      target.addEventListener('load', onLoad, { once: true });
      target.addEventListener('error', onError, { once: true });
      target.src = url;
    });

    this.readyCache.set(url, promise);
    return promise;
  }

  /**
   * Schedules a quiet preload and DOM-level decode of ONLY the alternate theme's
   * plate and sprite for the active viewport variant, well past critical load.
   */
  scheduleAlternatePreload(activeTheme: Theme, variant: ViewportVariant): void {
    this.cancelScheduledPreload();
    const alternate = getAlternateTheme(activeTheme);

    const runPreload = (): void => {
      this.idleHandle = null;
      this.timeoutHandle = null;
      void Promise.all([
        this.ensureImageReady(alternate, variant),
        this.ensureCelestialReady(alternate),
      ]).catch(() => {
        /* Retried on demand if user attempts to toggle */
      });
    };

    const scheduleIdle = (): void => {
      const requestIdle = (
        window as Window & {
          requestIdleCallback?: (
            cb: IdleRequestCallback,
            opts?: IdleRequestOptions,
          ) => number;
        }
      ).requestIdleCallback;

      if (typeof requestIdle === 'function') {
        this.idleHandle = requestIdle(() => runPreload(), {
          timeout: PRELOAD_CONFIG.idleTimeoutMs,
        });
      } else {
        this.timeoutHandle = window.setTimeout(runPreload, PRELOAD_CONFIG.fallbackDelayMs);
      }
    };

    const waitForActiveThenLoad = (): void => {
      void Promise.all([
        this.ensureImageReady(activeTheme, variant),
        this.ensureCelestialReady(activeTheme),
      ])
        .catch(() => undefined)
        .finally(() => {
          this.timeoutHandle = window.setTimeout(() => {
            this.timeoutHandle = null;
            scheduleIdle();
          }, PRELOAD_CONFIG.settleDelayMs);
        });
    };

    if (document.readyState === 'complete') {
      waitForActiveThenLoad();
    } else {
      window.addEventListener('load', waitForActiveThenLoad, { once: true });
    }
  }

  cancelScheduledPreload(): void {
    const cancelIdle = (
      window as Window & { cancelIdleCallback?: (id: number) => void }
    ).cancelIdleCallback;

    if (this.idleHandle !== null && typeof cancelIdle === 'function') {
      cancelIdle(this.idleHandle);
      this.idleHandle = null;
    }

    if (this.timeoutHandle !== null) {
      window.clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }

  destroy(): void {
    this.cancelScheduledPreload();
  }
}
