import { describe, expect, it } from 'vitest';
import { PUSH_CLIENT_CONFIG } from '../config';
import { handedOverTurn, readOffers, recordOffer, shouldOffer } from '../logic/offer';
import { applicationKey, fnv1a, fromBase64Url, inAppPath, parsePushData, sameBytes } from '../logic/payload';
import { derivePushState, platformOf, systemPathFor } from '../logic/state';
import { FAKE_KEY } from '../testing';
import type { PushEnv, PushState } from '../types';

const DAY = 86_400_000;
const env = (over: Partial<PushEnv> = {}): PushEnv => ({
  platform: 'ios', standalone: true, hasServiceWorker: true, hasPushManager: true, hasNotification: true, serverReady: true,
  permission: 'granted', optedOut: false, hasSubscription: true, registered: true, ...over,
});

describe('derivePushState', () => {
  const rows: [string, Partial<PushEnv>, PushState][] = [
    ['iPhone tab', { standalone: false }, 'needs-install'],
    ['Android tab', { platform: 'android', standalone: false }, 'needs-install'],
    ['a tab wins over a missing PushManager', { standalone: false, hasPushManager: false }, 'needs-install'],
    ['installed, no PushManager', { hasPushManager: false }, 'unsupported'],
    ['no service worker', { hasServiceWorker: false }, 'unsupported'],
    ['no Notification', { hasNotification: false }, 'unsupported'],
    ['server without keys', { serverReady: false }, 'unsupported'],
    ['denied', { permission: 'denied' }, 'denied'],
    ['never asked', { permission: 'default' }, 'not-asked'],
    ['granted but switched off here', { optedOut: true }, 'not-asked'],
    ['all good', {}, 'subscribed'],
    ['subscription gone', { hasSubscription: false, registered: false }, 'lapsed'],
    ['server does not know it', { registered: false }, 'lapsed'],
    ['a desktop tab may subscribe', { platform: 'desktop', standalone: false }, 'subscribed'],
  ];
  it.each(rows)('%s', (_name, over, state) => expect(derivePushState(env(over))).toBe(state));
});

describe('platformOf and systemPathFor', () => {
  it('knows phones, disguised iPads and computers', () => {
    expect(platformOf({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X)' })).toBe('ios');
    expect(platformOf({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios');
    expect(platformOf({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 })).toBe('desktop');
    expect(platformOf({ userAgent: 'Mozilla/5.0 (Linux; Android 15)' })).toBe('android');
  });
  it('has steps for every platform', () => {
    expect(systemPathFor('ios')[0]).toBe('Open Settings');
    expect(systemPathFor('android')).toHaveLength(3);
    expect(systemPathFor('desktop')).toHaveLength(2);
  });
});

describe('shouldOffer', () => {
  const now = 100 * DAY;
  const ctx = { state: 'not-asked' as PushState, moment: 'first-turn' as const, nowMs: now, path: '/f/table-chess/m/1', hasPartner: true };
  const none = { count: 0, lastAt: null };

  it('settings is always allowed, whatever the state', () => {
    expect(shouldOffer({ count: 9, lastAt: now }, { ...ctx, moment: 'settings', state: 'denied', path: '/welcome', optedOut: true })).toBe(true);
  });
  it.each(['unsupported', 'needs-install', 'denied', 'subscribed', 'lapsed'] as const)('never when %s', (state) => {
    expect(shouldOffer(none, { ...ctx, state })).toBe(false);
  });
  it('never after "Turn off on this phone"', () => expect(shouldOffer(none, { ...ctx, optedOut: true })).toBe(false));
  it('three times at most', () => {
    expect(shouldOffer({ count: 2, lastAt: now - 40 * DAY }, ctx)).toBe(true);
    expect(shouldOffer({ count: 3, lastAt: now - 400 * DAY }, ctx)).toBe(false);
  });
  it('waits 0, 7 and 30 days, to the millisecond', () => {
    expect(shouldOffer({ count: 0, lastAt: now }, ctx)).toBe(true);
    expect(shouldOffer({ count: 1, lastAt: now - 7 * DAY + 1 }, ctx)).toBe(false);
    expect(shouldOffer({ count: 1, lastAt: now - 7 * DAY }, ctx)).toBe(true);
    expect(shouldOffer({ count: 2, lastAt: now - 30 * DAY + 1 }, ctx)).toBe(false);
    expect(shouldOffer({ count: 2, lastAt: now - 30 * DAY }, ctx)).toBe(true);
  });
  it.each(['/welcome', '/join/K7QM', '/install?x=1'])('never on %s', (path) => expect(shouldOffer(none, { ...ctx, path })).toBe(false));
  it('a path that merely starts the same is fine', () => expect(shouldOffer(none, { ...ctx, path: '/joinery' })).toBe(true));
  it('first-turn needs a partner, paired does not ask', () => {
    expect(shouldOffer(none, { ...ctx, hasPartner: false })).toBe(false);
    expect(shouldOffer(none, { ...ctx, moment: 'paired', hasPartner: false })).toBe(true);
  });
  it('bookkeeping survives damaged prefs', () => {
    expect(readOffers('nonsense')).toEqual(none);
    expect(readOffers({ count: -1 })).toEqual(none);
    expect(readOffers({ count: 1.9, lastAt: 'x' })).toEqual({ count: 1, lastAt: null });
    expect(recordOffer({ count: 1, lastAt: 5 }, 9)).toEqual({ count: 2, lastAt: 9 });
    expect(PUSH_CLIENT_CONFIG.offers.gapsMs).toHaveLength(PUSH_CLIENT_CONFIG.offers.max);
  });
});

describe('handedOverTurn', () => {
  const turn = { from: 'me', to: 'them', kind: 'turn', at: 200 };
  it('sees only a new turn from me to my partner', () => {
    expect(handedOverTurn([turn], 'me', 'them', 100)).toBe(true);
    expect(handedOverTurn([turn], 'me', 'them', 200)).toBe(false);
    expect(handedOverTurn([turn], 'them', 'me', 100)).toBe(false);
    expect(handedOverTurn([{ ...turn, kind: 'info' }, null, undefined], 'me', 'them', 100)).toBe(false);
  });
});

describe('parsePushData', () => {
  const origin = 'https://raft.example';
  const push = (n: object, top: object = {}) => JSON.stringify({ web_push: 8030, notification: { title: 'Hello', navigate: `${origin}/?n=a1`, ...n }, ...top });
  const fallback = { title: 'A bottle washed up', url: `${origin}/inbox` };

  it('reads a full payload', () => {
    expect(parsePushData(push({ body: 'There', tag: 'a1' }, { app_badge: 3 }), origin)).toEqual({ title: 'Hello', body: 'There', tag: 'a1', url: `${origin}/?n=a1`, badge: 3 });
  });
  it('accepts the badge inside the notification too, and a zero', () => {
    expect(parsePushData(push({ app_badge: 2 }), origin).badge).toBe(2);
    expect(parsePushData(push({}, { app_badge: 0 }), origin).badge).toBe(0);
  });
  it.each([
    ['nothing', null],
    ['an empty string', ''],
    ['not JSON', 'hello there'],
    ['JSON that is not a push', '{"notification":{"title":"x","navigate":"/"}}'],
    ['a JSON null', 'null'],
    ['no title', push({ title: '  ' })],
    ['another origin', push({ navigate: 'https://elsewhere.example/' })],
    ['a script address', push({ navigate: 'javascript:alert(1)' })],
    ['no address', push({ navigate: 7 })],
  ])('%s becomes the generic bottle', (_name, text) => expect(parsePushData(text, origin)).toEqual(fallback));
  it('cuts long text on whole characters', () => {
    const shown = parsePushData(push({ title: '\u{1F9A6}'.repeat(90), body: 'b'.repeat(400) }), origin);
    expect(Array.from(shown.title)).toHaveLength(80);
    expect(shown.title.endsWith('\u{1F9A6}')).toBe(true);
    expect(shown.body).toHaveLength(160);
  });
});

describe('small encodings', () => {
  it('decodes base64url and only takes a real public key', () => {
    expect([...fromBase64Url('AQID_-8')!]).toEqual([1, 2, 3, 255, 239]);
    expect(fromBase64Url('a b')).toBeNull();
    expect(applicationKey(FAKE_KEY)).toHaveLength(65);
    expect(applicationKey(FAKE_KEY.slice(0, 40))).toBeNull();
    expect(applicationKey('A'.repeat(87))).toBeNull(); // right length, not an uncompressed point
  });
  it('compares bytes and hashes endpoints', () => {
    const key = applicationKey(FAKE_KEY)!;
    expect(sameBytes(key.slice().buffer, key)).toBe(true);
    expect(sameBytes(new Uint8Array(65).buffer, key)).toBe(false);
    expect(sameBytes(null, key)).toBe(false);
    expect(fnv1a('')).toBe('811c9dc5');
    expect(fnv1a('a')).toBe('e40c292c');
  });
  it('turns a tapped address into an in-app path, never another site', () => {
    expect(inAppPath('https://raft.example/?n=a', 'https://raft.example')).toBe('/?n=a');
    expect(inAppPath('/inbox', 'https://raft.example')).toBe('/inbox');
    expect(inAppPath('https://elsewhere.example/', 'https://raft.example')).toBeNull();
    expect(inAppPath(4, 'https://raft.example')).toBeNull();
  });
});
