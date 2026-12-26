// Hits, "warm" guesses and clue checks (spec 4.4, 4.9). A hit is play-kit's closeEnough, minus other real words. Pure.
import { closeEnough, normalizeGuess } from '@/kits/party-play-kit';
import { CLUE_WORD_MAX } from '../config';
import { LOOKALIKES } from './lookalikes';

/** Optimal string alignment: insert, delete, substitute, swap two neighbours. */
export function osaDistance(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  const d = Array.from({ length: x.length + 1 }, (_, i) => Array.from({ length: y.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      const same = x[i - 1] === y[j - 1];
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[x.length]![y.length]!;
}

const typos = (length: number): number => (length <= 3 ? 0 : length <= 6 ? 1 : length <= 11 ? 2 : 3);
const size = (s: string): number => Array.from(s).length;

const samePlural = (a: string, b: string): boolean => a === b || a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;

/** A near guess that says something else: it holds an everyday word the answer does not have ("horse" for "house"). */
function saysAnotherWord(guess: string, candidate: string): boolean {
  const g = normalizeGuess(guess).split(' ');
  const c = normalizeGuess(candidate).split(' ');
  const tight = c.join('');
  if (samePlural(g.join(''), tight)) return false;
  return g.some((w) => {
    if (!LOOKALIKES.has(w) && !(w.endsWith('s') && LOOKALIKES.has(w.slice(0, -1)))) return false;
    if (g.length !== c.length && tight.includes(w)) return false; // "snow mann" for "snowman"
    return !c.some((x) => samePlural(x, w));
  });
}

/** Typos, plurals, articles and alternates are forgiven; a different everyday word is not. */
export function isHit(guess: string, answer: string, alts: readonly string[]): boolean {
  return [answer, ...alts].some((candidate) => closeEnough(guess, candidate) && !saysAnotherWord(guess, candidate));
}

/** Near, but not a hit. Call it only after isHit said no. */
export function isWarm(guess: string, answer: string, alts: readonly string[]): boolean {
  const g = normalizeGuess(guess);
  const gTight = g.replaceAll(' ', '');
  if (!gTight) return false;
  const gWords = new Set(g.split(' '));
  return [answer, ...alts].some((candidate) => {
    const c = normalizeGuess(candidate);
    const cTight = c.replaceAll(' ', '');
    if (!cTight) return false;
    const words = c.split(' ');
    if (words.length > 1 && words.some((w) => size(w) >= 3 && gWords.has(w))) return true;
    if (Math.min(size(gTight), size(cTight)) >= 4 && (gTight.includes(cTight) || cTight.includes(gTight))) return true;
    const distance = osaDistance(gTight, cTight);
    return distance <= typos(size(cTight)) + 2 && distance < size(cTight) / 2;
  });
}

export const GIVES_IT_AWAY = 'That one gives it away. Try a sideways word.';
export const ONE_WORD_PER_BOX = 'One word per box.';
const LETTERS_ONLY = 'Letters only.';
const BAD_LENGTH = `Two to ${CLUE_WORD_MAX} letters.`;
const TWICE = 'You used that one already.';

/** A problem per clue word (null = fine). Empty boxes are fine; the caller asks for at least one word. */
export function clueProblems(words: readonly string[], answer: string, alts: readonly string[]): (string | null)[] {
  const secrets = [answer, ...alts].flatMap((a) => normalizeGuess(a).split(' ')).filter(Boolean);
  const whole = [answer, ...alts].map((a) => normalizeGuess(a).replaceAll(' ', '')).filter(Boolean);
  const normal = words.map((w) => normalizeGuess(w).replaceAll(' ', ''));
  return words.map((raw, i) => {
    const word = raw.trim();
    if (!word) return null;
    if (/\s/.test(word)) return ONE_WORD_PER_BOX;
    if (/[^\p{L}\p{M}'\u2019-]/u.test(word)) return LETTERS_ONLY;
    const letters = size(word.replace(/['\u2019-]/g, ''));
    if (letters < 2 || size(word) > CLUE_WORD_MAX) return BAD_LENGTH;
    const w = normal[i]!;
    if (normal.indexOf(w) < i) return TWICE;
    const leaks = [...secrets, ...whole].some((a) =>
      w === a
      || (Math.min(size(w), size(a)) >= 3 && (w.includes(a) || a.includes(w)))
      || (size(a) >= 5 && osaDistance(w, a) <= 1));
    return leaks ? GIVES_IT_AWAY : null;
  });
}
