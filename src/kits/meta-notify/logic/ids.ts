// Deterministic ids and keys (spec 4.1 step 5 and 4.11). Pure.

/** 32-bit FNV-1a of a string as 8 hex characters. */
export function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * A readable, document-id-safe token for any key: at most `max` safe characters of it, then '.' and a hash of the
 * whole key. The hash is always there, because "a:b" and "a_b" read the same once cleaned.
 */
export function safeKey(key: string, max = 40): string {
  return `${key.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, max)}.${fnv1a(key)}`;
}

/** Id of the kit's document beside one inbox item: one per recipient and collapse key. */
export function extraIdFor(to: string, key: string): string {
  return `${to.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 24)}.${safeKey(key)}`;
}

/** The collapse key an untagged notice is sent with. Starts with '~' so it can never equal a feature's tag. */
export function untaggedKey(moduleId: string, kind: string, freshId: string): string {
  return `~${moduleId}.${kind}.${freshId}`;
}

/** Id of the kit's document for a Wake moment, from its idempotency key. */
export function momentIdFor(key: string): string {
  return `d.${safeKey(key, 60)}`;
}

/** The idempotency key of a merged moment: one per Raft day and dedupe key. */
export function mergedMomentKey(bucket: string, dedupeKey: string): string {
  return `wake:${bucket}:${dedupeKey}`;
}

/** The idempotency key of a moment that never merges. */
export function plainMomentKey(freshId: string): string {
  return `wake:${freshId}`;
}

/** Id of the document that holds reactions on a moment posted straight through section 11. */
export function adoptedMomentId(itemId: string): string {
  return `x.${itemId.slice(0, 78)}`;
}

/** A field name for a source id inside `sources`. */
export function sourceKey(sourceId: string): string {
  return safeKey(sourceId, 40);
}
