// Ids and hashing (spec 4.0). Pure, no platform imports.
import type { UsRef } from './types';

/** Replace every character outside [A-Za-z0-9_-] with '_'. */
export function clean(s: string): string {
  return s.replace(/[^A-Za-z0-9_-]/g, '_');
}

/** 32-bit FNV-1a over UTF-16 code units. */
export function fnv(s: string, basis: number): number {
  let h = basis >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const B1 = 0x811c9dc5;
const B2 = 0x01000193;
const b36 = (n: number): string => n.toString(36).padStart(7, '0');

export function hash14(s: string): string {
  return b36(fnv(s, B1)) + b36(fnv(s, B2));
}

/** Short stable tag of a member id. `other` is the second member's id (if any) for the collision rule. */
export function memberTag(id: string, other?: string | null): string {
  const tag = b36(fnv(id, B1));
  if (other != null && other !== id && b36(fnv(other, B1)) === tag && id > other) return tag.slice(0, -1) + '_';
  return tag;
}

export const REF_KEY_MAX = 56;

/** Stable, id-safe key of a ref (≤ 56 chars). `title` and `emoji` never affect it. */
export function refKey(ref: Pick<UsRef, 'module' | 'kind' | 'id'>): string {
  const m = clean(ref.module);
  const k = clean(ref.kind);
  const i = clean(ref.id);
  const plain = `${m}.${k}.${i}`;
  if (plain.length <= REF_KEY_MAX && m === ref.module && k === ref.kind && i === ref.id) return plain;
  return `${m.slice(0, 20)}.${k.slice(0, 12)}.h${hash14(`${ref.module}|${ref.kind}|${ref.id}`)}`;
}

/** Id of the tiny mark document that makes a keyed moment idempotent across two phones. */
export function markId(kind: string, key: string): string {
  return `m.${clean(kind).slice(0, 24)}.${hash14(`${kind}|${key}`)}`;
}

export const keepsakeId = (source: Pick<UsRef, 'module' | 'kind' | 'id'>): string => `k.${refKey(source)}`;
export const reactionId = (target: Pick<UsRef, 'module' | 'kind' | 'id'>, tag: string): string => `${refKey(target)}.${tag}`;
export const stampId = (about: Pick<UsRef, 'module' | 'kind' | 'id'>, tag: string): string => `s.${refKey(about)}.${tag}`;
export const waveId = (tag: string, day: string, slot: number): string => `w.${tag}.${day}.${slot}`;
export const skyId = (memberId: string): string => clean(memberId);
