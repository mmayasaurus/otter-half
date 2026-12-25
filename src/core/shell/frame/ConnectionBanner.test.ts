import { describe, expect, it } from 'vitest';
import { bannerState, bannerText } from './ConnectionBanner';

describe('connection banner', () => {
  it('stays quiet until the first connection has had a moment', () => {
    expect(bannerState({ online: false, syncing: false, pendingWrites: 0 }, true, false)).toEqual({ kind: 'hidden' });
  });
  it('shows offline with the pending count', () => {
    expect(bannerState({ online: false, syncing: false, pendingWrites: 3 }, true, true)).toEqual({ kind: 'offline', pending: 3 });
    expect(bannerState({ online: true, syncing: false, pendingWrites: 0 }, false, true)).toEqual({ kind: 'offline', pending: 0 });
  });
  it('shows syncing only with writes on the way', () => {
    expect(bannerState({ online: true, syncing: true, pendingWrites: 2 }, true, true)).toEqual({ kind: 'syncing', pending: 2 });
    expect(bannerState({ online: true, syncing: true, pendingWrites: 0 }, true, true)).toEqual({ kind: 'hidden' });
    expect(bannerState({ online: true, syncing: false, pendingWrites: 0 }, true, true)).toEqual({ kind: 'hidden' });
  });
  it('words it without alarm', () => {
    expect(bannerText({ kind: 'offline', pending: 0 })).toContain('kept on this phone');
    expect(bannerText({ kind: 'offline', pending: 1 })).toContain('1 change is');
    expect(bannerText({ kind: 'offline', pending: 4 })).toContain('4 changes are');
    expect(bannerText({ kind: 'syncing', pending: 1 })).toBe('Sending 1 change…');
    expect(bannerText({ kind: 'hidden' })).toBe('');
  });
});
