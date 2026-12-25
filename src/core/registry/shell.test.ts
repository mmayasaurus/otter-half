import { describe, expect, it } from 'vitest';
import { defineShell, findShellRoute, getShellBlocks } from './shell';
import type { ShellExtension } from './shell';

const load = async () => ({ default: () => null });

const exts: ShellExtension[] = [
  defineShell({
    id: 'meta-home',
    routes: [{ path: '/', load, tab: 'home' }],
    blocks: { 'home.cards': [{ id: 'tide-chart', load, order: 20 }] },
  }),
  defineShell({
    id: 'meta-keepsakes',
    routes: [
      { path: '/logbook/*', load },
      { path: '/logbook/sets/:setId', load },
    ],
    blocks: { 'home.cards': [{ id: 'latest', load }, { id: 'first', load, order: 5 }] },
  }),
  defineShell({ id: 'meta-rival', routes: [{ path: '/', load, priority: 2 }, { path: '/f/us-chat', load }] }),
];

describe('findShellRoute', () => {
  it('returns null when no kit claims the path', () => {
    expect(findShellRoute('/settings', exts)).toBeNull();
    expect(findShellRoute('/', [])).toBeNull();
  });

  it('matches home exactly and lets priority break a tie', () => {
    expect(findShellRoute('/', exts)?.kit).toBe('meta-rival');
    expect(findShellRoute('/', exts.slice(0, 2))?.kit).toBe('meta-home');
  });

  it('prefers the more specific pattern and returns its params', () => {
    const deep = findShellRoute('/logbook/sets/shells', exts);
    expect(deep?.route.path).toBe('/logbook/sets/:setId');
    expect(deep?.params).toEqual({ setId: 'shells' });
    const wide = findShellRoute('/logbook/keystones/first-week', exts);
    expect(wide?.route.path).toBe('/logbook/*');
    expect(wide?.params['*']).toBe('keystones/first-week');
    expect(findShellRoute('/logbook', exts)?.route.path).toBe('/logbook/*');
  });

  it('ignores query strings and hashes', () => {
    expect(findShellRoute('/logbook/sets/shells?tab=2#top', exts)?.params).toEqual({ setId: 'shells' });
  });

  it('never hands a feature path to a kit', () => {
    expect(findShellRoute('/f/us-chat', exts)).toBeNull();
    expect(findShellRoute('/f', exts)).toBeNull();
  });
});

describe('getShellBlocks', () => {
  it('collects a slot across kits in order, with stable keys', () => {
    expect(getShellBlocks('home.cards', exts).map((b) => b.key)).toEqual([
      'meta-keepsakes:first',
      'meta-home:tide-chart',
      'meta-keepsakes:latest',
    ]);
    expect(getShellBlocks('settings.sections', exts)).toEqual([]);
  });
});
