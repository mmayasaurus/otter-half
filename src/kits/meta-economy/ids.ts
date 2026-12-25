// Deterministic ids (spec 4.5). Pure.
import type { PairKey } from './types';

/** Stable 53-bit string hash (cyrb53), base 36. The same on every device. */
export function h53(text: string): string {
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

/** A document-id-safe version of a member id or other token. */
export function idPart(text: string): string {
  const clean = text.replace(/[^A-Za-z0-9_-]+/g, '-');
  return clean.length <= 40 ? clean || '-' : `${clean.slice(0, 28)}-${h53(text)}`;
}

/**
 * grantId = `${day}~${scope}~${h53(scope|key|day|sourceId)}`
 *   day   — the paid member's local DayKey for repeatable keys, the literal 'ever' for one-off keys
 *   scope — the paid member's id for `member` grants, 'raft' for `each` and `raft` grants
 */
export function grantId(day: string, scope: string, key: string, sourceId: string): string {
  return `${day}~${idPart(scope)}~${h53(`${scope}|${key}|${day}|${sourceId}`)}`;
}

/** pairDocId = `${key}~${h53(key|pairId)}` */
export function pairDocId(key: PairKey, pairId: string): string {
  return `${key}~${h53(`${key}|${pairId}`)}`;
}

/** tally/{scope}:{dayKey} — ':' is not allowed in document ids, so the separator is '~'. */
export function tallyId(scope: string, day: string): string {
  return `${idPart(scope)}~${day}`;
}

/** The day label inside a grant id or tally id ('ever' for one-offs). */
export function dayOfGrantId(id: string): string {
  return id.split('~')[0] ?? '';
}
export function dayOfTallyId(id: string): string {
  const parts = id.split('~');
  return parts[parts.length - 1] ?? '';
}
