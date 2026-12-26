import { describe, expect, it } from 'vitest';
import { resolveGate } from '../gate';
import type { GateCtx } from '../types';

const base: GateCtx = { path: '/', search: '', standalone: true, platform: 'ios-safari', hasSession: true, removed: false, installSkipped: false };
const to = (patch: Partial<GateCtx>): string => {
  const d = resolveGate({ ...base, ...patch });
  return d.kind === 'allow' ? 'allow' : d.to;
};

describe('resolveGate', () => {
  it('1. sets a removed member ashore, wherever they are', () => {
    expect(to({ removed: true, path: '/hub/play' })).toBe('/welcome/adrift');
    expect(to({ removed: true, hasSession: false, standalone: false })).toBe('/welcome/adrift');
    expect(to({ removed: true, path: '/welcome/adrift' })).toBe('allow');
    for (const gate of [{}, { hasSession: false }, { hasSession: false, standalone: false }]) expect(to({ ...gate, removed: true, path: '/aboard' })).toBe('allow');
  });
  it('2. keeps the install coach for browser tabs', () => {
    expect(to({ path: '/install' })).toBe('/');
    expect(to({ path: '/install', standalone: false })).toBe('allow');
    expect(to({ path: '/install', standalone: false, hasSession: false })).toBe('allow');
  });
  it('3.1 sends a new browser tab to the coach and carries the code along', () => {
    const tab = { standalone: false, hasSession: false };
    expect(to({ ...tab, path: '/' })).toBe('/install');
    expect(to({ ...tab, path: '/f/us-lists' })).toBe('/install');
    expect(to({ ...tab, path: '/join', search: '?c=K7M4QX' })).toBe('/install?c=K7M4QX');
    expect(to({ ...tab, path: '/join', search: '?from=x&c=k7m-4qx' })).toBe('/install?c=K7M4QX');
    expect(to({ ...tab, path: '/join/ABCD2345' })).toBe('/install?c=ABCD2345');
    expect(to({ ...tab, path: '/join', search: '?c=hello' })).toBe('/install');
    expect(to({ ...tab, path: '/join', search: '?c=%E0%A4%A' })).toBe('/install');
  });
  it('3.2 lets welcome and join through once skipped or installed', () => {
    for (const gate of [{ hasSession: false }, { hasSession: false, standalone: false, installSkipped: true }]) {
      for (const path of ['/join', '/join/ABCD2345', '/welcome', '/welcome/you', '/welcome/otter', '/welcome/raft', '/welcome/adrift']) expect(to({ ...gate, path })).toBe('allow');
      for (const step of ['invite', 'basket', 'confirm', 'aboard', 'crates', 'raft-key', 'first-question']) expect(to({ ...gate, path: `/welcome/${step}` })).toBe('/welcome');
    }
  });
  it('3.3 and 3.4 pick up a kept code, else say hello', () => {
    expect(to({ hasSession: false, pendingCode: 'K7M4QX' })).toBe('/join?c=K7M4QX');
    expect(to({ hasSession: false, pendingCode: 'junk' })).toBe('/welcome');
    expect(to({ hasSession: false, path: '/hub/cove' })).toBe('/welcome');
  });
  it('4. skips setup for somebody aboard, unless they are switching Rafts', () => {
    for (const path of ['/welcome', '/welcome/', '/welcome/you', '/welcome/otter', '/welcome/raft']) {
      expect(to({ path })).toBe('/');
      expect(to({ path, joining: true })).toBe('allow');
    }
    for (const path of ['/', '/welcome/invite', '/welcome/crates', '/join', '/f/pet-cove']) expect(to({ path })).toBe('allow');
    expect(to({ path: '/hub/play', standalone: false })).toBe('allow');
  });
});
