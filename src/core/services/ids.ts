// Turning free-form keys into document ids and field names the data layer accepts.
// Document ids are limited to 80 characters of [A-Za-z0-9._-]; keys passed by features ("table-chess:m42:win")
// are not. safeId keeps a readable prefix and appends a 53-bit hash of the whole key so distinct keys never
// share an id in practice.

/** 53-bit string hash (cyrb53), base 36. Deterministic on every device. */
export function hash53(text: string): string {
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** A document-id-safe token for any key: readable prefix (≤ 32 chars) + '.' + hash. At most 44 characters. */
export function safeId(key: string): string {
  const readable = key
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `${readable || 'k'}.${hash53(key)}`;
}

/** `<owner>.<safeId(key)>`, kept inside the 80-character id limit whatever the owner id looks like. */
export function ownedId(owner: string, key: string): string {
  const tail = safeId(key);
  const head = owner.replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 79 - tail.length);
  return `${head}.${tail}`;
}

/**
 * A name usable as one segment of a dotted field path ("modes.<name>.wins"): no dots, nothing exotic.
 * Feature ids and ordinary mode names pass through unchanged.
 */
export function fieldKey(name: string): string {
  const clean = name.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 48);
  return clean || '_';
}
