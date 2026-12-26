// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChirpDoc, MeDoc, Row } from '../types';

const T = 1_800_000_000_000;
const world = vi.hoisted(() => ({
  chirps: [] as unknown[], me: undefined as unknown, loaded: true, inbox: [] as { key: string }[], live: null as null | ((msg: unknown) => void), clear: [] as string[], merged: [] as unknown[],
}));
vi.mock('@/core/sdk', () => ({ now: () => Date.now(), channel: () => ({ on: (cb: (msg: unknown) => void) => { world.live = cb; return () => { world.live = null; }; } }) }));
vi.mock('@/core/fx', () => ({ haptics: { tap: () => undefined } }));
vi.mock('@/core/services', () => ({
  useInbox: () => ({ items: world.inbox }),
  notify: { clear: (key: string) => { world.clear.push(key); world.inbox = world.inbox.filter((i) => i.key !== key); return Promise.resolve(); } },
}));
vi.mock('../act/chirp', () => ({ chirpKey: (id: string) => `chirp:${id}` }));
vi.mock('../data', () => ({
  C: { me: 'me', chirps: 'chirps' }, LIVE: 'live', useChirps: () => world.chirps, useMeDoc: () => ({ data: world.me }), useLoaded: () => world.loaded,
  mergeMe: (_id: string, patch: unknown) => { world.merged.push(patch); return Promise.resolve(); },
}));
const { useReel } = await import('./useReel');
type Reel = ReturnType<typeof useReel>;

const chirp = (id: string, over: Partial<ChirpDoc> = {}): Row<ChirpDoc> => ({ id, data: { from: 'b', to: 'a', call: 'coo', at: T - 60_000, ...over } });
let root: Root;
let reel: Reel;
let input = { meId: 'a', partnerId: 'b' as string | null, quiet: false, paused: false };
function Probe(): null { reel = useReel(input); return null; }
const render = (): void => act(() => root.render(createElement(Probe)));
const pass = (ms: number): void => act(() => { vi.advanceTimersByTime(ms); });
/** Lets everything play; returns the ids in order. */
function playAll(): string[] {
  const ids: string[] = [];
  for (let i = 0; i < 12; i++) {
    pass(300);
    if (!reel.playing) break;
    ids.push(reel.playing.id);
    act(() => reel.onPlayed());
  }
  return ids;
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers({ now: T });
  Object.assign(world, { chirps: [], me: {} satisfies MeDoc, loaded: true, inbox: [{ key: 'chirp:b' }], clear: [], merged: [] });
  input = { meId: 'a', partnerId: 'b', quiet: false, paused: false };
  root = createRoot(document.createElement('div'));
});
afterEach(() => { act(() => root.unmount()); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('the reel', () => {
  it('replays the newest five of eight, oldest first, then remembers and clears the notice', () => {
    world.chirps = Array.from({ length: 8 }, (_, i) => chirp(`0${i}`));
    render();
    expect(playAll()).toEqual(['03', '04', '05', '06', '07']);
    expect(reel.captions).toHaveLength(5);
    pass(1_500);
    expect(reel.captions).toEqual([]);
    expect(world.merged.at(-1)).toEqual({ heard: '07' });
    expect(world.clear).toEqual(['chirp:b']);
  });
  it('replays nothing I have heard, and still clears the notice once', () => {
    world.chirps = [chirp('01'), chirp('02')];
    world.me = { heard: '02' };
    render();
    expect(playAll()).toEqual([]);
    pass(5_000);
    expect(world.clear).toEqual(['chirp:b']);
    expect(world.merged).toEqual([]);
  });
  it('clears a notice that lands after its call has played', () => {
    world.inbox = [];
    render();
    pass(5_000);
    expect(world.clear).toEqual([]);
    world.inbox = [{ key: 'chirp:b' }];
    render();
    pass(1_500);
    expect(world.clear).toEqual(['chirp:b']);
  });
  it('waits for my cursor to be read again, though an older one is cached', () => {
    world.chirps = [chirp('01'), chirp('02')];
    world.me = {};
    world.loaded = false;
    render();
    pass(1_000);
    expect(reel.playing).toBeNull();
    world.loaded = true;
    world.me = { heard: '01' }; // my other phone played it
    render();
    expect(playAll()).toEqual(['02']);
  });
  it('plays a live call once, though it also arrives as a document', () => {
    render();
    act(() => world.live?.({ t: 'chirp', id: '05', call: 'hum', at: T }));
    expect(playAll()).toEqual(['05']);
    world.chirps = [chirp('05', { call: 'hum', at: T })];
    render();
    expect(playAll()).toEqual([]);
    expect(reel.heardLive()).toMatchObject({ id: '05' });
  });
  it('ignores live messages that make no sense', () => {
    render();
    act(() => { world.live?.(null); world.live?.({ t: 'chirp', id: 7, call: 'hum', at: T }); world.live?.({ t: 'chirp', id: '1', call: 'moo', at: T }); });
    expect(playAll()).toEqual([]);
  });
  it('holds calls under Quiet water until I ask, and only those', () => {
    world.chirps = [chirp('01'), chirp('02')];
    input.quiet = true;
    render();
    pass(2_000);
    expect(reel.playing).toBeNull();
    expect(reel.waiting).toBe(true);
    expect(world.clear).toEqual([]);
    act(() => reel.playWaiting());
    expect(playAll()).toEqual(['01', '02']);
    world.chirps = [...world.chirps, chirp('03')];
    render();
    pass(1_000);
    expect(reel.playing).toBeNull();
    expect(reel.waiting).toBe(true);
  });
  it('waits behind an open sheet, and when unpaired there is nothing to play', () => {
    world.chirps = [chirp('01')];
    input.paused = true;
    render();
    pass(1_000);
    expect(reel.playing).toBeNull();
    input = { ...input, paused: false, partnerId: null };
    render();
    expect(playAll()).toEqual([]);
  });
  it('cheers for 800 ms when my call was answered', () => {
    world.chirps = [chirp('01', { from: 'a', to: 'b', at: T - 2_000 }), chirp('02', { at: T, re: '01' })];
    render();
    expect(playAll()).toEqual(['02']);
    expect(reel.cheering).toBe(true);
    pass(800);
    expect(reel.cheering).toBe(false);
  });
});
