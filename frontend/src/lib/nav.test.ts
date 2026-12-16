import { describe, expect, it } from 'vitest';
import { MORE_NAV, PORTFOLIO_TABS, PRIMARY_NAV, isActive, isBare, skyFor, visibleTo } from './nav';

describe('navigation', () => {
  it('still reaches every page the old sidebar linked to', () => {
    const hrefs = new Set([...PRIMARY_NAV, ...MORE_NAV].map((i) => i.href));
    for (const old of [
      '/', '/ideas', '/timeline', '/profiles', '/credibility', '/research',
      '/portfolio', '/portfolio/positions', '/portfolio/orders', '/portfolio/activity', '/settings',
    ]) expect(hrefs.has(old), old).toBe(true);
  });

  it('hides owner-only pages from everyone else', () => {
    expect(visibleTo(MORE_NAV, false).map((i) => i.href)).not.toContain('/credibility');
    expect(visibleTo(MORE_NAV, true).map((i) => i.href)).toContain('/credibility');
  });

  it('lights one primary item per page', () => {
    const on = (p: string) => PRIMARY_NAV.filter((i) => isActive(i, p)).map((i) => i.name);
    expect(on('/')).toEqual(['Research']);
    expect(on('/stock/RKLB')).toEqual(['Research']);
    expect(on('/ideas')).toEqual(['Ideas']);
    expect(on('/portfolio/orders')).toEqual(['Portfolio']);
    expect(on('/research')).toEqual([]);
    expect(on('/settings')).toEqual([]);
  });

  it('marks Overview only on the overview', () => {
    const on = (p: string) => PORTFOLIO_TABS.filter((i) => isActive(i, p)).map((i) => i.name);
    expect(on('/portfolio')).toEqual(['Overview']);
    expect(on('/portfolio/positions')).toEqual(['Positions']);
  });
});

describe('skyFor', () => {
  it.each([
    ['/', 'sky'], ['/portfolio', 'sky'], ['/portfolio/orders', 'sky'],
    ['/research', 'dusk'], ['/ideas', 'dusk'], ['/stock/RKLB', 'dusk'],
    ['/stock/RKLB/story', 'night'], ['/stock/RKLB/story/abc', 'night'], ['/timeline', 'night'],
    ['/profiles', 'night'], ['/credibility', 'night'], ['/settings/users', 'night'], ['/login', 'night'],
  ])('%s sits on %s', (path, sky) => expect(skyFor(path)).toBe(sky));
  it('a ticker called STORY is still a stock page', () => expect(skyFor('/stock/STORY')).toBe('dusk'));
});

it('sign-in and pending stand alone', () => {
  expect(isBare('/login')).toBe(true);
  expect(isBare('/pending')).toBe(true);
  expect(isBare('/')).toBe(false);
});
