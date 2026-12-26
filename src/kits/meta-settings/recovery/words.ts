// The Raft key (spec 4.4): six everyday words, 60 bits, hashed on the phone. Pure helpers; the word list is
// passed in so tests can use a tiny one.
export const KEY_WORD_COUNT = 6;
export const KEY_SALT = 'otterhalf.raftkey.v1';
export const KEY_ITERATIONS = 150_000;

/** Lower-case, NFKC, trimmed, split on any run of spaces, dashes, commas or line breaks. */
export function normalizeWords(input: string): string[] {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .split(/[\s,\-\u2010-\u2015]+/u)
    .map((w) => w.trim())
    .filter(Boolean);
}

/** Words in lower case joined by single spaces. */
export function canonicalWords(words: readonly string[]): string {
  return normalizeWords(words.join(' ')).join(' ');
}

function hex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/** Hex of PBKDF2-HMAC-SHA-256 over the canonical string. Only this hash ever leaves the phone. */
export async function wordsToKeyHash(words: string[], iterations = KEY_ITERATIONS): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('This browser cannot make a Raft key (no WebCrypto).');
  const enc = new TextEncoder();
  const material = await subtle.importKey('raw', enc.encode(canonicalWords(words)), 'PBKDF2', false, ['deriveBits']);
  const bits = await subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(KEY_SALT), iterations },
    material,
    256,
  );
  return hex(new Uint8Array(bits));
}

/** SHA-256 hex of a string (boarding-pass codes are sent hashed too). */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return hex(new Uint8Array(digest));
}

export type RandomFill = (into: Uint16Array<ArrayBuffer>) => void;

const cryptoFill: RandomFill = (into) => {
  globalThis.crypto.getRandomValues(into);
};

/**
 * `count` independent uniform indices in [0, size) from 16-bit random values by rejection sampling: values at or
 * above the largest multiple of `size` are thrown away, so there is no modulo bias for any size.
 */
export function sampleIndices(count: number, size: number, fill: RandomFill = cryptoFill): number[] {
  if (!Number.isInteger(size) || size < 1 || size > 65536) throw new RangeError('size must be 1..65536');
  const limit = Math.floor(65536 / size) * size;
  const out: number[] = [];
  const buf = new Uint16Array(Math.max(8, count * 2));
  while (out.length < count) {
    fill(buf);
    for (let i = 0; i < buf.length && out.length < count; i++) {
      if (buf[i] < limit) out.push(buf[i] % size);
    }
  }
  return out;
}

export function generateWords(list: readonly string[], fill?: RandomFill): string[] {
  return sampleIndices(KEY_WORD_COUNT, list.length, fill).map((i) => list[i]);
}

/** Up to `max` list words starting with what has been typed; nothing before two letters. */
export function suggestWords(typed: string, list: readonly string[], max = 4): string[] {
  const t = typed.normalize('NFKC').toLowerCase().replace(/[^a-z]/g, '');
  if (t.length < 2) return [];
  const out: string[] = [];
  for (const w of list) {
    if (w.startsWith(t)) {
      out.push(w);
      if (out.length >= max) break;
    }
  }
  return out;
}

/** What Enter makes of a box: a whole word stays as typed ('map' is not 'maple'), a beginning becomes its first offer. */
export function wordOnEnter(typed: string, list: readonly string[]): string {
  const t = typed.normalize('NFKC').toLowerCase().trim();
  return list.includes(t) ? t : (suggestWords(t, list)[0] ?? typed);
}

/** The single list word a typed fragment stands for: an exact match, or the only word with that 4-letter start. */
export function resolveWord(typed: string, list: readonly string[]): string | null {
  const t = typed.normalize('NFKC').toLowerCase().replace(/[^a-z]/g, '');
  if (!t) return null;
  if (list.includes(t)) return t;
  if (t.length < 4) return null;
  const hits = list.filter((w) => w.startsWith(t));
  return hits.length === 1 ? hits[0] : null;
}

/** `${origin}/aboard#k=w1-w2-w3-w4-w5-w6` — the words sit in the fragment, which browsers never send to a server. */
export function keyQrPayload(origin: string, words: readonly string[]): string {
  return `${origin.replace(/\/+$/, '')}/aboard#k=${normalizeWords(words.join(' ')).join('-')}`;
}

/** Six words from a `#k=` fragment, or null. */
export function wordsFromFragment(hash: string): string[] | null {
  const m = /(?:^#|[#&])k=([^&]+)/.exec(hash);
  if (!m) return null;
  let raw = m[1];
  try {
    raw = decodeURIComponent(raw);
  } catch {
    /* keep the raw text */
  }
  const words = normalizeWords(raw);
  return words.length === KEY_WORD_COUNT ? words : null;
}

export interface CheckQuestion { position: number; choices: string[] }

/** Positions (0-based) to ask about after making a key, and three wrong choices for each. */
export function checkQuestions(
  words: readonly string[],
  list: readonly string[],
  pickIndex: (size: number) => number = (size) => sampleIndices(1, size)[0],
): CheckQuestion[] {
  const first = pickIndex(words.length);
  let second = pickIndex(words.length - 1);
  if (second >= first) second += 1;
  return [first, second].map((position) => {
    const choices = new Set<string>([words[position]]);
    let guard = 0;
    while (choices.size < 4 && guard++ < 200) {
      const candidate = list[pickIndex(list.length)];
      if (!words.includes(candidate)) choices.add(candidate);
    }
    const arr = [...choices];
    // place the right answer at a picked slot so it is not always first
    const slot = pickIndex(arr.length);
    [arr[0], arr[slot]] = [arr[slot], arr[0]];
    return { position, choices: arr };
  });
}
