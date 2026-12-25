import { describe, expect, it } from 'vitest';
import { SETTLE_MS, initialSync, stepSync, syncDelay, type SyncInput } from './sync-logic';

const at = (over: Partial<SyncInput> = {}): SyncInput => ({ loaded: true, online: true, syncing: false, now: 1000, ...over });

describe('synced', () => {
  it('a hook mounted on a live, loaded collection is current at once', () => {
    expect(initialSync(at()).synced).toBe(true);
  });
  it('waits for the first load and for a refresh that is still running', () => {
    let s = initialSync(at({ loaded: false }));
    expect(s.synced).toBe(false);
    s = stepSync(s, at({ syncing: true }));
    expect(s.synced).toBe(false);
    s = stepSync(s, at());
    expect(s.synced).toBe(true);
  });
  it('is never current offline, even with a loaded cache', () => {
    const s = initialSync(at({ online: false }));
    expect(s.synced).toBe(false);
    expect(syncDelay(s, at({ online: false }))).toBeUndefined();
  });
  it('my own writes in flight do not take it away again', () => {
    const s = initialSync(at());
    expect(stepSync(s, at({ syncing: true }))).toBe(s);
  });
  it('losing the connection resets it, and a reconnect has to settle first', () => {
    let s = initialSync(at());
    s = stepSync(s, at({ online: false }));
    expect(s.synced).toBe(false);
    s = stepSync(s, at({ now: 5000 }));
    expect(s.synced).toBe(false);
    expect(syncDelay(s, at({ now: 5000 }))).toBe(SETTLE_MS);
    s = stepSync(s, at({ now: 5000 + SETTLE_MS - 1 }));
    expect(s.synced).toBe(false);
    s = stepSync(s, at({ now: 5000 + SETTLE_MS }));
    expect(s.synced).toBe(true);
  });
  it('a refresh that outlasts the settle time still blocks it', () => {
    let s = initialSync(at({ online: false }));
    s = stepSync(s, at({ now: 2000, syncing: true }));
    s = stepSync(s, at({ now: 9000, syncing: true }));
    expect(s.synced).toBe(false);
    expect(stepSync(s, at({ now: 9001 })).synced).toBe(true);
  });
});
