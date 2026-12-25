// The honour table (spec 4.3): masking of stored state, and the one place that decides what a viewer may see.
// This is a mask, not encryption: it keeps a glance at a document from spoiling a hand.
import { u32 } from './seed';
import type { Seat, Sealed, TableEvent, TableGame } from './types';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LOOKUP: ReadonlyMap<string, number> = new Map([...ALPHABET].map((c, i) => [c, i]));

function toBase64Url(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += ALPHABET[a >> 2]! + ALPHABET[((a & 3) << 4) | ((b ?? 0) >> 4)]!;
    if (b !== undefined) out += ALPHABET[((b & 15) << 2) | ((c ?? 0) >> 6)]!;
    if (c !== undefined) out += ALPHABET[c & 63]!;
  }
  return out;
}

function fromBase64Url(text: string): Uint8Array {
  if (text.length % 4 === 1) throw new Error('unseal');
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let bits = 0;
  let held = 0;
  let at = 0;
  for (const char of text) {
    const value = LOOKUP.get(char);
    if (value === undefined) throw new Error('unseal');
    held = (held << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[at++] = (held >> bits) & 0xff;
      held &= (1 << bits) - 1;
    }
  }
  return out;
}

function mask(bytes: Uint8Array, key: string): Uint8Array {
  const stream = `${key}/seal`;
  const out = new Uint8Array(bytes.length);
  let word = 0;
  for (let i = 0; i < bytes.length; i++) {
    if ((i & 3) === 0) word = u32(stream, i >>> 2);
    out[i] = bytes[i]! ^ ((word >>> ((i & 3) * 8)) & 0xff);
  }
  return out;
}

export function isSealed(x: unknown): x is Sealed<unknown> {
  return typeof x === 'object' && x !== null && typeof (x as { $sealed?: unknown }).$sealed === 'string';
}

/** Mask a JSON value with a key (the match id). */
export function seal<T>(value: T, key: string): Sealed<T> {
  return { $sealed: `a${toBase64Url(mask(new TextEncoder().encode(JSON.stringify(value)), key))}` };
}

/** Reverse of `seal`. Throws Error('unseal') when the text is damaged or the key is wrong. */
export function unseal<T>(box: Sealed<T>, key: string): T {
  if (!isSealed(box) || !box.$sealed.startsWith('a')) throw new Error('unseal');
  try {
    const bytes = mask(fromBase64Url(box.$sealed.slice(1)), key);
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as T;
  } catch {
    throw new Error('unseal');
  }
}

/** What `viewer` may see of a state: `game.viewFor`, or the state itself in open games. */
export function maskFor<S>(game: Pick<TableGame<S, never, never, never>, 'viewFor'>, state: S, viewer: Seat | 'spectator'): S {
  return game.viewFor ? game.viewFor(state, viewer) : state;
}

/** What `viewer` may see of a run of events. */
export function maskEvents<E extends TableEvent>(
  game: { viewFor?: unknown; eventFor?(e: E, viewer: Seat | 'spectator'): E | null },
  events: readonly E[],
  viewer: Seat | 'spectator',
): E[] {
  if (game.eventFor) {
    const out: E[] = [];
    for (const event of events) {
      const shown = game.eventFor(event, viewer);
      if (shown) out.push(shown);
    }
    return out;
  }
  if (!game.viewFor) return events.slice();
  return events.map((event) => {
    if (event.secret === undefined || viewer === event.seat) return event;
    const { secret: _hidden, ...rest } = event;
    return rest as E;
  });
}

/** JSON text with object keys sorted: equal values give equal text whatever order their keys were written in. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return v;
    const source = v as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) sorted[key] = source[key];
    return sorted;
  });
}

/** The path of the first value JSON cannot hold faithfully (undefined, NaN, Date, Map, class instance …), or null. */
export function jsonProblem(value: unknown, path = '$'): string | null {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? null : `${path} is ${value}`;
  if (typeof value !== 'object') return `${path} is ${typeof value}`;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const bad = jsonProblem(value[i], `${path}[${i}]`);
      if (bad) return bad;
    }
    return null;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return `${path} is not a plain object`;
  for (const [key, child] of Object.entries(value)) {
    const bad = jsonProblem(child, `${path}.${key}`);
    if (bad) return bad;
  }
  return null;
}
