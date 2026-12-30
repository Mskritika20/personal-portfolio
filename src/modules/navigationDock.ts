import { REDUCED_MOTION_QUERY } from '../config/animation';
import { NAV_ITEMS, type NavItemConfig } from '../config/navigation';
import type { Theme } from '../types/theme';
import { renderNavIcon } from './navIcons';
import type { ThemeController } from './themeController';

export interface NavigationDockOptions {
  mountEl: HTMLElement;
  themeController: ThemeController;
  themeAnnouncerEl: HTMLElement | null;
  navAnnouncerEl: HTMLElement | null;
  scrollToSection?: (id: string) => void;
}

/**
 * Single responsive translucent navigation dock with:
 * - Icon-only portfolio destinations linked strictly to real sections
 * - Smooth sliding raised-glass active indicator
 * - Deterministic rAF-throttled passive scroll-spy tracking across viewports
 * - Integrated Sun/Moon theme toggle bound directly to ThemeController
 */
export class NavigationDock {
  private readonly nav: HTMLElement;
  private readonly list: HTMLUListElement;
  private readonly themeButton: HTMLButtonElement;
  private readonly themeTooltip: HTMLSpanElement;
  private readonly itemElements = new Map<string, HTMLAnchorElement>();
  private readonly controls: HTMLElement[] = [];

  private readonly themeController: ThemeController;
  private readonly themeAnnouncer: HTMLElement | null;
  private readonly navAnnouncer: HTMLElement | null;
  private readonly scrollToSection: ((id: string) => void) | undefined;
  private readonly reducedMotionQuery: MediaQueryList;
  private readonly unsubscribeTheme: () => void;

  private resizeObserver: ResizeObserver | null = null;
  private trackedSections: Array<{ id: string; el: HTMLElement }> = [];
  private scrollSpyRaf: number | null = null;
  private activeId: string;
  private ignoreObserverUntil = 0;

  constructor(options: NavigationDockOptions) {
    this.themeController = options.themeController;
    this.themeAnnouncer = options.themeAnnouncerEl;
    this.navAnnouncer = options.navAnnouncerEl;
    this.scrollToSection = options.scrollToSection;
    this.reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY);

    const initialHash = window.location.hash.replace(/^#/, '');
    this.activeId = NAV_ITEMS.some((item) => item.id === initialHash)
      ? initialHash
      : NAV_ITEMS[0].id;

    // Semantic container
    const nav = document.createElement('nav');
    nav.className = 'nav-dock nav-dock--no-slide';
    nav.setAttribute('aria-label', 'Primary navigation');

    const list = document.createElement('ul');
    list.className = 'nav-dock__list';

    // Sliding active glass indicator (behind icons inside ul)
    const indicator = document.createElement('span');
    indicator.className = 'nav-dock__indicator';
    indicator.setAttribute('aria-hidden', 'true');
    list.appendChild(indicator);

    for (const item of NAV_ITEMS) {
      const li = document.createElement('li');
      li.className = 'nav-dock__list-item';

      const isAvailable = this.isSectionAvailable(item.id);
      const accessibleLabel = isAvailable
        ? item.label
        : `${item.label} (coming soon)`;

      const link = document.createElement('a');
      link.className = 'nav-dock__item';
      link.href = item.href;
      link.dataset.navId = item.id;
      link.dataset.available = String(isAvailable);
      link.setAttribute('aria-label', accessibleLabel);
      link.innerHTML = renderNavIcon(item.icon);

      if (!isAvailable) {
        link.setAttribute('aria-description', 'Section not yet implemented');
      }

      link.addEventListener('click', (event) => {
        this.handleItemClick(event, item);
      });

      const tooltip = document.createElement('span');
      tooltip.className = 'nav-dock__tooltip';
      tooltip.setAttribute('aria-hidden', 'true');
      tooltip.textContent = isAvailable ? item.label : `${item.label} · Coming soon`;

      li.appendChild(link);
      li.appendChild(tooltip);
      list.appendChild(li);

      this.itemElements.set(item.id, link);
      this.controls.push(link);
    }

    // Delicate vertical divider
    const divider = document.createElement('span');
    divider.className = 'nav-dock__divider';
    divider.setAttribute('role', 'separator');
    divider.setAttribute('aria-orientation', 'vertical');

    // Integrated Day/Night toggle bound directly to shared ThemeController
    const themeWrap = document.createElement('div');
    themeWrap.className = 'nav-dock__theme-wrap';

    const themeButton = document.createElement('button');
    themeButton.type = 'button';
    themeButton.id = 'theme-toggle';
    themeButton.className = 'nav-dock__theme-btn';
    themeButton.innerHTML = `${renderNavIcon('sun', 'nav-dock__theme-icon nav-dock__theme-icon--sun')}${renderNavIcon('moon', 'nav-dock__theme-icon nav-dock__theme-icon--moon')}`;
    themeButton.addEventListener('click', (event) => {
      this.themeController.toggleTheme();
      // Clear sticky focus ring/tooltip after pointer clicks while preserving keyboard focus
      if (event.detail > 0) {
        themeButton.blur();
      }
    });

    const themeTooltip = document.createElement('span');
    themeTooltip.className = 'nav-dock__tooltip';
    themeTooltip.setAttribute('aria-hidden', 'true');

    themeWrap.appendChild(themeButton);
    themeWrap.appendChild(themeTooltip);
    this.controls.push(themeButton);

    nav.appendChild(list);
    nav.appendChild(divider);
    nav.appendChild(themeWrap);

    nav.addEventListener('keydown', (event) => {
      this.handleKeyDown(event);
    });

    this.nav = nav;
    this.list = list;
    this.themeButton = themeButton;
    this.themeTooltip = themeTooltip;

    options.mountEl.appendChild(this.nav);

    this.setActive(this.activeId, false);
    this.syncThemeAccessibility(this.themeController.getTheme(), false);

    // Position indicator without sliding on initial paint, then enable smooth sliding
    this.positionIndicator(false);
    window.requestAnimationFrame(() => {
      this.nav.classList.remove('nav-dock--no-slide');
    });

    this.unsubscribeTheme = this.themeController.subscribe(({ theme }) => {
      this.syncThemeAccessibility(theme, true);
    });

    this.setupResizeTracking();
    this.setupSectionObserver();
  }

  setActive(id: string, announce = false): void {
    if (!this.itemElements.has(id)) {
      return;
    }

    this.activeId = id;
    for (const [itemId, link] of this.itemElements.entries()) {
      const isActive = itemId === id;
      link.classList.toggle('nav-dock__item--active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }

    this.positionIndicator(true);

    if (announce && this.navAnnouncer) {
      const item = NAV_ITEMS.find((entry) => entry.id === id);
      if (item) {
        const available = this.isSectionAvailable(item.id);
        this.navAnnouncer.textContent = available
          ? `Navigated to ${item.label}`
          : `${item.label} selected — section coming soon`;
      }
    }
  }

  /**
   * Re-checks section presence and syncs scroll-spy tracking in NAV_ITEMS order.
   */
  refreshSections(): void {
    const sections: Array<{ id: string; el: HTMLElement }> = [];
    for (const item of NAV_ITEMS) {
      const el = document.getElementById(item.id);
      const link = this.itemElements.get(item.id);
      const available = this.isSectionAvailable(item.id);

      if (link) {
        link.dataset.available = String(available);
        link.setAttribute(
          'aria-label',
          available ? item.label : `${item.label} (coming soon)`,
        );
        const tooltip = link.nextElementSibling;
        if (tooltip) {
          tooltip.textContent = available ? item.label : `${item.label} · Coming soon`;
        }
      }

      if (el) {
        sections.push({ id: item.id, el });
      }
    }

    this.trackedSections = sections;
    this.scheduleScrollSpy();
  }

  private readonly onScrollSpy = (): void => {
    this.scheduleScrollSpy();
  };

  private scheduleScrollSpy(): void {
    if (this.scrollSpyRaf !== null || this.trackedSections.length === 0) {
      return;
    }
    this.scrollSpyRaf = window.requestAnimationFrame(() => {
      this.scrollSpyRaf = null;
      this.updateActiveFromScroll();
    });
  }

  private updateActiveFromScroll(): void {
    if (
      this.trackedSections.length === 0 ||
      performance.now() < this.ignoreObserverUntil
    ) {
      return;
    }

    const scrollY = window.scrollY;
    const viewportH = window.innerHeight;
    const docH = document.documentElement.scrollHeight;

    let nextId: string;
    if (scrollY <= 32) {
      nextId = this.trackedSections[0].id;
    } else if (scrollY + viewportH >= docH - 24) {
      nextId = this.trackedSections[this.trackedSections.length - 1].id;
    } else {
      const probeY = viewportH * 0.34;
      nextId = this.trackedSections[0].id;
      for (const section of this.trackedSections) {
        if (section.el.getBoundingClientRect().top <= probeY) {
          nextId = section.id;
        }
      }
    }

    if (nextId !== this.activeId) {
      this.setActive(nextId, false);
    }
  }

  private isSectionAvailable(id: string): boolean {
    if (id === 'home') {
      return true;
    }
    return document.getElementById(id) !== null;
  }

  private handleItemClick(event: MouseEvent, item: NavItemConfig): void {
    event.preventDefault();
    this.setActive(item.id, true);

    if (event.detail > 0) {
      const target = event.currentTarget as HTMLElement | null;
      target?.blur();
    }

    if (this.scrollToSection) {
      this.ignoreObserverUntil = performance.now() + 700;
      this.scrollToSection(item.id);
      return;
    }

    const behavior: ScrollBehavior = this.reducedMotionQuery.matches ? 'auto' : 'smooth';

    if (item.id === 'home') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    const section = document.getElementById(item.id);
    if (section) {
      section.scrollIntoView({ behavior, block: 'start' });
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') {
      return;
    }

    const currentIndex = this.controls.indexOf(document.activeElement as HTMLElement);
    if (currentIndex === -1) {
      return;
    }

    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (currentIndex + delta + this.controls.length) % this.controls.length;
    this.controls[nextIndex]?.focus();
  }

  private positionIndicator(animate: boolean): void {
    const activeLink = this.itemElements.get(this.activeId);
    const parentLi = activeLink?.parentElement;
    if (!parentLi) {
      return;
    }

    if (!animate) {
      this.nav.classList.add('nav-dock--no-slide');
      // Avoid synchronous forced layout read on initial paint when active item is Home (first slot)
      if (this.activeId === NAV_ITEMS[0].id) {
        this.nav.style.setProperty('--indicator-x', '0px');
      } else {
        window.requestAnimationFrame(() => {
          this.nav.style.setProperty('--indicator-x', `${parentLi.offsetLeft}px`);
        });
      }
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          this.nav.classList.remove('nav-dock--no-slide');
        });
      });
      return;
    }

    this.nav.style.setProperty('--indicator-x', `${parentLi.offsetLeft}px`);
  }

  private syncThemeAccessibility(theme: Theme, announce: boolean): void {
    const isNight = theme === 'night';
    const label = isNight ? 'Switch to daylight theme' : 'Switch to nighttime theme';

    this.themeButton.setAttribute('aria-label', label);
    this.themeButton.setAttribute('aria-pressed', String(isNight));
    this.themeTooltip.textContent = isNight ? 'Daylight mode' : 'Nighttime mode';

    if (announce && this.themeAnnouncer) {
      this.themeAnnouncer.textContent = isNight
        ? 'Nighttime theme enabled'
        : 'Daylight theme enabled';
    }
  }

  private setupResizeTracking(): void {
    if (typeof ResizeObserver === 'function') {
      this.resizeObserver = new ResizeObserver(() => {
        this.positionIndicator(false);
        this.scheduleScrollSpy();
      });
      this.resizeObserver.observe(this.list);
    } else {
      window.addEventListener('resize', this.onWindowResize, { passive: true });
    }
    window.addEventListener('scroll', this.onScrollSpy, { passive: true });
  }

  private readonly onWindowResize = (): void => {
    this.positionIndicator(false);
    this.scheduleScrollSpy();
  };

  private setupSectionObserver(): void {
    this.refreshSections();
  }

  destroy(): void {
    this.unsubscribeTheme();
    if (this.scrollSpyRaf !== null) {
      window.cancelAnimationFrame(this.scrollSpyRaf);
      this.scrollSpyRaf = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('scroll', this.onScrollSpy);
    window.removeEventListener('resize', this.onWindowResize);
    this.nav.remove();
  }
}
