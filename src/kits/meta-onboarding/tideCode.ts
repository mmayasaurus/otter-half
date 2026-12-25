// Tide codes: pure and dependency-free (no DOM, no imports) so the Worker can import this very file.
// A tide code is six symbols from a 22-symbol alphabet that has no look-alikes and no vowels.

/** 17 consonants and 5 digits. Left out: 0 O, 1 I L, 2 Z, 5 S, 8 B, U and every vowel. */
export const TIDE_ALPHABET = 'CDFGHJKMNPQRTVWXY34679';
export const TIDE_CODE_LENGTH = 6;

const SIZE = TIDE_ALPHABET.length; // 22
/** Bytes at or above this value are discarded so that `byte % 22` stays uniform (242 = 11 × 22). */
export const TIDE_REJECT_FROM = Math.floor(256 / SIZE) * SIZE;

/**
 * Draws a code by rejection sampling. `randomBytes(n)` must return n random bytes
 * (for example `(n) => crypto.getRandomValues(new Uint8Array(n))`). Repeats are allowed.
 */
export function generateTideCode(randomBytes: (n: number) => Uint8Array): string {
  let out = '';
  let guard = 0;
  while (out.length < TIDE_CODE_LENGTH) {
    const bytes = randomBytes(TIDE_CODE_LENGTH * 2);
    if (bytes.length === 0 || ++guard > 10_000) throw new Error('generateTideCode: the random source ran dry');
    for (let i = 0; i < bytes.length && out.length < TIDE_CODE_LENGTH; i++) {
      const b = bytes[i];
      if (b >= TIDE_REJECT_FROM) continue;
      out += TIDE_ALPHABET[b % SIZE];
    }
  }
  return out;
}

/** Upper-cases and drops every character outside the alphabet (spaces, hyphens, dots, line breaks, look-alikes). */
export function normalizeTideCode(input: string): string {
  let out = '';
  for (const ch of String(input ?? '').toUpperCase()) {
    if (TIDE_ALPHABET.includes(ch)) out += ch;
  }
  return out;
}

/** Exactly six alphabet symbols, already upper-case, nothing else. */
export function isTideCode(s: string): boolean {
  if (typeof s !== 'string' || s.length !== TIDE_CODE_LENGTH) return false;
  for (const ch of s) if (!TIDE_ALPHABET.includes(ch)) return false;
  return true;
}

/** 'K7M4QX' → 'K7M 4QX' (or 'K7M-4QX' with sep '-'). Shorter input is grouped the same way. */
export function formatTideCode(code: string, sep: ' ' | '-' = ' '): string {
  const c = normalizeTideCode(code);
  const half = TIDE_CODE_LENGTH / 2;
  return c.length > half ? `${c.slice(0, half)}${sep}${c.slice(half)}` : c;
}

/** 'K 7 M, 4 Q X' — for screen readers. */
export function spellTideCode(code: string): string {
  const c = normalizeTideCode(code);
  const half = TIDE_CODE_LENGTH / 2;
  const left = c.slice(0, half).split('').join(' ');
  const right = c.slice(half).split('').join(' ');
  return right ? `${left}, ${right}` : left;
}

/**
 * Finds a tide code inside pasted text: first a `?c=` / `&c=` link parameter, then a standalone token shaped
 * `XXX XXX`, `XXX-XXX` or `XXXXXX`. Returns the first candidate that is a valid code after normalising.
 */
export function extractTideCode(text: string): string | null {
  const src = String(text ?? '');
  for (const m of src.matchAll(/[?&]c=([A-Za-z0-9]{6})(?![A-Za-z0-9])/g)) {
    const raw = m[1].toUpperCase();
    if (isTideCode(raw)) return raw;
  }
  for (const { raw } of codeTokens(src, TIDE_CODE_LENGTH / 2)) if (isTideCode(raw)) return raw;
  return null;
}

/**
 * Standalone tokens shaped `XXXXXX`, `XXX XXX` or `XXX-XXX` (for half = 3), upper-cased, in reading order.
 * Candidates may overlap: "for K7M-4QX" yields "for K7M" first and the real code second.
 */
export function codeTokens(text: string, half: number): { raw: string; source: string }[] {
  const runs = [...text.matchAll(/[A-Za-z0-9]+/g)].map((m) => ({ s: m[0], at: m.index }));
  const out: { raw: string; source: string }[] = [];
  runs.forEach((run, i) => {
    if (run.s.length === half * 2) out.push({ raw: run.s.toUpperCase(), source: run.s });
    const next = runs[i + 1];
    if (run.s.length !== half || next?.s.length !== half) return;
    const gap = text.slice(run.at + half, next.at);
    if (gap === ' ' || gap === '-') out.push({ raw: (run.s + next.s).toUpperCase(), source: run.s + gap + next.s });
  });
  return out;
}

/** `${origin}/join?c=${code}` — the link and the QR carry only the code. */
export function inviteUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, '')}/join?c=${normalizeTideCode(code)}`;
}

/** True for a digit symbol (digits are tinted in the accent colour so 6 and G never read alike). */
export function isTideDigit(symbol: string): boolean {
  return symbol >= '0' && symbol <= '9';
}
