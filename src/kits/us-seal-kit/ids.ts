// Id builders and validators (spec 5.1). Everything here is pure.
import { SealError } from './errors';
import type { MemberId } from './types';

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
const COLLECTION_RE = /^[A-Za-z0-9._-]{1,80}$/;
const SAFE_RE = /^[A-Za-z0-9._-]{1,60}$/;

/** pairId, deckId, option ids and draft keys: 1–40 chars of [A-Za-z0-9_-], starting with a letter or digit. */
export function isSealId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id);
}
export function assertSealId(id: unknown, what = 'id'): asserts id is string {
  if (!isSealId(id)) throw new SealError('bad-id', `us-seal-kit: bad ${what} ${JSON.stringify(id)}`);
}
export function assertCollection(collection: unknown): asserts collection is string {
  if (typeof collection !== 'string' || !COLLECTION_RE.test(collection)) {
    throw new SealError('bad-id', `us-seal-kit: bad collection ${JSON.stringify(collection)}`);
  }
}
/** Envelope ids come from newId(); a suffix of two characters still has to fit. */
export function assertEnvelopeId(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,77}$/.test(id)) {
    throw new SealError('bad-id', `us-seal-kit: bad envelope id ${JSON.stringify(id)}`);
  }
}
/** Member ids are part of document ids; the platform's own ids always fit. */
export function assertMemberId(id: unknown): asserts id is MemberId {
  if (typeof id !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(id)) {
    throw new SealError('bad-id', 'us-seal-kit: member id does not fit in a document id');
  }
}

export const partId = (pairId: string, member: MemberId): string => `${pairId}.p.${member}`;
export const gateId = (pairId: string): string => `${pairId}.g`;
export const slipId = (pairId: string, member: MemberId): string => `${pairId}.s.${member}`;
export const draftId = (key: string, member: MemberId): string => `_draft.${key}.${member}`;
export const strictId = (envelopeId: string): string => `${envelopeId}.p`;
export const stampId = (envelopeId: string): string => `${envelopeId}.o`;
export const yesId = (deckId: string, member: MemberId): string => `${deckId}.y.${member}`;
export const privateVotesId = (deckId: string, member: MemberId): string => `${deckId}.n.${member}`;
export const latchId = (deckId: string): string => `${deckId}.m`;

export type PairDocRole = { pairId: string; role: 'part' | 'slip'; member: MemberId } | { pairId: string; role: 'gate' };
/** Reverse of the pair id builders. pairIds never contain dots, so the first dot ends the pairId. */
export function parsePairDocId(id: string): PairDocRole | null {
  const dot = id.indexOf('.');
  if (dot <= 0) return null;
  const pairId = id.slice(0, dot);
  if (!isSealId(pairId)) return null;
  const rest = id.slice(dot + 1);
  if (rest === 'g') return { pairId, role: 'gate' };
  if (rest.startsWith('p.') && rest.length > 2) return { pairId, role: 'part', member: rest.slice(2) };
  if (rest.startsWith('s.') && rest.length > 2) return { pairId, role: 'slip', member: rest.slice(2) };
  return null;
}

/** 53-bit string hash (cyrb53), stable across devices and sessions. */
export function cyrb53(text: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** `s` itself when it is already a short safe id, otherwise 'h_' + its cyrb53 hash in base 36. */
export function safeKey(s: string): string {
  return SAFE_RE.test(s) ? s : 'h_' + cyrb53(s).toString(36);
}
/** Always-hashed short key, for per-member maps (the tray's "replied" setting). */
export function shortHash(s: string): string {
  return cyrb53(s).toString(36);
}

/** UTF-8 size of a value's JSON, the measure behind the 48 KB body limit. */
export function jsonBytes(value: unknown): number {
  const text = JSON.stringify(value) ?? '';
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i++; }
    else bytes += 3;
  }
  return bytes;
}
export const MAX_BODY_BYTES = 48 * 1024;
export const MAX_META_BYTES = 1024;
export function assertBodySize(body: unknown): void {
  if (jsonBytes(body) > MAX_BODY_BYTES) throw new SealError('too-big');
}

/** One word, at most 24 characters; undefined when empty. */
export function cleanTeaser(teaser: string | null | undefined): string | undefined {
  const word = (teaser ?? '').trim().split(/\s+/)[0] ?? '';
  const cut = Array.from(word).slice(0, 24).join('');
  return cut.length > 0 ? cut : undefined;
}
