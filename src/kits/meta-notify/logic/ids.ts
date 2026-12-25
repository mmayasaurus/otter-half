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
 * A document-id-safe form of any tag: every character outside [A-Za-z0-9_-] becomes '_'; anything longer than
 * `max` keeps its first `max - 20` characters plus '-' plus the FNV-1a hash of the whole tag.
 */
export function slug(tag: string, max = 80): string {
  const clean = tag.replace(/[^A-Za-z0-9_-]/g, '_');
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 20)}-${fnv1a(tag)}`;
}

/** The collapse key an untagged notice is sent with. Starts with '~' so it can never equal a feature's tag. */
export function untaggedKey(moduleId: string, kind: string, freshId: string): string {
  return `~${moduleId}.${kind}.${freshId}`;
}

export function isUntaggedKey(key: string): boolean {
  return key.startsWith('~');
}

/** Id of the kit's document for a merged Wake moment: one per Raft day and dedupe key. */
export function momentIdFor(bucket: string, dedupeKey: string): string {
  return `d.${bucket}.${slug(dedupeKey, 60)}`;
}

/** The idempotency key the section 11 activity item of a merged moment is posted with. */
export function momentKeyFor(bucket: string, dedupeKey: string): string {
  return `wake:${bucket}:${dedupeKey}`;
}

/** A field-name-safe key for a source id inside `sources` (no dots: merge patches address fields by key). */
export function sourceKey(sourceId: string): string {
  return slug(sourceId, 60);
}
