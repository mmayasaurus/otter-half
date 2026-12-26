// Keeps a phrase out of plain sight in synced data, logs and developer tools (spec 4.3). An honour-system cover, not
// encryption: whoever wants to look will manage. Only the places named in the spec may lift it before the outcome.
import type { GlyphConfig, Secret } from './types';

const PREFIX = 'v1.';

export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) h = Math.imul(h ^ byte, 0x01000193);
  return h >>> 0;
}

/** XOR with a xorshift32 stream: the same call covers and uncovers. */
function wash(bytes: Uint8Array, key: string): Uint8Array {
  let x = fnv1a(key) || 1;
  return bytes.map((b) => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return b ^ ((x >>> 8) & 0xff);
  });
}

export function veil(text: string, key: string): string {
  let raw = '';
  for (const b of wash(new TextEncoder().encode(text), key)) raw += String.fromCharCode(b);
  return PREFIX + btoa(raw).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function unveil(covered: string, key: string): string | null {
  if (typeof covered !== 'string' || !covered.startsWith(PREFIX)) return null;
  try {
    const raw = atob(covered.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(wash(Uint8Array.from(raw, (c) => c.charCodeAt(0)), key));
  } catch {
    return null;
  }
}

export const coverSecret = (s: Secret, rid: string): string => veil(JSON.stringify(s), rid);

/** The secret of a glyph, or null when it cannot be read; the views then treat the glyph as missing. */
export function secretOf(c: Pick<GlyphConfig, 'veil' | 'rid'>): Secret | null {
  const text = unveil(c.veil, c.rid);
  if (text === null) return null;
  try {
    const s = JSON.parse(text) as Partial<Secret> | null;
    return s && typeof s.a === 'string' && s.a !== '' && Array.isArray(s.spares) ? (s as Secret) : null;
  } catch {
    return null;
  }
}
