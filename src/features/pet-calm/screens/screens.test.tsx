// @vitest-environment happy-dom
// Screen rules that a two-phone run cannot reach on purpose: a gentle day, a care log that waits, the cap on
// Lullaby Count, and a phone whose music is switched off.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPref } from '@/core/prefs';
import { SAFETY_LINE } from '../content/lines';

const world = vi.hoisted(() => ({ gentle: false, sound: 'idle', partner: null as { id: string; name: string } | null }));
const logCare = vi.hoisted(() => vi.fn((_: unknown) => new Promise(() => undefined)));
vi.mock('@/kits/pet-cove-kit', () => ({
  CoveError: class extends Error {},
  logCare,
  undoCare: vi.fn(),
  useCareItems: () => [],
  useCovePresence: () => undefined,
  useShareDefault: () => ['me', vi.fn()],
  useWarmth: () => ({ gentleDay: world.gentle }),
  ShareDial: () => null,
  CareToast: () => null,
}));
vi.mock('@/kits/pet-otter-kit', async (original) => ({ ...(await original<object>()), Otter: () => null }));
vi.mock('@/kits/pet-calm-kit', async (original) => ({
  ...(await original<object>()),
  SoundscapeBar: () => null,
  useSoundscape: () => ({ status: world.sound, playing: world.sound === 'playing' ? 'swell' : null, play: vi.fn(), stop: vi.fn() }),
}));
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<object>()),
  useMe: () => ({ id: 'me', name: 'Me' }),
  usePartner: () => world.partner,
  useConnection: () => ({ online: false, syncing: false, pendingWrites: 0 }),
}));

const { Menu } = await import('./Menu');
const { Done } = await import('./Done');
const { Listen } = await import('./Listen');
const { startVisit } = await import('../store');

let root: Root | null = null;
let box: HTMLElement;
function show(path: string, screen: ReactNode): void {
  act(() => root?.unmount());
  window.history.replaceState(null, '', `/f/pet-calm${path}`);
  box = document.createElement('div');
  document.body.replaceChildren(box);
  root = createRoot(box);
  act(() => root?.render(screen));
}
const button = (name: string) => [...box.querySelectorAll('button')].find((b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name);
const press = (name: string) => act(() => button(name)?.click());
const shelf = () => box.querySelector('[data-lee-shelf]');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.assign(world, { gentle: false, sound: 'idle', partner: null });
  logCare.mockClear();
  for (const key of ['outbox', 'recents']) setPref(`pet-calm.${key}`, []);
  setPref('pet-calm.ui', { leePinned: false });
  startVisit();
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

describe('the Lee on the menu', () => {
  const above = () => {
    const at = shelf()!.compareDocumentPosition(box.querySelector('[data-entry]')!);
    return (at & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  };
  it('is the last row, and one header tap away', () => {
    show('/', <Menu />);
    expect(shelf()).toBeNull();
    press('In the Lee');
    expect(shelf()?.querySelectorAll('li')).toHaveLength(3);
    expect(above()).toBe(false);
  });
  it.each([
    ['a link', '/?shelf=lee', () => undefined],
    ['a gentle day', '/', () => { world.gentle = true; }],
    ['the setting', '/', () => setPref('pet-calm.ui', { leePinned: true })],
  ])('is pinned on top by %s, with its three tools and the plain line and no reason why', (_name, path, prepare) => {
    prepare();
    show(path, <Menu />);
    expect(above()).toBe(true);
    expect(shelf()?.querySelectorAll('button')).toHaveLength(3);
    expect(shelf()?.querySelector('[data-safety-line]')?.textContent).toBe(SAFETY_LINE);
    expect(box.textContent).not.toMatch(/gentle/i);
  });
});

it('says that a session is kept only while one is waiting', () => {
  show('/', <Menu />);
  expect(box.textContent).not.toContain('Kept on this phone');
  const input = { kind: 'breath', source: 'pet-calm', refId: 'even-tide', minutes: 1, share: 'me' };
  act(() => setPref('pet-calm.outbox', [{ tryId: 't', input, plain: input, at: Date.now(), day: '2026-01-01' }]));
  expect(box.textContent).toContain('Kept on this phone');
  act(() => setPref('pet-calm.outbox', []));
  expect(box.textContent).not.toContain('Kept on this phone');
});

describe('Done', () => {
  const lullaby = '/done?tool=breath&ref=lullaby-count&seconds=76';
  it('offers one more Lullaby Count a visit, then Even Tide', () => {
    show(lullaby, <Done />);
    press('Once more');
    expect(window.location.pathname + window.location.search).toBe('/f/pet-calm/breath/go?pattern=lullaby-count&seconds=76');
    show(lullaby, <Done />);
    expect(button('Once more')).toBeUndefined();
    press('Try Even Tide instead');
    expect(window.location.search).toBe('?pattern=even-tide&seconds=60');
  });
  it('mentions nobody who sees it when there is nobody', () => {
    show('/done?tool=sweep&ref=sense-sweep', <Done />);
    expect(box.textContent).not.toContain('can see');
    world.partner = { id: 'them', name: 'Robin' };
    show('/done?tool=sweep&ref=sense-sweep', <Done />);
    expect(box.textContent).toContain('Just you can see this.');
  });
  it('is bare in the Lee', () => {
    world.partner = { id: 'them', name: 'Robin' };
    show('/done?tool=breath&ref=long-ebb&seconds=60&lee=1', <Done />);
    expect([...box.querySelectorAll('button')].map((b) => b.textContent || b.getAttribute('aria-label'))).toEqual(['Back', 'Again', 'Back to the Lee']);
    expect(box.textContent).not.toContain('Just you can see this.');
  });
  it('speaks of no length after a short one', () => {
    show('/done?tool=breath&ref=even-tide&seconds=60&early=1', <Done />);
    expect(box.querySelector('h2')?.textContent).not.toMatch(/\d|\b(minutes?|seconds?|short|early|only)\b/i);
    expect(button('Done')).toBeDefined();
  });
});

describe('Listen', () => {
  afterEach(() => vi.useRealTimers());
  const listenFor = (seconds: number, status = 'playing') => {
    vi.useFakeTimers({ now: 1_780_000_000_000 });
    world.sound = status;
    show('/sound', <Listen />);
    act(() => vi.advanceTimersByTime(seconds * 1000));
    world.sound = 'idle';
    act(() => root?.render(<Listen />));
  };
  it('counts a minute and not a moment less', () => {
    listenFor(61);
    expect(logCare).toHaveBeenCalledTimes(1);
    expect(logCare.mock.calls[0][0]).toMatchObject({ kind: 'sound', refId: 'swell', minutes: 1 });
    logCare.mockClear();
    listenFor(20);
    expect(logCare).not.toHaveBeenCalled();
  });
  it('counts nothing on a phone whose music is off', () => {
    listenFor(120, 'muted');
    expect(logCare).not.toHaveBeenCalled();
  });
});
