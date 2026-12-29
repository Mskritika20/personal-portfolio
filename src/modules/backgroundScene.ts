import { AssetManager, getBackgroundUrl, getCelestialUrl } from './assetManager';
import { CelestialTransition } from './celestialTransition';
import type { Theme, ViewportVariant } from '../types/theme';

export class BackgroundScene {
  private readonly dayLayer: HTMLImageElement;
  private readonly nightLayer: HTMLImageElement;
  private readonly sunSprite: HTMLImageElement;
  private readonly moonSprite: HTMLImageElement;
  private readonly stage: HTMLElement;
  private readonly lightWash: HTMLElement;
  private readonly celestialSlot: HTMLElement;
  private readonly assetManager: AssetManager;
  private readonly transition: CelestialTransition;
  private readonly cleanupVariantListener: () => void;

  private activeVariant: ViewportVariant;
  private currentTheme: Theme;
  private requestSeq = 0;

  constructor(initialTheme: Theme, assetManager: AssetManager) {
    const stage = document.querySelector<HTMLElement>('.bg-scene__stage');
    const dayLayer = document.querySelector<HTMLImageElement>('[data-theme-layer="day"]');
    const nightLayer = document.querySelector<HTMLImageElement>('[data-theme-layer="night"]');
    const sunSprite = document.querySelector<HTMLImageElement>('[data-celestial="sun"]');
    const moonSprite = document.querySelector<HTMLImageElement>('[data-celestial="moon"]');
    const lightWash = document.querySelector<HTMLElement>('.bg-scene__light-wash');
    const celestialSlot = document.querySelector<HTMLElement>('[data-celestial-slot]');

    if (
      !stage ||
      !dayLayer ||
      !nightLayer ||
      !sunSprite ||
      !moonSprite ||
      !lightWash ||
      !celestialSlot
    ) {
      throw new Error('Background scene DOM structure is missing.');
    }

    this.stage = stage;
    this.dayLayer = dayLayer;
    this.nightLayer = nightLayer;
    this.sunSprite = sunSprite;
    this.moonSprite = moonSprite;
    this.lightWash = lightWash;
    this.celestialSlot = celestialSlot;
    this.assetManager = assetManager;
    this.currentTheme = initialTheme;
    this.activeVariant = assetManager.getActiveVariant();

    this.transition = new CelestialTransition({
      dayLayer: this.dayLayer,
      nightLayer: this.nightLayer,
      sunSprite: this.sunSprite,
      moonSprite: this.moonSprite,
      lightWash: this.lightWash,
      celestialSlot: this.celestialSlot,
    });

    this.syncActiveLayer(this.currentTheme, this.activeVariant);
    this.transition.applyInstant(this.currentTheme);

    // Preload ONLY the alternate theme's clean plate + sprite after critical load
    this.assetManager.scheduleAlternatePreload(this.currentTheme, this.activeVariant);

    // Swap cleanly if the user rotates their phone or resizes across portrait/landscape
    this.cleanupVariantListener = this.assetManager.onVariantChange((nextVariant) => {
      void this.handleVariantChange(nextVariant);
    });
  }

  getStageElement(): HTMLElement {
    return this.stage;
  }

  getVariant(): ViewportVariant {
    return this.activeVariant;
  }

  /**
   * Ensures both the target clean plate and its celestial sprite are decoded
   * directly on their DOM <img> elements before triggering the 2800ms timeline.
   */
  async setTheme(nextTheme: Theme, immediate = false): Promise<void> {
    const seq = ++this.requestSeq;
    const variant = this.activeVariant;
    const targetUrl = getBackgroundUrl(nextTheme, variant);
    const targetSpriteUrl = getCelestialUrl(nextTheme);
    const targetLayer = this.getLayer(nextTheme);
    const targetSprite = this.getSprite(nextTheme);
    const neededSwap =
      targetLayer.getAttribute('src') !== targetUrl ||
      targetSprite.getAttribute('src') !== targetSpriteUrl;

    try {
      await Promise.all([
        this.assetManager.ensureImageReady(nextTheme, variant),
        this.assetManager.ensureCelestialReady(nextTheme),
      ]);
    } catch (error) {
      console.error(error);
      return;
    }

    if (seq !== this.requestSeq) {
      return;
    }

    if (neededSwap) {
      // Allow one frame for newly assigned textures to upload before animating
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      if (seq !== this.requestSeq) {
        return;
      }
    }

    this.currentTheme = nextTheme;

    if (immediate) {
      this.transition.applyInstant(nextTheme);
    } else {
      await this.transition.transitionTo(nextTheme, variant);
    }
  }

  private getLayer(theme: Theme): HTMLImageElement {
    return theme === 'day' ? this.dayLayer : this.nightLayer;
  }

  private getSprite(theme: Theme): HTMLImageElement {
    return theme === 'day' ? this.sunSprite : this.moonSprite;
  }

  private syncActiveLayer(theme: Theme, variant: ViewportVariant): void {
    const activeUrl = getBackgroundUrl(theme, variant);
    const activeLayer = this.getLayer(theme);
    const activeSpriteUrl = getCelestialUrl(theme);
    const activeSprite = this.getSprite(theme);

    if (activeLayer.getAttribute('src') !== activeUrl) {
      activeLayer.setAttribute('fetchpriority', 'high');
      activeLayer.src = activeUrl;
    }
    if (activeSprite.getAttribute('src') !== activeSpriteUrl) {
      activeSprite.src = activeSpriteUrl;
    }

    this.assetManager.markLoaded(activeUrl);
    this.assetManager.markLoaded(activeSpriteUrl);
    document.documentElement.dataset.bgVariant = variant;
  }

  private async handleVariantChange(nextVariant: ViewportVariant): Promise<void> {
    if (nextVariant === this.activeVariant) {
      return;
    }

    this.activeVariant = nextVariant;
    document.documentElement.dataset.bgVariant = nextVariant;

    const activeTheme = this.currentTheme;
    const altTheme: Theme = activeTheme === 'day' ? 'night' : 'day';
    const activeUrl = getBackgroundUrl(activeTheme, nextVariant);
    const altUrl = getBackgroundUrl(altTheme, nextVariant);
    const activeLayer = this.getLayer(activeTheme);
    const altLayer = this.getLayer(altTheme);

    try {
      await this.assetManager.ensureImageReady(activeTheme, nextVariant);
      if (this.activeVariant !== nextVariant) {
        return;
      }
      if (activeLayer.getAttribute('src') !== activeUrl) {
        activeLayer.src = activeUrl;
      }
      // Keep the alternate layer aligned to the new viewport variant as well
      if (altLayer.getAttribute('src') && altLayer.getAttribute('src') !== altUrl) {
        void this.assetManager.ensureImageReady(altTheme, nextVariant).catch(() => undefined);
      }
      this.assetManager.scheduleAlternatePreload(this.currentTheme, nextVariant);
    } catch (error) {
      console.error(error);
    }
  }

  destroy(): void {
    this.cleanupVariantListener();
    this.transition.destroy();
  }
}
