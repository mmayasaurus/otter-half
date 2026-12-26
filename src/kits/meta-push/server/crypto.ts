// VAPID (RFC 8292) and aes128gcm message encryption (RFC 8291 over RFC 8188), with WebCrypto and fetch only.
import { concat, fromB64u, toB64u, utf8 } from './b64';
import type { Bytes } from './b64';
import { PUSH_CONFIG } from './config';
import { UNUSABLE_KEYS } from './types';
import type { PushPayload, PushSubRow, SendOpts, SendResult } from './types';

export interface VapidKeys {
  /** base64url, uncompressed P-256 point (65 bytes). */
  publicKey: string;
  /** The private key as a JWK ({ kty: 'EC', crv: 'P-256', d, x, y }). */
  privateJwk: { kty?: string; crv?: string; d?: string; x?: string; y?: string };
  /** An https: URL of the app, or mailto:. */
  subject: string;
}

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const;
const RECORD_SIZE = new Uint8Array([0, 0, 0x10, 0]);

// ---- VAPID -----------------------------------------------------------------------------------------------

const jwts = new Map<string, { value: string; exp: number }>();
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;

function signingKey({ kty, crv, d, x, y }: VapidKeys['privateJwk']): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', { kty: kty ?? 'EC', crv: crv ?? 'P-256', d, x, y } as JsonWebKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

const pairs = new Map<string, Promise<boolean>>();

/**
 * Whether what the private half signs is what the public half verifies. The two are entered in separate steps, and every
 * push service would refuse a mixed-up pair. Looked at once: settings do not change while a Worker runs.
 */
export function isPair(keys: VapidKeys): Promise<boolean> {
  const name = `${keys.publicKey}|${JSON.stringify(keys.privateJwk)}`;
  let answer = pairs.get(name);
  if (!answer) {
    answer = (async () => {
      const probe = utf8('otter-half');
      const signature = await crypto.subtle.sign(SIGN, await signingKey(keys.privateJwk), probe);
      const point = fromB64u(keys.publicKey);
      return point !== null && crypto.subtle.verify(SIGN, await crypto.subtle.importKey('raw', point, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), signature, probe);
    })()
      .catch(() => false)
      .then((ok) => {
        if (!ok) console.error(JSON.stringify({ level: 'error', where: 'push', message: 'VAPID_PUBLIC_KEY and VAPID_PRIVATE_JWK are not a pair: push stays off' }));
        return ok;
      });
    pairs.set(name, answer);
  }
  return answer;
}

/** The Authorization header for one push service. The same token is reused until an hour before it expires. */
export async function vapidAuthorization(endpoint: string, keys: VapidKeys, nowSec: number): Promise<string> {
  const aud = new URL(endpoint).origin;
  const cacheKey = `${keys.publicKey}|${keys.subject}|${aud}`;
  const cached = jwts.get(cacheKey);
  if (cached && cached.exp - PUSH_CONFIG.jwt.reuseMarginSec > nowSec && cached.exp - PUSH_CONFIG.jwt.lifeSec <= nowSec) return cached.value;

  const exp = Math.floor(nowSec) + PUSH_CONFIG.jwt.lifeSec;
  const part = (value: unknown): string => toB64u(utf8(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp, sub: keys.subject })}`;
  // WebCrypto signs as raw r || s, which is exactly what a JWT carries.
  const signature = await crypto.subtle.sign(SIGN, await signingKey(keys.privateJwk), utf8(unsigned));
  const value = `vapid t=${unsigned}.${toB64u(new Uint8Array(signature))}, k=${keys.publicKey}`;
  jwts.set(cacheKey, { value, exp });
  return value;
}

// ---- encryption ------------------------------------------------------------------------------------------

export interface TestEntropy { salt: Bytes; localKeyPair: CryptoKeyPair }

export interface DerivedKeys { secret: Bytes; ikm: Bytes; cek: Bytes; nonce: Bytes; asPublic: Bytes; salt: Bytes }

async function hkdf(salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** Every intermediate value of RFC 8291 section 3.4; exported for the vector test. */
export async function deriveKeys(sub: { p256dh: string; auth: string }, test?: TestEntropy): Promise<DerivedKeys> {
  const uaPublic = fromB64u(sub.p256dh);
  const auth = fromB64u(sub.auth);
  if (!uaPublic || !auth) throw new Error('unusable subscription keys');
  const salt = test?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const pair = test?.localKeyPair ?? ((await crypto.subtle.generateKey(P256, true, ['deriveBits'])) as CryptoKeyPair);
  const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  const theirs = await crypto.subtle.importKey('raw', uaPublic, P256, false, []);
  // Not an inline literal: the Workers type of this parameter spells the field differently from the web standard.
  const agree: { name: string; public: CryptoKey } = { name: 'ECDH', public: theirs };
  const secret = new Uint8Array(await crypto.subtle.deriveBits(agree, pair.privateKey, 256));
  const ikm = await hkdf(auth, secret, concat(utf8('WebPush: info\0'), uaPublic, asPublic), 32);
  const cek = await hkdf(salt, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, utf8('Content-Encoding: nonce\0'), 12);
  return { secret, ikm, cek, nonce, asPublic, salt };
}

/** Whether a phone's public key is a real point on the curve; the right length alone proves nothing. */
export async function isUsableKey(p256dh: string): Promise<boolean> {
  const point = fromB64u(p256dh);
  if (!point) return false;
  return crypto.subtle.importKey('raw', point, P256, false, []).then(() => true, () => false);
}

/** One aes128gcm record: header, then the ciphertext of plaintext || 0x02. */
export async function encryptPayload(plaintext: Uint8Array, sub: { p256dh: string; auth: string }, test?: TestEntropy): Promise<Bytes> {
  const k = await deriveKeys(sub, test);
  const key = await crypto.subtle.importKey('raw', k.cek, 'AES-GCM', false, ['encrypt']);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: k.nonce }, key, concat(plaintext, new Uint8Array([2])));
  return concat(k.salt, RECORD_SIZE, new Uint8Array([k.asPublic.length]), k.asPublic, new Uint8Array(sealed));
}

// ---- sending ---------------------------------------------------------------------------------------------

/** Retry-After as milliseconds from now: seconds or an HTTP date. Null when missing or unreadable. */
export function retryAfterMs(header: string | null, nowMs: number): number | null {
  if (header === null) return null;
  const text = header.trim();
  if (/^\d+$/.test(text)) return Number(text) * 1000;
  if (!/[a-z]/i.test(text)) return null;
  const at = Date.parse(text);
  return Number.isNaN(at) ? null : Math.max(0, at - nowMs);
}

type Fetcher = (url: string, init: { method: string; headers: Record<string, string>; body: Bytes; redirect: 'manual'; signal: AbortSignal }) => Promise<{ status: number; headers: { get(name: string): string | null } }>;

/** POST one encrypted push. Status 0 = the push service could not be reached in time. */
export async function sendPushDetailed(
  sub: Pick<PushSubRow, 'endpoint' | 'p256dh' | 'auth'>,
  payload: PushPayload,
  o: SendOpts,
  env: { keys: VapidKeys; nowMs: number; fetcher?: Fetcher },
): Promise<SendResult> {
  const headers: Record<string, string> = {
    Authorization: await vapidAuthorization(sub.endpoint, env.keys, env.nowMs / 1000),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(o.ttl),
  };
  if (o.urgency) headers.Urgency = o.urgency;
  if (o.topic) headers.Topic = o.topic;
  let body: Bytes;
  try {
    body = await encryptPayload(utf8(JSON.stringify(payload)), sub);
  } catch {
    return { status: UNUSABLE_KEYS, retryAfterMs: null };
  }
  const send: Fetcher = env.fetcher ?? ((url, init) => fetch(url, init));
  const signal = AbortSignal.timeout(PUSH_CONFIG.fetchTimeoutMs);
  try {
    // Never follow a redirect: the endpoint was checked against the list of real push services, its target was not.
    const res = await send(sub.endpoint, { method: 'POST', headers, body, redirect: 'manual', signal });
    return { status: res.status, retryAfterMs: retryAfterMs(res.headers.get('Retry-After'), env.nowMs) };
  } catch {
    return { status: 0, retryAfterMs: null, ...(signal.aborted ? { timedOut: true } : {}) };
  }
}
