// Name normalisation and deterministic ids, so "Milk", "milk " and "MILKS" added on two phones land on one
// document. Pure. The normal form is for matching only and is never shown.

const SPECIAL: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', đ: 'd', ł: 'l', ð: 'd', þ: 'th' };

const IRREGULAR: Record<string, string> = {
  loaves: 'loaf', leaves: 'leaf', knives: 'knife', halves: 'half', shelves: 'shelf', scarves: 'scarf',
  children: 'child', teeth: 'tooth', feet: 'foot', mice: 'mouse', geese: 'goose', men: 'man', women: 'woman',
  people: 'person', buses: 'bus', lenses: 'lens', canoes: 'canoe',
};

const UNCHANGED = new Set(['lens', 'bus', 'gas', 'plus', 'news', 'atlas', 'canvas', 'christmas']);
const LEADING = new Set(['a', 'an', 'the', 'some']);

function singular(word: string): string {
  const irregular = IRREGULAR[word];
  if (irregular) return irregular;
  if (word.length < 4) return word;
  if (UNCHANGED.has(word) || /(ss|us|is)$/.test(word)) return word;
  if (word.length >= 5 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length >= 5 && word.endsWith('ie')) return word.slice(0, -2) + 'y';
  if (word.length >= 6 && word.endsWith('oes')) return word.slice(0, -2);
  if (/(ch|sh|ss|x)es$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Joiners, zero-width spaces, soft hyphens and variation selectors: nobody typed them on purpose. */
const INVISIBLE = /[\u00AD\u200B-\u200D\u2060\uFE00-\uFE0F\uFEFF\u{E0100}-\u{E01EF}]/gu;
/** Hebrew points and Arabic short vowels, which everyday writing leaves out. */
const OPTIONAL_VOWELS = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7\u064B-\u0652\u0670]/gu;
const ACCENTED_SCRIPT = /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u;

/**
 * Internal: drops accents from Latin, Greek and Cyrillic letters. In other scripts a combining mark can be half the
 * word (か/が, दाल/दिल, ข้าว/ขาว), so there it stays and is put back together with its letter.
 */
export function foldMarks(s: string): string {
  return s.normalize('NFKD').replace(INVISIBLE, '').replace(OPTIONAL_VOWELS, '')
    .replace(/(\p{L}?)(\p{M}+)/gu, (all: string, base: string) => (base !== '' && !ACCENTED_SCRIPT.test(base) ? all : base))
    .normalize('NFC');
}

/** Case, accents, simple plurals and spacing folded away: 'Crème fraîche' → 'creme fraiche', 'Lemons' → 'lemon'. */
export function normalizeName(s: string): string {
  let t = foldMarks(String(s)).toLowerCase();
  t = t.replace(/[ßæœøđłðþ]/g, (ch) => SPECIAL[ch] ?? ch);
  t = t.replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');
  t = t.replace(/ +/g, ' ').trim();
  if (t === '') return '';
  const words = t.split(' ');
  if (words.length > 1 && LEADING.has(words[0])) words.shift();
  words[words.length - 1] = singular(words[words.length - 1]);
  return words.join(' ');
}

function fnv1a(text: string, offsetBasis: number): number {
  let h = offsetBasis >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Internal (exported for tests): ten base-36 characters from two 32-bit FNV-1a hashes of the UTF-16 code units. */
export function hash10(text: string): string {
  const a = fnv1a(text, 0x811c9dc5).toString(36).padStart(7, '0');
  const b = fnv1a(text, 0x9747b28c).toString(36).padStart(7, '0');
  return (a + b).slice(0, 10);
}

const SCOPE_RE = /^[A-Za-z0-9_-]{1,40}$/;
const MAX_ID = 80;

/**
 * A deterministic, id-charset-safe document id for a name inside a scope (usually a list id):
 * nameId('L1', 'Oat Milks') === 'L1.oat-milk'. Two phones adding the same name write the same document.
 */
export function nameId(scope: string, name: string): string {
  if (typeof scope !== 'string' || !SCOPE_RE.test(scope)) throw new RangeError('bad scope');
  if (typeof name !== 'string') throw new RangeError('empty name');
  const n = normalizeName(name);
  if (n === '') {
    // Names with no letters or digits at all (emoji, symbols): keyed by their folded raw text.
    const raw = name.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
    if (raw === '') throw new RangeError('empty name');
    return `${scope}._${hash10(raw)}`;
  }
  const slug = n.replace(/ /g, '-').replace(/[^a-z0-9-]/g, '');
  if (/^[a-z0-9 ]+$/.test(n) && scope.length + 1 + slug.length <= MAX_ID) return `${scope}.${slug}`;
  return `${scope}.${slug.slice(0, MAX_ID - scope.length - 12)}_${hash10(n)}`;
}
