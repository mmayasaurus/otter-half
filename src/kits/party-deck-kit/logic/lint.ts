// lintDeck: the content checks every party deck runs in its unit tests (spec 4.14). Pure and deterministic.
import { CARD_MAX_LEN, FOLLOW_UP_MAX_LEN, TRIVIA_MAX_LEN } from '../constants';
import type { Card, LintIssue, LintOpts, Topic } from '../types';
import { textLength } from './custom';

const ID_RE = /^[a-z]{2,6}-\d{4}$/;
const RESERVED_PREFIX = /^(wild|btl)-/;

/** Whole words, case-insensitive. A trailing * matches any ending; spaces inside a phrase match any whitespace. */
function wordRe(words: string[]): RegExp {
  const alts = words.map((w) => {
    const open = w.endsWith('*');
    const body = (open ? w.slice(0, -1) : w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    return body + (open ? '[\\p{L}\\p{N}]*' : '');
  });
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
}

const PARTNER_WORDS = ['husband', 'wife', 'wifey', 'hubby', 'boyfriend', 'girlfriend', 'fiancé', 'fiancée', 'fiance',
  'fiancee', 'bride', 'groom'];
const PRONOUNS = ['he', 'she', 'him', 'her', 'his', 'hers', 'himself', 'herself'];
const GENDERED = wordRe([...PARTNER_WORDS, ...PRONOUNS]);
const GENDERED_TRIVIA = wordRe(PARTNER_WORDS);
const BANNED = wordRe(['compatib*', 'love language', 'love languages', 'normal couple', 'normal couples', 'soulmate',
  'soulmates']);
const TIME_ERROR = wordRe(['currently', 'latest', 'this year', 'newest', 'recently', 'record holder', 'as of', 'so far',
  'to date']);
const TIME_WARN = wordRe(['now', 'today', 'still']);

const TOPIC_WORDS: [Topic, RegExp][] = ([
  ['kids', ['kid', 'kids', 'child', 'children', 'baby', 'babies', 'pregnan*', 'parenthood']],
  ['alcohol', ['beer', 'wine', 'cocktail', 'cocktails', 'drunk', 'tipsy', 'hangover', 'booze']],
  ['exes', ['ex', 'exes', 'former partner']],
  ['money', ['salary', 'debt', 'rent', 'mortgage', 'savings', 'afford']],
  ['family', ['mom', 'mum', 'dad', 'mother', 'father', 'parent', 'parents', 'sibling', 'siblings', 'brother', 'sister',
    'in-law', 'in-laws']],
  ['faith', ['god', 'pray*', 'church', 'religio*', 'heaven']],
  ['body', ['weight', 'diet', 'naked']],
  ['health', ['therapy', 'diagnos*', 'illness', 'anxiety', 'depress*']],
  ['loss', ['died', 'death', 'funeral', 'grief']],
  ['work', ['boss', 'job', 'career', 'coworker', 'coworkers', 'colleague', 'colleagues']],
  ['conflict', ['argument', 'argue', 'fight']],
] as [Topic, string[]][]).map(([t, words]) => [t, wordRe(words)]);

const STOP_WORDS = new Set(['a', 'an', 'the', 'and', 'or', 'but', 'if', 'of', 'to', 'in', 'on', 'at', 'for', 'with',
  'from', 'by', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'do', 'does', 'did', 'have', 'has', 'had', 'would',
  'could', 'can', 'will', 'you', 'your', 'youre', 'yours', 'i', 'me', 'my', 'we', 'us', 'our', 'they', 'them', 'their',
  'it', 'its', 'that', 'this', 'these', 'those', 'what', 'which', 'who', 'when', 'where', 'how', 'why', 'one', 'partner']);

/** Lower case, punctuation removed, whitespace collapsed. */
export function normalise(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/gu, ' ').trim();
}

const NEAR_DUP = 0.75;
const NEAR_DUP_MIN_WORDS = 3;
const STEM_MIN_CARDS = 25;

export function lintDeck<P>(cards: Card<P>[], opts: LintOpts<P> = {}): LintIssue[] {
  return lintCards(cards, opts, false);
}

/** The kit's own packs may use the reserved id prefixes. */
export function lintCards<P>(cards: Card<P>[], opts: LintOpts<P>, reservedIds: boolean): LintIssue[] {
  const issues: LintIssue[] = [];
  const add = (cardId: string, rule: string, detail: string, level: LintIssue['level'] = 'error') => {
    issues.push({ cardId, rule, detail, level });
  };
  const textOf = opts.textOf ?? ((c: Card<P>) => (c as { text?: unknown }).text as string);
  const maxLen = opts.maxLen ?? (opts.trivia ? TRIVIA_MAX_LEN : CARD_MAX_LEN);
  const required = new Set<string>(opts.require ?? []);
  const ids = new Set<string>();
  const texts: { id: string; norm: string }[] = [];

  for (const c of cards) {
    if (ids.has(c.id)) add(c.id, 'dup-id', `the id "${c.id}" is used more than once`);
    ids.add(c.id);
    if (!ID_RE.test(c.id)) add(c.id, 'bad-id', 'ids are 2 to 6 letters, a dash and 4 digits');
    else if (!reservedIds && RESERVED_PREFIX.test(c.id)) add(c.id, 'bad-id', 'the prefixes wild and btl belong to the kit');

    const badTags: string[] = [];
    if (![1, 2, 3, 4].includes(c.depth)) badTags.push('depth must be 1 to 4');
    if (![0, 1, 2, 3].includes(c.heat)) badTags.push('heat must be 0 to 3');
    if (badTags.length) add(c.id, 'missing-tag', badTags.join('; '));
    if (!c.category) add(c.id, 'missing-tag', 'no category', required.has('category') ? 'error' : 'warn');
    if (!c.mood?.length) add(c.id, 'missing-tag', 'no mood', required.has('mood') ? 'error' : 'warn');
    else if (c.mood.length > 2) add(c.id, 'missing-tag', 'more than two moods', required.has('mood') ? 'error' : 'warn');
    if (c.minutes === undefined) add(c.id, 'missing-tag', 'no minutes', required.has('minutes') ? 'error' : 'warn');
    if (opts.categories && c.category && !opts.categories.includes(c.category)) {
      add(c.id, 'unknown-category', `"${c.category}" is not in the deck's list`);
    }
    if (opts.maxHeat !== undefined && c.heat > opts.maxHeat) {
      add(c.id, 'heat-pack', `heat ${c.heat} in a pack that stops at ${opts.maxHeat}`);
    }
    if (c.heat >= 2 && !c.topics?.includes('intimacy')) add(c.id, 'intimacy-tag', 'heat 2 and up needs the topic intimacy');
    if (c.followUps) {
      const long = c.followUps.find((f) => textLength(f) > FOLLOW_UP_MAX_LEN);
      if (c.followUps.length > 2) add(c.id, 'follow-ups', 'at most two follow-ups');
      else if (long) add(c.id, 'follow-ups', `longer than ${FOLLOW_UP_MAX_LEN} characters: "${long}"`);
    }

    const text = textOf(c);
    if (typeof text !== 'string' || text.trim() === '') { add(c.id, 'empty-text', 'no text'); continue; }
    if (text !== text.trim() || /\s{2,}|[\n\r\t]/u.test(text)) add(c.id, 'whitespace', 'stray spaces or a line break');
    const len = textLength(text);
    if (len > maxLen) add(c.id, 'too-long', `${len} characters, the limit is ${maxLen}`);
    const gendered = text.match(opts.trivia ? GENDERED_TRIVIA : GENDERED);
    if (gendered) add(c.id, 'gendered', `"${gendered[0]}"`);
    const banned = text.match(BANNED);
    if (banned) add(c.id, 'banned-phrase', `"${banned[0]}"`);
    for (const [topic, re] of TOPIC_WORDS) {
      const hit = text.match(re);
      if (hit && !c.topics?.includes(topic)) add(c.id, 'untagged-topic', `"${hit[0]}" suggests the topic ${topic}`, 'warn');
    }
    if (c.topics?.length && /^why(?![\p{L}\p{N}])/iu.test(text)) {
      add(c.id, 'why-sensitive', 'a sensitive card that opens with "Why" can sound like an accusation', 'warn');
    }
    if (opts.trivia) {
      const hard = text.match(TIME_ERROR);
      const soft = hard ? null : text.match(TIME_WARN);
      if (hard) add(c.id, 'time-sensitive', `"${hard[0]}"`);
      else if (soft) add(c.id, 'time-sensitive', `"${soft[0]}"`, 'warn');
    }
    texts.push({ id: c.id, norm: normalise(text) });
  }

  if (cards.length >= STEM_MIN_CARDS) stemQuota(texts, cards.length, add);
  nearDuplicates(texts, add);
  return issues;
}

type Add = (cardId: string, rule: string, detail: string) => void;

function stemQuota(texts: { id: string; norm: string }[], total: number, add: Add): void {
  const limit = Math.max(3, Math.ceil(0.04 * total));
  const stems = new Map<string, { first: string; count: number }>();
  for (const t of texts) {
    const words = t.norm.split(' ');
    if (words.length < 3) continue;
    const stem = words.slice(0, 3).join(' ');
    const s = stems.get(stem);
    if (s) s.count++;
    else stems.set(stem, { first: t.id, count: 1 });
  }
  for (const [stem, s] of stems) {
    if (s.count > limit) add(s.first, 'stem-quota', `"${stem}" opens ${s.count} cards, the limit is ${limit}`);
  }
}

/** Jaccard similarity through an inverted index, so only cards that share words are ever compared. */
function nearDuplicates(texts: { id: string; norm: string }[], add: Add): void {
  const postings = new Map<string, number[]>();
  const sizes: number[] = [];
  const exact = new Map<string, number[]>();
  const shared = new Uint16Array(texts.length); // words in common with the current card, by earlier card
  texts.forEach((t, i) => {
    const flagged = new Set<number>();
    for (const j of exact.get(t.norm) ?? []) {
      flagged.add(j);
      add(t.id, 'near-dup', `same text as ${texts[j].id}`);
    }
    (exact.get(t.norm) ?? exact.set(t.norm, []).get(t.norm)!).push(i);

    const words = new Set(t.norm.split(' ').filter((w) => w !== '' && !STOP_WORDS.has(w)));
    sizes.push(words.size);
    const met: number[] = [];
    for (const w of words) {
      const list = postings.get(w);
      if (!list) { postings.set(w, [i]); continue; }
      if (words.size >= NEAR_DUP_MIN_WORDS) for (const j of list) if (shared[j]++ === 0) met.push(j);
      list.push(i);
    }
    if (words.size < NEAR_DUP_MIN_WORDS) return;
    for (const j of met) {
      const both = shared[j];
      shared[j] = 0;
      if (flagged.has(j) || sizes[j] < NEAR_DUP_MIN_WORDS) continue;
      if (both / (words.size + sizes[j] - both) >= NEAR_DUP) add(t.id, 'near-dup', `nearly the same as ${texts[j].id}`);
    }
  });
}
