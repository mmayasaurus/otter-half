// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { go as open } from '@/core/nav';
import { useTableRoute, type TableRoute } from './useTableRoute';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let route: TableRoute;
let root: Root;
/** The addresses in the tab's history and which of them is shown. */
let entries: { url: string; state: unknown }[] = [];
let at = 0;

function Probe() {
  route = useTableRoute();
  return null;
}
const here = (): string => window.location.pathname + window.location.search;
const settle = (): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, 5)));
const go = (path: string): void => act(() => open(path));
const mount = (): void => {
  root = createRoot(document.createElement('div'));
  act(() => root.render(<Probe />));
};
const toLobby = async (): Promise<void> => {
  act(() => route.go({ kind: 'lobby' }, { replace: true }));
  await settle();
};
const headerBack = async (): Promise<void> => {
  act(() => route.back());
  await settle();
};

const own = ['state', 'pushState', 'replaceState', 'back'] as const;
beforeEach(() => {
  // happy-dom keeps no session history: this one behaves like a browser's
  const show = (): void => (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(new URL(entries[at]!.url, 'http://table.test/').href);
  entries = [{ url: '/', state: null }];
  at = 0;
  show();
  const says = (name: string): unknown => window.dispatchEvent(new Event(name));
  Object.defineProperties(window.history, {
    state: { configurable: true, get: () => entries[at]!.state },
    pushState: { configurable: true, value: (state: unknown, _t: string, url: string) => {
      entries.splice(at + 1);
      entries.push({ url, state });
      at++;
      show();
      says('pushState');
    } },
    replaceState: { configurable: true, value: (state: unknown, _t: string, url: string) => {
      entries[at] = { url, state };
      show();
      says('replaceState');
    } },
    back: { configurable: true, value: () => setTimeout(() => {
      if (at === 0) return;
      at--;
      show();
      says('popstate');
    }, 0) },
  });
});
afterEach(() => {
  act(() => root.unmount());
  for (const key of own) Reflect.deleteProperty(window.history, key);
});

describe('useTableRoute', () => {
  it('steps down to the lobby a match was opened from', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    expect(here()).toBe('/f/table-x/?m=a1');
    await toLobby();
    expect(here()).toBe('/f/table-x');
    expect(at).toBe(1); // the same lobby, not a second one
  });

  it('goes to the lobby from a second match opened by a notice', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    go('/f/table-x/?m=b2');
    await toLobby();
    expect(route.link.kind).toBe('lobby');
    expect(here()).toBe('/f/table-x');
  });

  it('header Back from a second match opened by a notice goes to the lobby as well', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    go('/f/table-x/?m=b2');
    await headerBack();
    expect(here()).toBe('/f/table-x');
  });

  it("goes to the other game's lobby from a match opened in the inbox", async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    act(() => root.unmount());
    go('/');
    go('/inbox');
    go('/f/table-y/?m=c3');
    mount();
    await toLobby();
    expect(new URL(window.location.href).pathname.replace(/\/$/, '')).toBe('/f/table-y');
  });

  it('is not fooled by a match at the depth of an earlier one', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    act(() => window.history.back());
    await settle();
    act(() => window.history.back());
    await settle();
    go('/inbox');
    go('/f/table-x/?m=b2');
    await toLobby();
    expect(route.link.kind).toBe('lobby');
    expect(here()).not.toBe('/inbox');
  });

  it('a rematch replaces the match and still steps down to the lobby', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    act(() => route.go({ kind: 'match', matchId: 'a1-r2' }, { replace: true }));
    expect(here()).toBe('/f/table-x/?m=a1-r2');
    await headerBack();
    expect(here()).toBe('/f/table-x');
    expect(at).toBe(1);
  });

  it('a cold link goes to the lobby, and Back from there leaves the game', async () => {
    act(() => open('/f/table-x/?m=z9', { replace: true }));
    mount();
    await headerBack();
    expect(route.link.kind).toBe('lobby');
    await headerBack();
    expect(here()).toBe('/');
  });

  it('knows its way after a reload', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    act(() => root.unmount());
    mount(); // nothing but the history entry is left
    await toLobby();
    expect(at).toBe(1);
  });

  it('new game from a match keeps one lobby in the history', async () => {
    go('/f/table-x');
    mount();
    act(() => route.go({ kind: 'match', matchId: 'a1' }));
    act(() => route.go({ kind: 'new' }, { replace: true }));
    await toLobby();
    expect(here()).toBe('/f/table-x');
    expect(at).toBe(1);
  });
});
