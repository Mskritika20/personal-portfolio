export type NavIconName =
  | 'house'
  | 'folder-code'
  | 'terminal'
  | 'book-open'
  | 'user-round';

export interface NavItemConfig {
  id: string;
  href: string;
  label: string;
  icon: NavIconName;
}

/**
 * Reusable primary navigation configuration for the floating capsule dock.
 * Order matches the editorial design reference: Home, Projects, Technical Skills,
 * Developer Journal, About Me — followed by divider and integrated Sun/Moon toggle.
 */
export const NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'home', href: '#home', label: 'Home', icon: 'house' },
  { id: 'projects', href: '#projects', label: 'Projects', icon: 'folder-code' },
  { id: 'skills', href: '#skills', label: 'Technical Skills', icon: 'terminal' },
  { id: 'journal', href: '#journal', label: 'Developer Journal', icon: 'book-open' },
  { id: 'about', href: '#about', label: 'About Me', icon: 'user-round' },
];
