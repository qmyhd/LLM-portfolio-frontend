/**
 * Where things are. The header, the phone tab bar, the More menu and the
 * Portfolio sub-tabs all read this list, so a page is added in one place.
 */

export type Sky = 'sky' | 'dusk' | 'night';

export interface NavItem {
  name: string;
  href: string;
  /** Other paths that light this item up, e.g. stock pages under Research. */
  also?: string[];
  /** Only the exact path counts, so "/" does not match everything. */
  exact?: boolean;
  /** Hidden from non-owners. Middleware denies the page as well. */
  ownerOnly?: boolean;
}

export const PRIMARY_NAV: NavItem[] = [
  { name: 'Research', href: '/', exact: true, also: ['/stock'] },
  { name: 'Ideas', href: '/ideas' },
  { name: 'Timeline', href: '/timeline' },
  { name: 'Portfolio', href: '/portfolio' },
  { name: 'Profiles', href: '/profiles' },
];

export const MORE_NAV: NavItem[] = [
  { name: 'Videos', href: '/research' },
  { name: 'Credibility', href: '/credibility', ownerOnly: true },
  { name: 'Positions', href: '/portfolio/positions' },
  { name: 'Orders', href: '/portfolio/orders' },
  { name: 'Activity', href: '/portfolio/activity' },
  { name: 'Settings', href: '/settings' },
];

export const PORTFOLIO_TABS: NavItem[] = [
  { name: 'Overview', href: '/portfolio', exact: true },
  { name: 'Positions', href: '/portfolio/positions' },
  { name: 'Orders', href: '/portfolio/orders' },
  { name: 'Activity', href: '/portfolio/activity' },
];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function isActive(item: NavItem, path: string): boolean {
  const own = item.exact ? path === item.href : under(path, item.href);
  return own || (item.also ?? []).some((base) => under(path, base));
}

export function visibleTo(items: NavItem[], isOwner: boolean): NavItem[] {
  return items.filter((i) => isOwner || !i.ownerOnly);
}

/** Pages that stand alone, with no header, strip or tab bar. */
export function isBare(path: string): boolean {
  return under(path, '/login') || under(path, '/pending');
}

/** The background each section sits on (DESIGN.md, "Skies"). */
export function skyFor(path: string): Sky {
  if (/^\/stock\/[^/]+\/story(\/|$)/.test(path)) return 'night';
  if (under(path, '/stock') || under(path, '/ideas') || under(path, '/research')) return 'dusk';
  if (path === '/' || under(path, '/portfolio')) return 'sky';
  return 'night';
}
