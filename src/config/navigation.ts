export type NavIconName = 'house' | 'folder-code' | 'terminal' | 'user-round';

export interface NavItemConfig {
  id: string;
  href: string;
  label: string;
  icon: NavIconName;
}

/**
 * Primary navigation connected strictly to real, live portfolio sections.
 * Journal is intentionally omitted until real articles are published.
 */
export const NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'home', href: '#home', label: 'Home', icon: 'house' },
  { id: 'projects', href: '#projects', label: 'Projects', icon: 'folder-code' },
  { id: 'skills', href: '#skills', label: 'Skills', icon: 'terminal' },
  { id: 'contact', href: '#contact', label: 'Contact', icon: 'user-round' },
];
