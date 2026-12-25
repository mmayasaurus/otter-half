// Reading a push message, and the small encodings the subscription needs. Pure.
// public/push-sw.js holds a hand copy of parsePushData; __tests__/pushSw.test.ts keeps the two in step.
import { PUSH_STRINGS } from '../pushStrings';
import type { ShownPush } from '../types';

const TITLE_MAX = 80;
const BODY_MAX = 160;

function cut(text: string, max: number): string {
  const points = Array.from(text);
  return points.length > max ? points.slice(0, max).join('') : text;
}

function originNow(): string {
  return typeof location === 'undefined' ? '' : location.origin;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** What to show for a push message. Anything unusable becomes the generic bottle; never throws. */
export function parsePushData(text: string | null, origin: string = originNow()): ShownPush {
  const fallback: ShownPush = { title: PUSH_STRINGS['push.fallback.title'], url: `${origin}/inbox` };
  try {
    const msg = record(JSON.parse(text ?? ''));
    const n = record(msg?.notification);
    if (!msg || !n || msg.web_push !== 8030) return fallback;
    if (typeof n.title !== 'string' || n.title.trim() === '' || typeof n.navigate !== 'string') return fallback;
    const url = new URL(n.navigate, origin);
    if (url.origin !== new URL(origin).origin) return fallback;
    const shown: ShownPush = { title: cut(n.title, TITLE_MAX), url: url.href };
    if (typeof n.body === 'string' && n.body !== '') shown.body = cut(n.body, BODY_MAX);
    if (typeof n.tag === 'string' && n.tag !== '') shown.tag = n.tag;
    const badge = typeof msg.app_badge === 'number' ? msg.app_badge : n.app_badge;
    if (typeof badge === 'number' && Number.isFinite(badge) && badge >= 0) shown.badge = Math.floor(badge);
    return shown;
  } catch {
    return fallback;
  }
}

/** base64url (padding optional) → bytes; null when it is not base64url. */
export function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(text)) return null;
  try {
    const raw = atob(text.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** The VAPID public key as the 65 bytes PushManager.subscribe wants; null when it is not an uncompressed point. */
export function applicationKey(key: string): Uint8Array<ArrayBuffer> | null {
  const bytes = fromBase64Url(key);
  return bytes && bytes.length === 65 && bytes[0] === 4 ? bytes : null;
}

export function sameBytes(a: ArrayBuffer | ArrayBufferView | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = ArrayBuffer.isView(a) ? new Uint8Array(a.buffer, a.byteOffset, a.byteLength) : new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

/** 32-bit FNV-1a as 8 hex characters: a mark for "the server knows this endpoint", not a secret. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** '/?n=abc' for a same-origin URL; null for anything else. Used when a tapped notification hands the page a URL. */
export function inAppPath(url: unknown, origin: string = originNow()): string | null {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url, origin);
    return u.origin === new URL(origin).origin ? u.pathname + u.search : null;
  } catch {
    return null;
  }
}
