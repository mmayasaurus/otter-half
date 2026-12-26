import { HERO_NAME_MAX } from '../ids';

export type TextKind = 'name' | 'item' | 'title' | 'button' | 'line' | 'desc' | 'card' | 'prompt' | 'toast';

export const TEXT_LIMIT: Record<TextKind, number> = {
  name: 22, item: 28, title: 28, button: 18, card: 60, toast: 60, desc: 90, prompt: 140, line: 220,
};

const HARM = `kill kills killed killing killer slay slays slew slain slaying destroy destroys destroyed destroying destruction
defeat defeats defeated defeating die dies died dying dead death deadly attack attacks attacked attacking attacker weapon weapons
damage damages damaged damaging enemy enemies boss bosses fight fights fighting fighter fighters fought`;
/** Research names that lost to the vocabulary in overview 2.2. */
const RETIRED = [
  'the Long Current', 'the Float', 'the Holt', 'holdfast', 'holdfasts', 'Duet', 'Winded', 'Kindled', 'Dazed', 'Exposed', 'satchel', 'satchels',
  'rafting up', 'The Mumbles', 'Wrack', 'an Echo', 'the Echo', 'your Echo', "partner's Echo",
];
const PRESSURE = ['streak', 'streaks', 'missed', 'failed', 'lapsed', 'forgot', 'overdue', 'waiting on you', 'should', 'must'];
const ROLE = ['host', 'hosts', 'hosting', 'guest', 'guests', 'carry', 'carries', 'carried', 'carrying', 'sidekick', 'sidekicks', 'behind', 'catch up', 'catching up'];
const PARTNER = `husband husbands wife wives boyfriend boyfriends girlfriend girlfriends hubby wifey spouse spouses`;
const PRONOUN = 'he she him her his hers himself herself';
/** Prompts only: a shared home, marriage, children, alcohol, religion, income, ability, and questions that fish for a complaint. */
const ASSUME = [
  'our home', 'our house', 'our bed', 'our place', 'your home together', 'live together', 'living together', 'moved in', 'married', 'marriage', 'wedding', 'honeymoon',
  'anniversary', 'proposal', 'engaged', 'kids', 'children', 'baby', 'babies', 'parenting', 'pregnant', 'wine', 'beer', 'cocktail', 'drunk', 'alcohol', 'whiskey',
  'church', 'pray', 'prayer', 'god', 'heaven', 'christmas', 'easter', 'salary', 'income', 'afford', 'expensive', 'rent', 'mortgage', 'savings', 'job title', 'your car',
  'go for a run', 'hike', 'climb', 'worst thing about', 'annoys you', 'annoying', 'complain', 'regret', 'ex', 'jealous', 'disappointed', 'wrong with',
];
/** Names of well-known products, worlds and characters in this territory, plus a few near-misses. Whole words, any case. */
const NAMES = [
  'zelda', 'hyrule', 'pokemon', 'pikachu', 'mario', 'luigi', 'nintendo', 'zork', 'dungeons and dragons', 'beholder', 'mind flayer', 'hobbit', 'gandalf', 'mordor',
  'hogwarts', 'jedi', 'chocobo', 'moogle', 'final fantasy', 'dragon quest', 'stardew', 'animal crossing', 'tom nook', 'minecraft', 'creeper', 'skyrim', 'witcher',
  'darkest dungeon', 'slay the spire', 'undertale', 'deltarune', 'moomin', 'paddington', 'spongebob', 'nemo', 'dory', 'moana', 'maui', 'ariel', 'redwall',
  'wind in the willows', 'toad hall', 'tarka', 'hearthstone', 'azeroth', 'octopath', 'celeste', 'spiritfarer', 'wingspan', 'gloomhaven',
];
const SPELLING = `colour colours coloured favourite favourites favour harbour harbours honour neighbour neighbours neighbourhood centre centres theatre
metre metres litre litres organise organised realise realised recognise recognised apologise apologised practise practised travelling travelled traveller cancelled jewellery
cosy mould moulds plough tyre tyres whilst learnt spelt burnt storey storeys cheque catalogue`;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole words only: "Deadline" holds no "dead". A straight or curly apostrophe after the word still counts as its end. */
const words = (list: string | string[], flags = 'i') =>
  new RegExp(`(?<![\\p{L}\\p{N}])(?:${(typeof list === 'string' ? list.split(/\s+/).filter(Boolean) : list).map(escape).join('|')})(?![\\p{L}\\p{N}])`, `u${flags}`);

const TONE: readonly (readonly [rule: string, re: RegExp])[] = [
  ['tone.harm', words(HARM)], ['tone.pressure', words(PRESSURE)], ['tone.role', words(ROLE)], ['tone.partner-terms', words(PARTNER)],
  ['tone.pronoun', words(PRONOUN)],
  // Retired names are case-sensitive: "winded" and "the float" are ordinary words, the old proper names are not.
  // Whatever starts small may also start a sentence.
  ['tone.retired', words(RETIRED.flatMap((s) => [...new Set([s, s[0]!.toUpperCase() + s.slice(1)])]), '')],
  ['tone.names', words(NAMES)],
];
const RE_ASSUME = words(ASSUME);
const RE_SPELLING = words(SPELLING);
const NAME_KINDS: ReadonlySet<TextKind> = new Set(['name', 'item']);
const PLACEHOLDER = /\{([^{}]*)\}/g;
const HERO_WORDS = new Set(['a', 'b', 'me', 'partner', 'hero']);
const PERSONAL: ReadonlySet<TextKind> = new Set(['button', 'toast', 'card']);
const FREE = new Set(['a', 'b', 'n', 'item', 'place']);

/** Rules whose findings need a written reason instead of a rewrite. */
export const REVIEW_RULES: ReadonlySet<string> = new Set([
  'tone.role', 'tone.pronoun', 'encounter.tier-level', 'flag.unwritten', 'flag.unread', 'art.unused',
]);

export function textLength(s: string): number {
  return s.replace(PLACEHOLDER, (all, name: string) => (HERO_WORDS.has(name) ? 'x'.repeat(HERO_NAME_MAX) : all)).length;
}

/** Rule ids that the string breaks. `allow` names the special placeholders this place permits, such as `hero` or `star`. */
export function lintText(s: string, kind: TextKind = 'line', allow: readonly string[] = []): string[] {
  const out: string[] = [];
  if (textLength(s) > TEXT_LIMIT[kind]) out.push('text.length');
  const names = [...s.matchAll(PLACEHOLDER)].map((m) => m[1]!);
  const known = (n: string) => FREE.has(n) || allow.includes(n) || ((n === 'me' || n === 'partner') && PERSONAL.has(kind));
  if (!names.every(known) || /[{}]/.test(s.replace(PLACEHOLDER, ''))) out.push('text.placeholder');
  // No screen reads markup, so an asterisk would show as one and be read out as one.
  const form = s === '' || s !== s.trim() || /\s{2,}|\*/.test(s) || RE_SPELLING.test(s)
    || (NAME_KINDS.has(kind) && (/['’]/.test(s) || /\p{Extended_Pictographic}/u.test(s)));
  if (form) out.push('text.form');
  // One of the Left-Behinds, the family, is a name and says nothing about anybody's place.
  const plain = s.replace(/Left-Behinds?/g, 'Loose End').replaceAll('’', "'");
  for (const [rule, re] of TONE) if (re.test(plain)) out.push(rule);
  if (kind === 'prompt' && RE_ASSUME.test(s)) out.push('tone.assume');
  return out;
}
