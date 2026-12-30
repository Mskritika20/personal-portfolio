import githubData from '../data/githubActivity.json';
import {
  EXPERIENCE,
  HACKATHONS,
  PROFILE,
  PROJECTS,
  SKILL_CATEGORIES,
  type ProjectItem,
  type TimelineEntry,
} from '../config/portfolio';
import { renderSkillIcon, renderSocialIcon } from './techIcons';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createExternalLink(href: string, label: string, className: string, icon?: string): HTMLAnchorElement {
  const link = el('a', className);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (icon) {
    link.innerHTML = `${icon}<span>${label}</span>`;
  } else {
    link.textContent = label;
  }
  return link;
}

function createHeroSection(): HTMLElement {
  const section = el('section', 'portfolio-section hero');
  section.id = 'home';

  const head = el('div', 'hero__head');
  head.append(
    el('h1', 'type-name', PROFILE.name),
    el('p', 'hero__subtitle', PROFILE.subtitle),
  );

  // Exact lowercase About Me line — no quotes, no extra biography
  const about = el('p', 'hero__about', PROFILE.aboutLine);

  const actions = el('div', 'hero__actions');
  const viewProjects = el('a', 'social-pill social-pill--primary', 'View projects');
  viewProjects.href = '#projects';
  actions.append(viewProjects);

  for (const social of PROFILE.socials) {
    actions.append(
      createExternalLink(
        social.href,
        social.label,
        'social-pill',
        renderSocialIcon(social.icon, 15),
      ),
    );
  }

  section.append(head, about, actions);
  return section;
}

function createProjectMedia(project: ProjectItem, isLcpCandidate: boolean): HTMLElement {
  const media = el('div', 'project-row__media');
  const img = el('img');
  img.src = project.image.src;
  img.alt = project.image.alt;
  img.width = 800;
  img.height = 500;
  if (isLcpCandidate) {
    img.loading = 'eager';
    img.setAttribute('fetchpriority', 'high');
  } else {
    img.loading = 'lazy';
  }
  img.decoding = 'async';
  media.append(img);
  return media;
}

function createProjectsSection(): HTMLElement {
  const section = el('section', 'portfolio-section');
  section.id = 'projects';

  const headingRow = el('div', 'section-heading-row');
  headingRow.append(el('h2', 'type-section', 'Projects'));

  const list = el('ul', 'projects-list');
  PROJECTS.forEach((project, idx) => {
    const row = el('li', 'project-row');
    row.append(createProjectMedia(project, idx === 0));

    const body = el('div', 'project-row__body');
    const titleRow = el('div', 'project-row__title-row');
    titleRow.append(
      el('h3', 'type-item', project.title),
      el('span', `status-badge status-badge--${project.badge.variant}`, project.badge.label),
    );

    body.append(titleRow, el('p', 'project-row__desc', project.description));

    const footer = el('div', 'project-row__footer');
    const techList = el('ul', 'project-row__tech');
    techList.setAttribute('aria-label', 'Technologies used');
    for (const item of project.tech) {
      techList.append(el('li', undefined, item));
    }

    const links = el('div', 'project-row__links');
    if (project.liveUrl) {
      const liveLink = createExternalLink(project.liveUrl, 'Live', 'editorial-link');
      liveLink.innerHTML = `<span>Live</span>${renderSocialIcon('arrow-up-right', 13)}`;
      links.append(liveLink);
    }

    const repoLink = createExternalLink(project.githubUrl, 'GitHub', 'editorial-link');
    repoLink.innerHTML = `${renderSocialIcon('github', 13)}<span>GitHub</span>`;
    links.append(repoLink);

    footer.append(techList, links);
    body.append(footer);
    row.append(body);
    list.append(row);
  });

  section.append(headingRow, list);
  return section;
}

function createTimelineSection(
  id: string,
  heading: string,
  entries: readonly TimelineEntry[],
): HTMLElement {
  const section = el('section', 'portfolio-section');
  section.id = id;

  const headingRow = el('div', 'section-heading-row');
  headingRow.append(el('h2', 'type-section', heading));

  const list = el('ol', 'timeline-list');
  for (const entry of entries) {
    const li = el('li', 'timeline-item');
    li.append(el('time', 'type-meta', entry.period));

    const content = el('div', 'timeline-item__content');
    if (entry.logo) {
      const head = el('div', 'timeline-item__head');
      const logo = el('img', 'timeline-item__logo');
      logo.src = entry.logo.src;
      logo.alt = entry.logo.alt;
      logo.width = 40;
      logo.height = 40;
      logo.loading = 'lazy';
      logo.decoding = 'async';

      const meta = el('div', 'timeline-item__meta');
      meta.append(
        el('h3', 'type-item', entry.role),
        el('p', 'timeline-item__org', entry.organization),
      );
      head.append(logo, meta);
      content.append(head);
    } else {
      content.append(
        el('h3', 'type-item', entry.role),
        el('p', 'timeline-item__org', entry.organization),
      );
    }

    if (entry.details.length === 1) {
      content.append(el('p', 'type-body', entry.details[0]));
    } else if (entry.details.length > 1) {
      const ul = el('ul', 'timeline-item__bullets');
      for (const line of entry.details) {
        ul.append(el('li', undefined, line));
      }
      content.append(ul);
    }

    li.append(content);
    list.append(li);
  }

  section.append(headingRow, list);
  return section;
}

function createSkillsSection(): HTMLElement {
  const section = el('section', 'portfolio-section');
  section.id = 'skills';

  const headingRow = el('div', 'section-heading-row');
  headingRow.append(el('h2', 'type-section', 'Skills & toolkit'));

  const groupsWrap = el('div', 'skills-groups');
  for (const group of SKILL_CATEGORIES) {
    const row = el('div', 'skills-group');
    row.append(el('h3', 'skills-group__title', group.title));

    const ul = el('ul', 'skill-pills');
    for (const item of group.items) {
      const li = el('li', 'skill-pill');
      li.innerHTML = `${renderSkillIcon(group.icon, 13)}<span>${item}</span>`;
      ul.append(li);
    }

    row.append(ul);
    groupsWrap.append(row);
  }

  section.append(headingRow, groupsWrap);
  return section;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function createGithubSection(): HTMLElement {
  const section = el('section', 'portfolio-section');
  section.id = 'github';

  const headingRow = el('div', 'section-heading-row');
  const summaryLink = createExternalLink(
    githubData.profileUrl,
    `${githubData.totalContributions} contributions in the last year`,
    'editorial-link gh-header-link',
  );
  summaryLink.innerHTML = `<span>${githubData.totalContributions} contributions in the last year</span>${renderSocialIcon('arrow-up-right', 12)}`;
  headingRow.append(el('h2', 'type-section', 'GitHub activity'), summaryLink);

  const card = el('div', 'gh-card');
  const wrap = el('div', 'gh-calendar-wrap');
  wrap.setAttribute(
    'aria-label',
    `GitHub contribution graph for ${githubData.username}: ${githubData.totalContributions} contributions from ${githubData.rangeStart} to ${githubData.rangeEnd}`,
  );
  const inner = el('div', 'gh-calendar-inner');

  const months = el('div', 'gh-months');
  githubData.monthLabels.forEach((m, idx) => {
    const next = githubData.monthLabels[idx + 1];
    if (next && next.weekIndex - m.weekIndex < 3) {
      return;
    }
    if (m.weekIndex <= githubData.weekCount - 3) {
      const span = el('span', undefined, m.label);
      span.style.left = `${m.weekIndex * 12}px`;
      months.append(span);
    }
  });

  const rects: string[] = [];
  githubData.weeks.forEach((week, wIdx) => {
    const x = wIdx * 12;
    week.forEach((day, dIdx) => {
      if (!day) return;
      const y = dIdx * 12;
      const fill =
        day.level === 1
          ? 'var(--activity-cell-low)'
          : day.level === 2
            ? 'var(--activity-cell-mid)'
            : day.level === 3
              ? 'var(--activity-cell-high)'
              : day.level === 4
                ? 'var(--activity-cell-max)'
                : 'var(--activity-cell-empty)';
      const safeLabel = escapeHtmlAttr(day.label);
      rects.push(
        `<rect class="gh-rect" x="${x}" y="${y}" width="10" height="10" rx="2" fill="${fill}" data-date="${day.date}" data-label="${safeLabel}"><title>${safeLabel}</title></rect>`,
      );
    });
  });

  const gridWrap = el('div', 'gh-grid-svg');
  gridWrap.innerHTML = `<svg width="${githubData.weekCount * 12 - 2}" height="82" viewBox="0 0 ${githubData.weekCount * 12 - 2} 82" role="img" aria-label="GitHub contribution heatmap">${rects.join('')}</svg>`;

  inner.append(months, gridWrap);
  wrap.append(inner);

  const legend = el('div', 'gh-legend');
  const defaultStatusText = 'Click or hover a day';
  const statusEl = el('span', 'gh-status', defaultStatusText);
  statusEl.setAttribute('aria-live', 'polite');

  const scale = el('div', 'gh-legend__scale');
  scale.setAttribute('aria-hidden', 'true');
  scale.append(el('span', undefined, 'Less'));
  for (let lvl = 0; lvl <= 4; lvl++) {
    const box = el('span', 'gh-cell');
    if (lvl > 0) box.dataset.level = String(lvl);
    scale.append(box);
  }
  scale.append(el('span', undefined, 'More'));

  // Three delegated listeners on the SVG handle hover + click/tap pinning across all 368 cells
  const svg = gridWrap.querySelector('svg');
  let selectedRect: SVGRectElement | null = null;
  let hoveredLabel: string | null = null;

  const setStatus = (text: string | null): void => {
    if (text) {
      statusEl.textContent = text;
      statusEl.classList.add('gh-status--active');
    } else {
      statusEl.textContent = defaultStatusText;
      statusEl.classList.remove('gh-status--active');
    }
  };

  if (svg) {
    svg.addEventListener('pointerover', (event) => {
      const target = (event.target as Element | null)?.closest<SVGRectElement>('.gh-rect');
      if (!target) return;
      hoveredLabel = target.dataset.label ?? null;
      setStatus(hoveredLabel);
    });

    svg.addEventListener('pointerleave', () => {
      hoveredLabel = null;
      setStatus(selectedRect?.dataset.label ?? null);
    });

    svg.addEventListener('click', (event) => {
      const target = (event.target as Element | null)?.closest<SVGRectElement>('.gh-rect');
      if (!target) return;

      if (selectedRect === target) {
        selectedRect.classList.remove('gh-rect--selected');
        selectedRect = null;
        setStatus(hoveredLabel);
      } else {
        selectedRect?.classList.remove('gh-rect--selected');
        selectedRect = target;
        selectedRect.classList.add('gh-rect--selected');
        setStatus(selectedRect.dataset.label ?? null);
      }
    });
  }

  legend.append(statusEl, scale);
  card.append(wrap, legend);
  section.append(headingRow, card);

  // Scroll mobile heatmap to recent active months (Sep–Dec) only once it nears the viewport
  // so initial load never triggers a synchronous layout pass on the 53-week grid.
  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          if (wrap.scrollWidth > wrap.clientWidth) {
            wrap.scrollLeft = wrap.scrollWidth;
          }
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(wrap);
  }

  return section;
}

function createContactSection(): HTMLElement {
  const contactSection = el('section', 'portfolio-section');
  contactSection.id = 'contact';

  const headingRow = el('div', 'section-heading-row');
  headingRow.append(el('h2', 'type-section', 'Contact'));

  const row = el('div', 'contact-row');
  for (const social of PROFILE.socials) {
    row.append(
      createExternalLink(
        social.href,
        social.label,
        'social-pill',
        renderSocialIcon(social.icon, 15),
      ),
    );
  }
  const emailLink = el('a', 'social-pill');
  emailLink.href = `mailto:${PROFILE.email}`;
  emailLink.innerHTML = `${renderSocialIcon('mail', 15)}<span>Email</span>`;
  row.append(emailLink);

  contactSection.append(headingRow, row);
  return contactSection;
}

/**
 * Renders the compact portfolio interior with 3 featured projects, exact About line,
 * verified iLoopWorld internship, Smart India Hackathon win, skills, interactive
 * GitHub contribution graph, and contact links.
 */
export function renderPortfolioInterior(mountEl: HTMLElement): () => void {
  const sheet = el('article', 'portfolio-sheet');
  sheet.setAttribute('aria-label', 'Kritika Venigalla portfolio');

  const hero = createHeroSection();
  const projects = createProjectsSection();
  const experience = createTimelineSection('experience', 'Experience', EXPERIENCE);
  const hackathons = createTimelineSection('hackathon', 'Hackathon', HACKATHONS);
  const skills = createSkillsSection();
  const github = createGithubSection();
  const contactSection = createContactSection();

  sheet.append(
    hero,
    projects,
    experience,
    hackathons,
    skills,
    github,
    contactSection,
  );
  mountEl.replaceChildren(sheet);

  return () => {
    sheet.remove();
  };
}
