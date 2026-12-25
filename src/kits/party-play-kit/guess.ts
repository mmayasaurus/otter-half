// Forgiving typed guesses (spec 4.10): accents, case, articles, plurals, number words and small typos. Pure.

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const NUMBER_OF = new Map(NUMBER_WORDS.map((w, i) => [w, String(i)]));
const ARTICLES = new Set(['the', 'a', 'an']);

export function normalizeGuess(s: string): string {
  let t = String(s ?? '').normalize('NFKD').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '');
  t = t.replace(/&/g, ' and ').replace(/['\u2019]/g, '');
  t = t.replace(/[^\p{L}\p{N}]/gu, ' ');
  let words = t.split(' ').filter(Boolean).map((w) => NUMBER_OF.get(w) ?? w);
  // Leading articles go while another word follows. (Repeated, so that normalising twice changes nothing.)
  while (words.length > 1 && ARTICLES.has(words[0]!)) words = words.slice(1);
  return words.join(' ');
}

/** Optimal-string-alignment distance: insert, delete, substitute, transpose two adjacent characters. */
export function osaDistance(a: string, b: string): number {
  const x = Array.from(a);
  const y = Array.from(b);
  if (x.length === 0) return y.length;
  if (y.length === 0) return x.length;
  let prev2: number[] = [];
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      let d = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && x[i - 1] === y[j - 2] && x[i - 2] === y[j - 1]) d = Math.min(d, prev2[j - 2]! + 1);
      cur.push(d);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[y.length]!;
}

function allowed(length: number): number {
  if (length <= 3) return 0;
  if (length <= 6) return 1;
  if (length <= 11) return 2;
  return 3;
}

export function closeEnough(guess: string, answer: string, alts: string[] = []): boolean {
  const g = normalizeGuess(guess).replace(/ /g, '');
  if (!g) return false;
  for (const raw of [answer, ...alts]) {
    const c = normalizeGuess(raw).replace(/ /g, '');
    if (!c) continue;
    if (g === c) return true;
    if (g + 's' === c || c + 's' === g || g + 'es' === c || c + 'es' === g) return true;
    if (/\p{N}/u.test(c)) continue; // numbers must be exact
    const cLen = Array.from(c).length;
    if (cLen <= 6 && Array.from(g)[0] !== Array.from(c)[0]) continue;
    if (osaDistance(g, c) <= allowed(cLen)) return true;
  }
  return false;
}
