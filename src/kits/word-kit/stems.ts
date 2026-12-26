import type { Word } from './types';

const VOWEL = /[aeiou]/;

/** 'stopp' → ['stop']: without the last letter when a string ends in two identical consonants. */
function undoubled(stem: string): string[] {
  const n = stem.length;
  return n >= 2 && stem[n - 1] === stem[n - 2] && !VOWEL.test(stem[n - 1]) ? [stem.slice(0, -1)] : [];
}

function keep(word: Word, candidates: string[]): Word[] {
  return [...new Set(candidates)].filter((c) => c.length >= 3 && c !== word);
}

/** Candidate base forms for plural and tense endings: 'parties' → partie, parti, party. A heuristic. */
export function stems(word: Word): Word[] {
  const n = word.length;
  const out: string[] = [];
  if (n >= 4 && word.endsWith('s') && !word.endsWith('ss')) {
    out.push(word.slice(0, -1));
    if (word.endsWith('es')) out.push(word.slice(0, -2));
    if (word.endsWith('ies')) out.push(`${word.slice(0, -3)}y`);
  }
  if (n >= 5 && word.endsWith('ed')) {
    const bare = word.slice(0, -2);
    out.push(word.slice(0, -1), bare, ...undoubled(bare));
    if (word.endsWith('ied')) out.push(`${word.slice(0, -3)}y`);
  }
  if (n >= 5 && word.endsWith('ying')) out.push(`${word.slice(0, -4)}ie`);
  if (n >= 6 && word.endsWith('ing')) {
    const bare = word.slice(0, -3);
    out.push(bare, `${bare}e`, ...undoubled(bare));
  }
  return keep(word, out);
}

/** Candidate base forms for -er, -est and -ly. Only used to keep easy derivations out of the deep finds. */
export function derivedStems(word: Word): Word[] {
  const n = word.length;
  const out: string[] = [];
  if (n >= 5 && word.endsWith('er')) {
    const bare = word.slice(0, -2);
    out.push(word.slice(0, -1), bare, ...undoubled(bare));
    if (word.endsWith('ier')) out.push(`${word.slice(0, -3)}y`);
  }
  if (n >= 6 && word.endsWith('est')) {
    const bare = word.slice(0, -3);
    out.push(word.slice(0, -2), bare, ...undoubled(bare));
    if (word.endsWith('iest')) out.push(`${word.slice(0, -4)}y`);
  }
  if (n >= 5 && word.endsWith('ly')) {
    out.push(word.slice(0, -2));
    if (word.endsWith('ily')) out.push(`${word.slice(0, -3)}y`);
  }
  return keep(word, out);
}

/** What may follow a word to make another form of it: plural, tense, comparison, adverb, and the endings for a person. */
const FORM_ENDING = /^(?:e?s|e?d|ings?|e?rs?|e?st|l?y|ish|isms?|dom|sters?|m[ae]n)$/;

/**
 * Every word that `word` could be another form of, longest first: 'spices' → spice, spic. Broader than stems(), and the
 * order matters: the longest known one is the likely base. Only for keeping things out, never to say what a word means.
 */
export function formStems(word: Word): Word[] {
  const out: string[] = [];
  for (let cut = 3; cut < word.length; cut++) {
    const ending = word.slice(cut);
    if (!FORM_ENDING.test(ending)) continue;
    const stem = word.slice(0, cut);
    out.push(stem);
    if (/^[eiy]/.test(ending)) out.push(`${stem}e`);
    if (stem.endsWith('i')) out.push(`${stem.slice(0, -1)}y`);
    // One letter shorter must still be a word of three: 'add' is no form of 'ad'.
    if (cut > 3 && stem.at(-1) === stem.at(-2)) out.push(stem.slice(0, -1));
  }
  return keep(word, out).sort((a, b) => b.length - a.length);
}

/**
 * Plural and tense look-alikes such as tide / tides / tided. Needs no dictionary and has false positives
 * (car / caring): use it for friendly notices, never to reject a play.
 */
export function sharesStem(a: Word, b: Word): boolean {
  if (a === b) return false;
  const left = new Set([a, ...stems(a)]);
  return [b, ...stems(b)].some((stem) => left.has(stem));
}
