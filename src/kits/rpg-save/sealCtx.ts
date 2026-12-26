import { hash32 } from '@/kits/rpg-engine';

export type SealKind = 'plan' | 'vote' | 'route' | 'kettle' | 'knack' | 'pick' | 'name' | 'potluck';

const PLAIN = /^[A-Za-z0-9_-]+$/;
const MAX = 40;

/** A stable id for "the thing being sealed", at most 40 characters. Long or unusual parts are hashed. */
export function sealCtx(kind: SealKind, ...parts: (string | number)[]): string {
  const words = parts.map(String);
  const id = [kind, ...words].join('.');
  if (id.length <= MAX && words.every((w) => PLAIN.test(w))) return id;
  // the parts are length-prefixed, so ('a', 'b.c') and ('a.b', 'c') never look alike
  const text = words.map((w) => `${w.length}:${w}`).join('|');
  const half = (salt: string): string => hash32(`${salt}|${text}`).toString(36).padStart(7, '0');
  return `${kind}.h_${half('a')}${half('b')}${half('c')}`;
}
