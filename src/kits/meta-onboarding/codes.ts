// Code shapes. The tide code of the spec (tideCode.ts) has six symbols; the Worker of today still hands out
// eight-symbol codes from a wider alphabet. Screens take the shape from the identity port, links accept both,
// so nothing here changes on the day the Worker switches over.
import { TIDE_ALPHABET, TIDE_CODE_LENGTH, codeTokens, extractTideCode } from './tideCode';
import type { CodeShape } from './ports';

export const TIDE_SHAPE: CodeShape = {
  length: TIDE_CODE_LENGTH,
  alphabet: TIDE_ALPHABET,
  hint: 'Tide codes never use O, 0, I, 1 or L, and never any vowels.',
};
/** What worker/src/util.ts issues: 'K7QM-2XWD'. */
export const RAFT_SHAPE: CodeShape = {
  length: 8,
  alphabet: 'ABCDEFGHJKMNPQRSTVWXYZ23456789',
  hint: 'Tide codes never use O, 0, I, 1, L or U.',
};
const SHAPES = [TIDE_SHAPE, RAFT_SHAPE];

/** Upper-cases, drops everything outside the alphabet and cuts to length. */
export function cleanCode(shape: CodeShape, input: string): string {
  let out = '';
  for (const ch of String(input ?? '').toUpperCase()) {
    if (shape.alphabet.includes(ch)) out += ch;
    if (out.length === shape.length) break;
  }
  return out;
}
/** Some letter or digit was typed that no code contains (separators do not count). */
export function hasStray(shape: CodeShape, input: string): boolean {
  return [...String(input ?? '').toUpperCase()].some((ch) => /[\p{L}\p{N}]/u.test(ch) && !shape.alphabet.includes(ch));
}
export function isWhole(shape: CodeShape, code: string): boolean {
  return code.length === shape.length && [...code].every((ch) => shape.alphabet.includes(ch));
}

/** Upper-cased symbols without separators when they form a code of either shape, else undefined. */
export function parseCode(raw: string): string | undefined {
  const bare = String(raw ?? '').toUpperCase().replace(/[\s.\-–—]/g, '');
  return SHAPES.some((s) => isWhole(s, bare)) ? bare : undefined;
}

/** Two equal groups: 'K7M 4QX', 'K7QM-2XWD'. */
export function groupCode(code: string, sep: ' ' | '-' = ' '): string {
  const half = Math.ceil(code.length / 2);
  return code.length > 3 ? `${code.slice(0, half)}${sep}${code.slice(half)}` : code;
}
/** 'K 7 M, 4 Q X' for screen readers. */
export function spellCode(code: string): string {
  return groupCode(code, '-').split('-').map((g) => g.split('').join(' ')).join(', ');
}

/** Finds a code of the given shape in pasted text: a link first (`?c=` or `/join/…`), then a bare token. */
export function findCode(shape: CodeShape, text: string): string | null {
  const src = String(text ?? '');
  for (const m of src.matchAll(/(?:[?&]c=|\/join\/)([A-Za-z0-9-]+)/g)) {
    const bare = m[1].toUpperCase().replace(/-/g, '');
    if (isWhole(shape, bare)) return bare;
  }
  if (shape.length === TIDE_CODE_LENGTH) return extractTideCode(src);
  let fallback: string | null = null;
  for (const { raw, source } of codeTokens(src, shape.length / 2)) {
    if (!isWhole(shape, raw)) continue;
    // Two ordinary words can look like a code in a wide alphabet: prefer a hyphen, a digit or capitals.
    if (source.includes('-') || /\d/.test(raw) || source === source.toUpperCase()) return raw;
    if (src.trim() === source) fallback ??= raw;
  }
  return fallback;
}

/** `${origin}/join?c=${code}` for either shape. */
export function joinUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/join?c=${parseCode(code) ?? code}`;
}
