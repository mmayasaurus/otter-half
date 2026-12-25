// Boarding pass codes (spec 4.5): 8 characters from a 30-character alphabet with no look-alikes.
export const PASS_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const PASS_LENGTH = 8;

/** Upper-case and strip everything that is not a letter or digit. `ok` is false when a character can never occur. */
export function normalizePassCode(input: string): { code: string; ok: boolean } {
  const code = input.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, PASS_LENGTH * 2);
  let ok = true;
  for (const ch of code) if (!PASS_ALPHABET.includes(ch)) ok = false;
  return { code, ok };
}

export function isCompletePassCode(input: string): boolean {
  const { code, ok } = normalizePassCode(input);
  return ok && code.length === PASS_LENGTH;
}

/** 'K7QM2XWD' → 'K7QM · 2XWD' (display) or 'K7QM 2XWD' (plain, for typing and share text). */
export function formatPassCode(code: string, style: 'display' | 'plain' = 'display'): string {
  const clean = normalizePassCode(code).code;
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}${style === 'display' ? ' · ' : ' '}${clean.slice(4, 8)}`;
}
