// @vitest-environment happy-dom
// LiveLobby, CountdownOverlay and ReconnectOverlay driven by hand-made session values.
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
  online: true,
  partnerInApp: false,
  canNudge: true,
  sent: [] as Array<Record<string, unknown>>,
  cleared: [] as string[],
  toasts: [] as string[],
  sounds: [] as string[],
  went: [] as string[],
}));

vi.mock('@/core/sdk', () => ({
  now: () => Date.now(),
  useConnection: () => ({ online: env.online, syncing: false, pendingWrites: 0 }),
  usePresence: () => ({ online: env.partnerInApp, at: null, lastSeen: null, state: {} }),
}));
vi.mock('@/core/services', () => ({
  notify: { clear: async (key: string) => void env.cleared.push(key) },
  useNudge: () => ({ can: env.canNudge, nextAt: 0, send: async (o: Record<string, unknown>) => (env.sent.push(o), true) }),
}));
vi.mock('@/core/fx', () => ({
  sfx: { play: (name: string) => void env.sounds.push(name) },
  haptics: { tap() {}, light() {}, medium() {} },
  useReducedMotion: () => true,
}));
vi.mock('@/core/nav', () => ({
  go: (path: string) => void env.went.push(path),
  link: (id: string, sub: string) => `/f/${id}${sub === '/' ? '' : sub}`,
  useNav: () => ({ featureId: 'arcade-x', path: '/table/3', back: () => void env.went.push('back') }),
}));
vi.mock('@/core/ui', async () => {
  const { createElement: h } = await import('react');
  return {
    Button: ({ block: _b, size: _s, variant, loading, ...rest }: Record<string, unknown>) => h('button', { type: 'button', 'data-variant': variant, 'aria-busy': loading, ...rest }),
    OtterAvatar: () => h('i'),
    cx: (...parts: unknown[]) => parts.filter(Boolean).join(' '),
    toast: (message: string) => void env.toasts.push(message),
  };
});

// happy-dom only half-implements the Web Animations API that motion drives; animation is not under test here.
vi.mock('motion/react', async () => {
  const { Fragment, createElement: h } = await import('react');
  return {
    AnimatePresence: ({ children }: { children?: unknown }) => h(Fragment, null, children as never),
    motion: { span: ({ children, className }: { children?: unknown; className?: string }) => h('span', { className }, children as never) },
  };
});

import { LiveLobby } from './LiveLobby';
import { ReconnectOverlay } from './ReconnectOverlay';
import type { LiveSession } from './useLiveSession';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Session = LiveSession<any, any, any>;
const member = (id: string, name: string) => ({ id, name, color: '#000', otter: { fur: '#000', belly: '#fff' }, joinedAt: 1 });
const START = 1_700_000_000_000;

function session(over: Partial<Session> = {}): Session {
  return {
    phase: 'lobby', isHost: true, hostId: 'amy', ready: false, partnerReady: false, partnerConnected: false, partnerBusy: false,
    state: null, result: null, endReason: null, solo: false, paused: false, reconnecting: false, waitingFor: null, dropDeadline: null,
    startAt: null, countdownMs: 3000, round: 0, players: ['amy', 'bo'], seed: 0, latencyMs: null,
    feature: 'arcade-x', sessionId: null, me: member('amy', 'Amy'), partner: member('bo', 'Bo'), autoStart: true, onDrop: 'solo',
    send: vi.fn(() => true), setState: vi.fn(), setReady: vi.fn(), start: vi.fn(), startSolo: vi.fn(), end: vi.fn(), reset: vi.fn(),
    continueSolo: vi.fn(), elapsed: () => 0,
    ...over,
  };
}

let root: Root;
let host: HTMLElement;
const show = (el: ReactElement): void => act(() => root.render(el));
const text = (): string => document.body.textContent ?? '';
const button = (name: string): HTMLButtonElement | undefined => [...document.querySelectorAll('button')].find((b) => b.textContent === name);
const press = async (name: string): Promise<void> => {
  const el = button(name);
  if (!el) throw new Error(`no button "${name}" in: ${text()}`);
  await act(async () => el.click());
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
  Object.assign(env, { online: true, partnerInApp: false, canNudge: true, sent: [], cleared: [], toasts: [], sounds: [], went: [] });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('LiveLobby', () => {
  it('partner away: the invitation deep-links to this very screen', async () => {
    show(createElement(LiveLobby, { session: session(), title: 'Tide Rush' }));
    expect(text()).toContain('Bo is away');
    await press('Ask Bo to play');
    expect(env.sent).toEqual([expect.objectContaining({ feature: 'arcade-x', title: 'Amy wants to play Tide Rush', link: '/f/arcade-x/table/3' })]);
    expect(env.toasts).toEqual(['Bo will see your note']);
  });

  it('an invitation already sent this hour cannot be sent again', () => {
    env.canNudge = false;
    show(createElement(LiveLobby, { session: session() }));
    expect(button('Note left for Bo')!.disabled).toBe(true);
  });

  it('partner here: no invitation, the old one is cleared, ready toggles', async () => {
    const s = session({ partnerConnected: true });
    show(createElement(LiveLobby, { session: s }));
    expect(env.cleared).toEqual(['live:arcade-x']);
    expect(button('Ask Bo to play')).toBeUndefined();
    await press("I'm ready");
    expect(s.setReady).toHaveBeenCalledWith(true);
  });

  it('not paired: invite to the Raft, or play solo', async () => {
    const s = session({ partner: null });
    show(createElement(LiveLobby, { session: s }));
    expect(button("I'm ready")).toBeUndefined();
    await press('Play solo');
    expect(s.startSolo).toHaveBeenCalled();
    await press('Invite your partner');
    expect(env.went).toEqual(['/invite']);
  });

  it('a solo-only session never asks for a partner, paired or not', () => {
    env.canNudge = true;
    for (const partner of [member('bo', 'Bo'), null]) {
      const s = session({ solo: true, partner });
      show(createElement(LiveLobby, { session: s }));
      expect(host.querySelector('[data-testid="live-lobby"]')!.getAttribute('data-scene')).toBe('solo');
      expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Play solo']);
      act(() => host.querySelector('button')!.click());
      expect(s.startSolo).toHaveBeenCalledOnce();
    }
  });

  it('a manual start shows Start only when both are ready', () => {
    show(createElement(LiveLobby, { session: session({ autoStart: false, partnerConnected: true, ready: true }) }));
    expect(button('Start')).toBeUndefined();
    show(createElement(LiveLobby, { session: session({ autoStart: false, partnerConnected: true, ready: true, partnerReady: true }) }));
    expect(button('Start')).toBeDefined();
  });

  it('counts down 3, 2, 1, Go! with one cue each, then gets out of the way', () => {
    const at = START + 3000;
    show(createElement(LiveLobby, { session: session({ phase: 'countdown', startAt: at, round: 1 }) }));
    const label = (): string | undefined => document.querySelector('[data-testid="live-countdown"] [role="status"]')?.textContent ?? undefined;
    expect(label()).toBe('Get ready: 3');
    act(() => void vi.advanceTimersByTime(1010));
    expect(label()).toBe('Get ready: 2');
    act(() => void vi.advanceTimersByTime(1000));
    act(() => void vi.advanceTimersByTime(1000));
    expect(label()).toBe('Go!');
    expect(env.sounds).toEqual(['tick', 'tick', 'tick', 'whoosh']);
    act(() => void vi.advanceTimersByTime(800));
    expect(label()).toBeUndefined();
  });

  it('someone who rejoins mid-round sees and hears no countdown', () => {
    show(createElement(LiveLobby, { session: session({ phase: 'playing', startAt: START - 5000, round: 1 }) }));
    expect(document.querySelector('[data-testid="live-countdown"]')).toBeNull();
    expect(env.sounds).toEqual([]);
  });
});

describe('ReconnectOverlay', () => {
  const dropped = (over: Partial<Session> = {}): Session =>
    session({ phase: 'playing', round: 1, paused: true, reconnecting: true, waitingFor: 'partner', dropDeadline: START + 12_000, ...over });
  const dialog = (): Element | null => document.querySelector('[role="dialog"]');

  it('ignores a blip, then says who is missing and what happens next', async () => {
    const s = dropped();
    show(createElement(ReconnectOverlay, { session: s }));
    act(() => void vi.advanceTimersByTime(300));
    expect(dialog()).toBeNull();
    act(() => void vi.advanceTimersByTime(700));
    expect(text()).toContain('Waiting for Bo');
    expect(text()).toContain('Carrying on solo in 11 s');
    await press('Carry on solo now');
    expect(s.continueSolo).toHaveBeenCalled();
    show(createElement(ReconnectOverlay, { session: dropped({ paused: false, reconnecting: false, waitingFor: null, dropDeadline: null, solo: true }) }));
    expect(dialog()).toBeNull();
    expect(env.toasts).toEqual(["Bo drifted off — you're playing solo now"]);
  });

  it("with onDrop 'end' it offers no solo, only the way out", async () => {
    const onLeave = vi.fn();
    show(createElement(ReconnectOverlay, { session: dropped({ onDrop: 'end' }), onLeave }));
    act(() => void vi.advanceTimersByTime(500));
    expect(button('Carry on solo now')).toBeUndefined();
    expect(text()).toContain('The round ends in');
    await press('Leave the game');
    expect(onLeave).toHaveBeenCalled();
  });

  it('tells me when it is my phone', () => {
    show(createElement(ReconnectOverlay, { session: dropped({ waitingFor: 'me' }) }));
    act(() => void vi.advanceTimersByTime(500));
    expect(text()).toContain('This phone lost its connection');
  });
});
