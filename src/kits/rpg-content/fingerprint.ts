import { hash32 } from '@/kits/rpg-engine';
import type { ChapterPack, CorePack } from '@/kits/rpg-engine';

/** Keys that hold words only. `nameFragment` is not one of them: composed Splice names are kept in saved codex entries. */
const TEXT_KEYS = new Set(['name', 'title', 'desc', 'text', 'blurb', 'line', 'lines', 'card', 'look', 'settleLine', 'docket', 'sendOffLines']);
/** Whole maps of words in `extras`; they are the plural homes of `card`, `look` and `settleLine`. */
const TEXT_MAPS = new Set(['cards', 'looks', 'settleLines', 'codexLines', 'basicNames', 'markShapes']);

function canonical(x: unknown, skip: (key: string) => boolean): string {
  if (Array.isArray(x)) return `[${x.map((v) => canonical(v, skip)).join(',')}]`;
  if (typeof x === 'object' && x !== null) {
    const o = x as Record<string, unknown>;
    const parts = Object.keys(o).sort().filter((k) => o[k] !== undefined && !skip(k)).map((k) => `${JSON.stringify(k)}:${canonical(o[k], skip)}`);
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(x) ?? 'null';
}

/**
 * Eight hex characters that change when the pack changes. `'mechanics'` (the default) ignores text and the version stamp,
 * so a typo fix keeps it; `'all'` covers every character.
 */
export function fingerprint(pack: CorePack | ChapterPack, what: 'mechanics' | 'all' = 'mechanics'): string {
  const skip = what === 'all' ? () => false : (k: string) => TEXT_KEYS.has(k) || TEXT_MAPS.has(k) || k === 'contentV';
  return hash32(canonical(pack, skip)).toString(16).padStart(8, '0');
}
