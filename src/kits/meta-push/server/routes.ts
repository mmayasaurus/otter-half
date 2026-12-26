// The four routes under /api/push, without a web framework: the Worker's own router calls these and turns the
// answers into responses (docs/requests/meta-push--worker-endpoint.md shows the exact lines).
import { fromB64u } from './b64';
import { PUSH_CONFIG } from './config';
import { rec } from './notice';
import type { SubStore } from './store';
import type { PushSubRow } from './types';
import { isPair, isUsableKey } from './crypto';
import type { VapidKeys } from './crypto';

export interface Answer { status: 200 | 204 | 400 | 401 | 503; body?: Record<string, unknown>; headers?: Record<string, string> }
/** Who is asking, as the Worker's own auth() found out. */
export interface PushCaller { spaceId: string; memberId: string; deviceId: string }

/** The three VAPID settings, or null when any is missing or malformed or the two keys are no pair: then there is simply no push. */
export async function readVapid(env: { VAPID_PUBLIC_KEY?: string; VAPID_PRIVATE_JWK?: string; VAPID_SUBJECT?: string }): Promise<VapidKeys | null> {
  const point = fromB64u(env.VAPID_PUBLIC_KEY ?? '');
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK || !env.VAPID_SUBJECT) return null;
  if (!point || point.length !== 65 || point[0] !== 4) return null;
  try {
    const jwk = rec(JSON.parse(env.VAPID_PRIVATE_JWK));
    if (typeof jwk?.d !== 'string' || typeof jwk.x !== 'string' || typeof jwk.y !== 'string') return null;
    const keys: VapidKeys = { publicKey: env.VAPID_PUBLIC_KEY, privateJwk: { kty: 'EC', crv: 'P-256', d: jwk.d, x: jwk.x, y: jwk.y }, subject: env.VAPID_SUBJECT };
    return (await isPair(keys)) ? keys : null;
  } catch {
    return null;
  }
}

/** GET /api/push/key — no auth. */
export function keyAnswer(keys: VapidKeys | null): Answer {
  if (!keys) return { status: 503, body: { error: { code: 'push-not-configured', message: 'Push is not set up on this server' } }, headers: { 'Cache-Control': 'no-store' } };
  return { status: 200, body: { key: keys.publicKey }, headers: { 'Cache-Control': 'max-age=86400' } };
}

const bad = (message: string): Answer => ({ status: 400, body: { error: { code: 'bad_request', message } } });

/** Only the real push services: the Worker will POST to this URL later. */
export function isPushEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > PUSH_CONFIG.maxEndpointLength) return false;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') return false;
    return PUSH_CONFIG.allowedHosts.some((h) => (h.startsWith('.') ? url.hostname.endsWith(h) : url.hostname === h));
  } catch {
    return false;
  }
}

function zoneOr(value: unknown): string {
  if (typeof value !== 'string' || value === '' || value.length > 64) return 'UTC';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return value;
  } catch {
    return 'UTC';
  }
}

/** The checked parts of a PUT body, or why it is refused. */
export function checkSubscription(input: unknown): Pick<PushSubRow, 'endpoint' | 'p256dh' | 'auth' | 'platform' | 'tz'> | string {
  const b = rec(input);
  const keys = rec(b?.keys);
  if (!b || !keys) return 'A subscription is needed';
  if (!isPushEndpoint(b.endpoint)) return 'That is not a push service this app knows';
  const p256dh = typeof keys.p256dh === 'string' ? fromB64u(keys.p256dh) : null;
  if (!p256dh || p256dh.length !== 65 || p256dh[0] !== 4) return 'The p256dh key is not usable';
  const auth = typeof keys.auth === 'string' ? fromB64u(keys.auth) : null;
  if (!auth || auth.length !== 16) return 'The auth secret is not usable';
  if (b.platform !== 'ios' && b.platform !== 'android' && b.platform !== 'desktop') return 'Unknown platform';
  return { endpoint: b.endpoint, p256dh: keys.p256dh as string, auth: keys.auth as string, platform: b.platform, tz: zoneOr(b.tz) };
}

/** PUT /api/push/sub — after a 200 tell the member's Durable Object (onSubscriptionsChanged). */
export async function putSubscription(caller: PushCaller, input: unknown, d: { subs: SubStore; now: number; newId(): string }): Promise<Answer> {
  const checked = checkSubscription(input);
  if (typeof checked === 'string') return bad(checked);
  if (!(await isUsableKey(checked.p256dh))) return bad('The p256dh key is not usable');
  const kept = await d.subs.put({
    ...checked, id: d.newId(), space_id: caller.spaceId, member_id: caller.memberId, device_id: caller.deviceId,
    created_at: d.now, updated_at: d.now, last_ok_at: null, fail_count: 0, backoff_until: null,
  });
  if (!kept) return { status: 401, body: { error: { code: 'unauthorized', message: 'Sign in to continue' } } }; // signed out while this was on its way
  return { status: 200, body: { ok: true } };
}

/** DELETE /api/push/sub — this phone only; asking twice is fine. */
export async function deleteSubscription(caller: PushCaller, d: { subs: SubStore }): Promise<Answer> {
  await d.subs.dropDevice(caller.deviceId);
  return { status: 204 };
}
