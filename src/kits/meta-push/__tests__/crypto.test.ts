// The published example of RFC 8291 (section 5 and Appendix A), VAPID, and the subscription checks.
import { describe, expect, it, vi } from 'vitest';
import { PUSH_CONFIG, UNUSABLE_KEYS, checkSubscription, deleteSubscription, d1Subs, encryptPayload, isPushEndpoint, keyAnswer, putSubscription, readVapid, retryAfterMs, sendPushDetailed, vapidAuthorization } from '../server';
import type { PushPayload, VapidKeys } from '../server';
import { fromB64u, toB64u, utf8 } from '../server/b64';
import { deriveKeys } from '../server/crypto';
import { NOON, memoryD1, subRow } from './serverWorld';

const V = {
  plaintext: 'When I grow up, I want to be a watermelon',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  secret: 'kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs',
  ikm: 'S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg',
  cek: 'oIhVW04MRdy2XN9CiKLxTg',
  nonce: '4h_95klXJ5E_qnoN',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};
/** 65 bytes that start like a public key and are not one. */
const OFF_CURVE = toB64u(new Uint8Array(65).fill(7).fill(4, 0, 1));
const jwkOf = (pub: string, d?: string) => {
  const raw = fromB64u(pub)!;
  return { kty: 'EC', crv: 'P-256', x: toB64u(raw.slice(1, 33)), y: toB64u(raw.slice(33)), ...(d ? { d } : {}) };
};
const ecdh = { name: 'ECDH', namedCurve: 'P-256' };
const sub = { p256dh: V.uaPublic, auth: V.auth };
const entropy = async () => ({
  salt: fromB64u(V.salt)!,
  localKeyPair: {
    privateKey: await crypto.subtle.importKey('jwk', jwkOf(V.asPublic, V.asPrivate), ecdh, true, ['deriveBits']),
    publicKey: await crypto.subtle.importKey('jwk', jwkOf(V.asPublic), ecdh, true, []),
  },
});

describe('message encryption', () => {
  it('gives the published intermediate values and body', async () => {
    const k = await deriveKeys(sub, await entropy());
    expect({ secret: toB64u(k.secret), ikm: toB64u(k.ikm), cek: toB64u(k.cek), nonce: toB64u(k.nonce) }).toEqual({ secret: V.secret, ikm: V.ikm, cek: V.cek, nonce: V.nonce });
    const body = await encryptPayload(utf8(V.plaintext), sub, await entropy());
    expect(body).toHaveLength(144);
    expect(toB64u(body)).toBe(V.body);
  });
  it('a phone can read what was sent, and no two messages share a key', async () => {
    const phone = await crypto.subtle.generateKey(ecdh, true, ['deriveBits']);
    const uaPublic = new Uint8Array(await crypto.subtle.exportKey('raw', phone.publicKey));
    const auth = crypto.getRandomValues(new Uint8Array(16));
    const to = { p256dh: toB64u(uaPublic), auth: toB64u(auth) };
    const [one, two] = [await encryptPayload(utf8('hello'), to), await encryptPayload(utf8('hello'), to)];
    expect(toB64u(one)).not.toBe(toB64u(two));
    // The receiving side, written out from the RFC with node's own HKDF rather than with the code under test.
    const salt = one.slice(0, 16);
    const asPublic = one.slice(21, 86);
    const theirs = await crypto.subtle.importKey('raw', asPublic, ecdh, false, []);
    const secret = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, phone.privateKey, 256);
    const hkdf = async (s: Uint8Array<ArrayBuffer>, ikm: ArrayBuffer, info: Uint8Array<ArrayBuffer>, bits: number) =>
      crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits);
    const ikm = await hkdf(auth, secret, new Uint8Array([...utf8('WebPush: info\0'), ...uaPublic, ...asPublic]), 256);
    const cek = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 128), 'AES-GCM', false, ['decrypt']);
    const iv = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 96);
    const clear = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cek, one.slice(86)));
    expect(new TextDecoder().decode(clear.slice(0, -1))).toBe('hello');
    expect(clear.at(-1)).toBe(2);
  });
  it('refuses keys that are not keys', async () => {
    await expect(encryptPayload(utf8('x'), { p256dh: 'not base64!', auth: V.auth })).rejects.toThrow('unusable');
  });
});

const keys: VapidKeys = { publicKey: V.asPublic, privateJwk: jwkOf(V.asPublic, V.asPrivate), subject: 'https://raft.example' };
const part = (text: string) => JSON.parse(new TextDecoder().decode(fromB64u(text)!)) as Record<string, unknown>;

describe('vapidAuthorization', () => {
  const now = 1_800_000_000;
  it('is a token the public key verifies', async () => {
    const header = await vapidAuthorization('https://web.push.apple.com/abc?x=1', keys, now);
    const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header)!;
    expect(k).toBe(V.asPublic);
    const [head, claims, signature] = jwt!.split('.') as [string, string, string];
    expect(part(head)).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(part(claims)).toEqual({ aud: 'https://web.push.apple.com', exp: now + 43_200, sub: 'https://raft.example' });
    const pub = await crypto.subtle.importKey('raw', fromB64u(V.asPublic)!, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, fromB64u(signature)!, utf8(`${head}.${claims}`))).toBe(true);
  });
  it('is reused per push service until an hour before it ends', async () => {
    const at = (sec: number, host = 'fcm.googleapis.com') => vapidAuthorization(`https://${host}/x`, keys, sec);
    const first = await at(now);
    expect(await at(now + 43_200 - 3_601)).toBe(first);
    expect(await at(now, 'updates.push.services.mozilla.com')).not.toBe(first);
    expect(await at(now + 43_200 - 3_600)).not.toBe(first);
  });
});

describe('sending', () => {
  const payload: PushPayload = { web_push: 8030, notification: { title: 'Hi', navigate: 'https://raft.example/' }, app_badge: 0 };
  const to = { endpoint: 'https://web.push.apple.com/abc', ...sub };
  it('posts one encrypted record with the right headers and follows no redirect', async () => {
    const fetcher = vi.fn(async (_url: string, _init: { headers: Record<string, string>; body: Uint8Array; redirect: string; method: string }) => ({ status: 429, headers: { get: (n: string) => (n === 'Retry-After' ? '120' : null) } }));
    const res = await sendPushDetailed(to, payload, { ttl: 60, topic: 't', urgency: 'low' }, { keys, nowMs: NOON, fetcher });
    expect(res).toEqual({ status: 429, retryAfterMs: 120_000 });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(to.endpoint);
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual' });
    expect(init.headers).toMatchObject({ TTL: '60', Topic: 't', Urgency: 'low', 'Content-Encoding': 'aes128gcm' });
    expect(init.headers.Authorization).toMatch(/^vapid t=/);
    expect(init.body.length).toBe(86 + JSON.stringify(payload).length + 1 + 16);
  });
  it('status 0 when nobody answers', async () => {
    const fetcher = async () => { throw new TypeError('network'); };
    expect(await sendPushDetailed(to, payload, { ttl: 60 }, { keys, nowMs: NOON, fetcher })).toEqual({ status: 0, retryAfterMs: null });
  });
  it('says so when the time was up, which is not the same as being refused', async () => {
    const over = new AbortController();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(over.signal);
    const fetcher = (_url: string, init: { signal: AbortSignal }) =>
      new Promise<never>((_, reject) => {
        init.signal.addEventListener('abort', () => reject(new DOMException('timed out', 'TimeoutError')));
        over.abort();
      });
    expect(await sendPushDetailed(to, payload, { ttl: 60 }, { keys, nowMs: NOON, fetcher })).toEqual({ status: 0, retryAfterMs: null, timedOut: true });
    expect(timeout).toHaveBeenCalledWith(PUSH_CONFIG.fetchTimeoutMs);
    timeout.mockRestore();
  });
  it('a key that is not on the curve: nothing is posted, and the answer says whose fault it is', async () => {
    const fetcher = vi.fn();
    expect(await sendPushDetailed({ ...to, p256dh: OFF_CURVE }, payload, { ttl: 60 }, { keys, nowMs: NOON, fetcher })).toEqual({ status: UNUSABLE_KEYS, retryAfterMs: null });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('reads Retry-After in both forms', () => {
    expect(retryAfterMs('120', NOON)).toBe(120_000);
    expect(retryAfterMs(new Date(NOON + 90_000).toUTCString(), NOON)).toBe(90_000);
    expect(retryAfterMs(new Date(NOON - 90_000).toUTCString(), NOON)).toBe(0);
    for (const odd of [null, '', '-5', '1.5', 'soon']) expect(retryAfterMs(odd, NOON)).toBeNull();
  });
});

describe('the routes', () => {
  const env = { VAPID_PUBLIC_KEY: V.asPublic, VAPID_PRIVATE_JWK: JSON.stringify(jwkOf(V.asPublic, V.asPrivate)), VAPID_SUBJECT: 'https://raft.example' };
  const body = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: V.uaPublic, auth: V.auth }, platform: 'ios', tz: 'Europe/Lisbon' };

  it('without complete settings there is no push', async () => {
    expect(await readVapid(env)).toEqual({ ...keys });
    for (const key of Object.keys(env)) expect(await readVapid({ ...env, [key]: undefined })).toBeNull();
    expect(await readVapid({ ...env, VAPID_PRIVATE_JWK: '{' })).toBeNull();
    expect(await readVapid({ ...env, VAPID_PUBLIC_KEY: V.auth })).toBeNull();
    expect(keyAnswer(null).status).toBe(503);
    expect(keyAnswer(keys)).toEqual({ status: 200, body: { key: V.asPublic }, headers: { 'Cache-Control': 'max-age=86400' } });
  });
  it('two keys that do not belong together are no push either, and the log says so once', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const other = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const otherJwk = JSON.stringify(await crypto.subtle.exportKey('jwk', other.privateKey));
    for (let i = 0; i < 3; i++) expect(await readVapid({ ...env, VAPID_PRIVATE_JWK: otherJwk })).toBeNull();
    expect(error).toHaveBeenCalledOnce();
    expect(String(error.mock.calls[0])).toMatch(/not a pair/);
    expect(String(error.mock.calls[0])).not.toContain((JSON.parse(otherJwk) as { d: string }).d);
    expect(await readVapid({ ...env, VAPID_PRIVATE_JWK: JSON.stringify({ ...jwkOf(V.asPublic), d: 'AAAA' }) })).toBeNull(); // no key at all
    expect(await readVapid(env)).not.toBeNull();
    error.mockRestore();
  });
  it('takes only real push services', () => {
    for (const good of ['https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://db5p.notify.windows.com/w/?token=x']) expect(isPushEndpoint(good), good).toBe(true);
    for (const bad of ['http://fcm.googleapis.com/x', 'https://push.apple.com/x', 'https://evilpush.apple.com.example/x', 'https://fcm.googleapis.com.example/x', 'https://xfcm.googleapis.com/x',
      'https://user@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/x', 'nonsense', 7, `https://fcm.googleapis.com/${'x'.repeat(1_024)}`]) expect(isPushEndpoint(bad), String(bad)).toBe(false);
  });
  it('checks the keys, the platform and the zone', () => {
    expect(checkSubscription(body)).toMatchObject({ tz: 'Europe/Lisbon', platform: 'ios' });
    expect(checkSubscription({ ...body, tz: 'Mars/Olympus' })).toMatchObject({ tz: 'UTC' });
    for (const bad of [null, {}, { ...body, keys: null }, { ...body, keys: { ...body.keys, p256dh: V.auth } }, { ...body, keys: { ...body.keys, auth: 'AAAA' } }, { ...body, platform: 'toaster' }]) expect(checkSubscription(bad)).toBeTypeOf('string');
  });
  it('refuses a key that has the right length but is no key', async () => {
    const subs = d1Subs(memoryD1());
    const answer = await putSubscription({ spaceId: 'raft', memberId: 'b', deviceId: 'd' }, { ...body, keys: { ...body.keys, p256dh: OFF_CURVE } }, { subs, now: 1, newId: () => 'x' });
    expect(answer.status).toBe(400);
    expect(await subs.of('raft', 'b')).toEqual([]);
  });
  it('one row per phone, three phones per member, the oldest gives way', async () => {
    const subs = d1Subs(memoryD1());
    let n = 0;
    const put = (deviceId: string, now: number, endpoint = `https://web.push.apple.com/${deviceId}`, memberId = 'b') =>
      putSubscription({ spaceId: 'raft', memberId, deviceId }, { ...body, endpoint }, { subs, now, newId: () => `id${++n}` });
    expect(await put('d1', 1)).toEqual({ status: 200, body: { ok: true } });
    await put('d1', 2, 'https://web.push.apple.com/renewed');
    expect(await subs.of('raft', 'b')).toMatchObject([{ id: 'id1', device_id: 'd1', endpoint: 'https://web.push.apple.com/renewed', created_at: 1, updated_at: 2 }]);
    await put('d2', 3);
    await put('d3', 4);
    await put('d4', 5);
    expect((await subs.of('raft', 'b')).map((r) => r.device_id)).toEqual(['d4', 'd3', 'd2']);
    await put('d9', 6, 'https://web.push.apple.com/d4', 'a'); // the same browser, now signed in as someone else
    expect((await subs.of('raft', 'b')).map((r) => r.device_id)).toEqual(['d3', 'd2']);
    expect(await deleteSubscription({ spaceId: 'raft', memberId: 'b', deviceId: 'd3' }, { subs })).toEqual({ status: 204 });
    expect(await deleteSubscription({ spaceId: 'raft', memberId: 'b', deviceId: 'd3' }, { subs })).toEqual({ status: 204 });
    await subs.dropSpace('raft');
    expect(await subs.of('raft', 'a')).toEqual([]);
    expect((await putSubscription({ spaceId: 'raft', memberId: 'b', deviceId: 'd' }, { ...body, endpoint: 'https://10.0.0.1/' }, { subs, now: 1, newId: () => 'x' })).status).toBe(400);
  });
  it('a phone that was signed out has no subscription: none is kept, taken over or found', async () => {
    const d1 = memoryD1();
    const subs = d1Subs(d1);
    const put = (deviceId: string, id: string) => putSubscription({ spaceId: 'raft', memberId: 'b', deviceId }, body, { subs, now: 1, newId: () => id });
    await put('d1', 'one');
    d1.signOut('d1'); // the row is still there, as after a clean-up that failed
    expect([await subs.of('raft', 'b'), await subs.byId('one')]).toEqual([[], null]);
    await put('d2', 'two'); // the same browser, signed in again
    d1.signOut('d3');
    expect(await put('d3', 'three')).toMatchObject({ status: 401, body: { error: { code: 'unauthorized' } } });
    expect((await subs.of('raft', 'b')).map((r) => r.id)).toEqual(['two']);
  });
  it('a success clears the failures; eight in a row delete the row', async () => {
    const subs = d1Subs(memoryD1());
    await subs.put(subRow());
    for (let i = 0; i < 7; i++) await subs.failed('s1');
    expect(await subs.byId('s1')).toMatchObject({ fail_count: 7 });
    await subs.sent('s1', 99);
    expect(await subs.byId('s1')).toMatchObject({ fail_count: 0, last_ok_at: 99 });
    for (let i = 0; i < 8; i++) await subs.failed('s1');
    expect(await subs.byId('s1')).toBeNull();
  });
});
