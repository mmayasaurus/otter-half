// Keeps the word out of plain sight in synced data, logs and developer tools (spec 4.3). Not encryption: the
// platform's honour-system pattern. Nothing may show an unveiled word before the round has an outcome, except
// through maskOf (words.ts) and the drawer's own views.
const PREFIX = 'v1.';

function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) h = Math.imul(h ^ byte, 0x01000193);
  return h >>> 0;
}

function mix(bytes: Uint8Array, key: string): Uint8Array {
  let s = fnv1a(key) || 0x9e3779b9;
  return bytes.map((b) => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return b ^ ((s >>> 11) & 0xff);
  });
}

export function veil(text: string, key: string): string {
  const mixed = mix(new TextEncoder().encode(text), key);
  return PREFIX + btoa(String.fromCharCode(...mixed)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Reverses veil; anything that is not veiled text comes back empty. */
export function unveil(veiled: string, key: string): string {
  if (!veiled.startsWith(PREFIX)) return '';
  try {
    const raw = atob(veiled.slice(PREFIX.length).replaceAll('-', '+').replaceAll('_', '/'));
    return new TextDecoder().decode(mix(Uint8Array.from(raw, (c) => c.charCodeAt(0)), key));
  } catch {
    return '';
  }
}

export const veilAlts = (alts: readonly string[], key: string): string => veil(alts.join('|'), key);
export const unveilAlts = (veiled: string, key: string): string[] => unveil(veiled, key).split('|').filter(Boolean);
