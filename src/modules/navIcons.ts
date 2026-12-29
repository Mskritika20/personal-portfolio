import type { NavIconName } from '../config/navigation';

type IconKey = NavIconName | 'sun' | 'moon';

const ICON_PATHS: Record<IconKey, string> = {
  // Lucide House
  house:
    '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  // Lucide FolderCode
  'folder-code':
    '<path d="M10 10.5 8 13l2 2.5"/><path d="m14 10.5 2 2.5-2 2.5"/><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  // Lucide Terminal (rounded frame matching reference dock)
  terminal:
    '<rect width="18" height="18" x="3" y="3" rx="3"/><path d="m7 9 3 3-3 3"/><path d="M12 15h5"/>',
  // Lucide BookOpen
  'book-open':
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  // Lucide UserRound
  'user-round':
    '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  // Lucide Sun
  sun:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2"/><path d="M12 19.5v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2.5 12h2"/><path d="M19.5 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>',
  // Lucide Moon
  moon:
    '<path d="M20.2 14.3A8.2 8.2 0 1 1 9.7 3.8a6.4 6.4 0 0 0 10.5 10.5Z"/>',
};

export function renderNavIcon(name: IconKey, extraClass = ''): string {
  const cls = extraClass ? `nav-dock__icon ${extraClass}` : 'nav-dock__icon';
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;
}
