import './styles/tokens.css';
import './styles/base.css';
import './styles/background.css';
import './styles/leaves.css';
import './styles/navDock.css';

import { AssetManager } from './modules/assetManager';
import { BackgroundScene } from './modules/backgroundScene';
import { LeafController } from './modules/leafController';
import { NavigationDock } from './modules/navigationDock';
import { ParallaxController } from './modules/parallaxController';
import { ThemeController } from './modules/themeController';

function bootstrap(): void {
  const assetManager = new AssetManager();
  const themeController = new ThemeController();
  const backgroundScene = new BackgroundScene(themeController.getTheme(), assetManager);
  const parallaxController = new ParallaxController(backgroundScene.getStageElement());

  const leafStage = document.getElementById('leaf-stage');
  const leafController = leafStage ? new LeafController(leafStage) : null;

  const navMount = document.getElementById('nav-dock-mount');
  const themeAnnouncer = document.getElementById('theme-announcer');
  const navAnnouncer = document.getElementById('nav-announcer');

  const navigationDock = navMount
    ? new NavigationDock({
        mountEl: navMount,
        themeController,
        themeAnnouncerEl: themeAnnouncer,
        navAnnouncerEl: navAnnouncer,
      })
    : null;

  themeController.subscribe(({ theme, immediate }) => {
    void backgroundScene.setTheme(theme, immediate);
  });

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      navigationDock?.destroy();
      leafController?.destroy();
      parallaxController.destroy();
      backgroundScene.destroy();
      assetManager.destroy();
    });
  }
}

bootstrap();
