// Gift wrapping (spec 4.10). The title, note and inks are scrambled with a key made from the picture itself, so they
// cannot be read, or flashed by mistake, before the grid is solved. This protects a surprise; it is not security.

export interface GiftPayload {
  /** Title, 1..24 characters. */
  t: string;
  /** Note, 0..240 characters. */
  n: string;
  /** Packed ink per grain, 3 bits: 0 empty, 1..6 ink. */
  c: string;
  /** Pinned drawing prompt. */
  p?: string;
}

const PREFIX = 'w1.';

function keyOf(mask: ArrayLike<number>): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < mask.length; i++) h = Math.imul(h ^ (mask[i] ? 0x31 : 0x30), 0x01000193) >>> 0;
  return h || 0x9e3779b9;
}

function scramble(bytes: Uint8Array, mask: ArrayLike<number>): Uint8Array {
  let x = keyOf(mask);
  return bytes.map((b) => {
    x = (x ^ (x << 13)) >>> 0;
    x = (x ^ (x >>> 17)) >>> 0;
    x = (x ^ (x << 5)) >>> 0;
    return b ^ (x & 0xff);
  });
}

export function wrapPayload(payload: GiftPayload, mask: ArrayLike<number>): string {
  const bytes = scramble(new TextEncoder().encode(JSON.stringify(payload)), mask);
  let raw = '';
  for (const b of bytes) raw += String.fromCharCode(b);
  return PREFIX + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Null for a wrong picture or a damaged parcel; never throws. */
export function unwrapPayload(wrapped: string, mask: ArrayLike<number>): GiftPayload | null {
  try {
    if (!wrapped.startsWith(PREFIX)) return null;
    const raw = atob(wrapped.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = scramble(Uint8Array.from(raw, (ch) => ch.charCodeAt(0)), mask);
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (!value || typeof value !== 'object') return null;
    const { t, n, c, p } = value as Record<string, unknown>;
    if (typeof t !== 'string' || typeof n !== 'string' || typeof c !== 'string') return null;
    return typeof p === 'string' ? { t, n, c, p } : { t, n, c };
  } catch {
    return null;
  }
}
