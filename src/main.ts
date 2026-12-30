import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/geist/latin-400.css';
import '@fontsource/geist/latin-500.css';
import '@fontsource/geist/latin-600.css';
import '@fontsource/newsreader/latin-400.css';
import '@fontsource/newsreader/latin-400-italic.css';

import './styles/tokens.css';
import './styles/typography.css';
import './styles/base.css';
import './styles/background.css';
import './styles/leaves.css';
import './styles/navDock.css';
import './styles/portfolio.css';

import { AssetManager } from './modules/assetManager';
import { BackgroundScene } from './modules/backgroundScene';
import { LeafController } from './modules/leafController';
import { NavigationDock } from './modules/navigationDock';
import { ParallaxController } from './modules/parallaxController';
import { renderPortfolioInterior } from './modules/portfolioInterior';
import { SmoothScrollController } from './modules/smoothScroll';
import { ThemeController } from './modules/themeController';

function bootstrap(): void {
  const assetManager = new AssetManager();
  const themeController = new ThemeController();
  const backgroundScene = new BackgroundScene(themeController.getTheme(), assetManager);
  const parallaxController = new ParallaxController(backgroundScene.getStageElement());
  const smoothScroll = new SmoothScrollController();

  const leafStage = document.getElementById('leaf-stage');
  const leafController = leafStage ? new LeafController(leafStage) : null;

  const appShell = document.querySelector<HTMLElement>('.app-shell');
  const unmountInterior = appShell ? renderPortfolioInterior(appShell) : null;

  const onAnchorClick = (event: MouseEvent): void => {
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const id = anchor.getAttribute('href')?.slice(1);
    if (!id) return;
    if (id === 'home') {
      event.preventDefault();
      smoothScroll.scrollToTop();
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      event.preventDefault();
      smoothScroll.scrollToElement(target);
    }
  };
  appShell?.addEventListener('click', onAnchorClick);

  const navMount = document.getElementById('nav-dock-mount');
  const themeAnnouncer = document.getElementById('theme-announcer');
  const navAnnouncer = document.getElementById('nav-announcer');

  const navigationDock = navMount
    ? new NavigationDock({
        mountEl: navMount,
        themeController,
        themeAnnouncerEl: themeAnnouncer,
        navAnnouncerEl: navAnnouncer,
        scrollToSection: (id: string) => {
          if (id === 'home') {
            smoothScroll.scrollToTop();
            return;
          }
          const section = document.getElementById(id);
          if (section) {
            smoothScroll.scrollToElement(section);
          }
        },
      })
    : null;

  themeController.subscribe(({ theme, immediate }) => {
    void backgroundScene.setTheme(theme, immediate);
  });

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      appShell?.removeEventListener('click', onAnchorClick);
      navigationDock?.destroy();
      unmountInterior?.();
      leafController?.destroy();
      smoothScroll.destroy();
      parallaxController.destroy();
      backgroundScene.destroy();
      assetManager.destroy();
    });
  }
}

bootstrap();
