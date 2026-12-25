// The module's own content rules (spec 6.3-6.5). Pure; deck-kit's lintDeck runs beside it in content.test.ts.
import { normalizeGuess } from '@/kits/party-play-kit';
import { GUESS_MAX } from '../config';
import { CUT_LIST } from '../content/cutlist';
import type { CategoryId, Difficulty, TriviaItem } from '../content/types';

export interface Issue { id: string; rule: string; detail: string }

const TIME_WORDS = /\b(?:currently|latest|newest|recently|this year|today|nowadays|so far|as of|record holder|to date)\b/i;
const CATCH_ALL = /\b(?:all of the above|all of these|none of (?:the above|these|them))\b/i;
const NEGATIVE = /\bNOT\b|\bis not\b.*\?$|\bwhich of the following is true\b/;
const BANNED = /\b(?:compatibility|score your relationship|fail(?:s|ed)?|lose|streak|refused|overdue|still waiting on|must|should|normal couple|love language|truth-teller|liar)\b/i;
const PERCENT = /%|\bper ?cent\b/i;
const NUMBER = /^\d[\d ,.]*$/;
const SOURCE = /^A: (.+?) \| B: (.+)$/;

export const RULES = { q: 140, option: 36, explain: 160, source: 140, longest: 0.3, slow: 0.1, topics: 0.05 } as const;
/** Share of a file per difficulty, inclusive. */
export const MIX: Record<Difficulty, [number, number]> = { 1: [0.25, 0.35], 2: [0.45, 0.55], 3: [0.15, 0.25] };

const length = (text: string): number => [...text].length;
const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/ +/g, ' ').trim();

/** Rules about one item on its own. */
export function lintItem(item: TriviaItem, prefix: string): Issue[] {
  const out: Issue[] = [];
  const add = (rule: string, detail: string): void => { out.push({ id: item.id, rule, detail }); };
  if (!/^[a-z]{3}-\d{4}$/.test(item.id) || !item.id.startsWith(`${prefix}-`)) add('id', `expected ${prefix}-0000`);
  if (length(item.q) > RULES.q) add('length', `the stem has ${length(item.q)} characters`);
  if (!item.q.endsWith('?')) add('question-mark', item.q);
  const options = [item.answer, ...item.distractors];
  for (const option of options) {
    if (!option.trim() || option !== option.trim()) add('option-space', `"${option}"`);
    if (length(option) > RULES.option) add('length', `option "${option}"`);
  }
  if (new Set(options.map((o) => normalizeGuess(o))).size !== 4) add('distinct', options.join(' / '));
  if (NUMBER.test(item.answer) && !item.distractors.every((d) => NUMBER.test(d))) add('number-kind', options.join(' / '));
  if (length(item.explain) > RULES.explain) add('length', `the payoff line has ${length(item.explain)} characters`);
  if (!item.explain.endsWith('.') || /[.!?]\s+\p{Lu}/u.test(item.explain)) add('one-sentence', item.explain);
  if (/^correct\b/i.test(item.explain) || plain(item.explain).includes(plain(item.q))) add('payoff', item.explain);
  for (const text of [item.q, item.explain, ...options]) {
    if (TIME_WORDS.test(text)) add('time-word', text);
    if (CATCH_ALL.test(text)) add('catch-all', text);
    if (BANNED.test(text)) add('banned', text);
    if (PERCENT.test(text)) add('percent', text);
  }
  if (NEGATIVE.test(item.q)) add('negative', item.q);
  const whole = `${item.q} ${options.join(' ')} ${item.explain}`;
  for (const cut of CUT_LIST) if (cut.test.test(whole)) add('cut-list', cut.name);
  if (item.topics && (!item.topics.length || new Set(item.topics).size !== item.topics.length)) add('topics', 'empty or repeated');
  // A check is claimed completely or not at all.
  if (!!item.sourceNote !== !!item.verifiedOn) add('source', 'sourceNote and verifiedOn come together');
  if (item.sourceNote !== undefined) {
    const parts = SOURCE.exec(item.sourceNote);
    if (!parts || plain(parts[1]!) === plain(parts[2]!)) add('source', item.sourceNote);
    if (length(item.sourceNote) > RULES.source) add('length', 'the source note');
  }
  if (item.verifiedOn !== undefined && !validDate(item.verifiedOn)) add('source', item.verifiedOn);
  return out;
}

export function validDate(text: string): boolean {
  const at = new Date(`${text}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(at.getTime()) && at.toISOString().startsWith(text);
}

/** Extra rules for the tide-breakers (spec 6.4). */
export function lintNumber(item: TriviaItem): Issue[] {
  const out: Issue[] = [];
  const add = (detail: string): void => { out.push({ id: item.id, rule: 'numbers', detail }); };
  const value = item.numeric?.value;
  if (value === undefined || !Number.isInteger(value) || value < 20 || value > GUESS_MAX) add('needs a whole number from 20 to 9 999 999');
  if (item.answer.replace(/\D/g, '') !== String(value)) add('the answer is not the same number');
  if (!item.numeric?.unit || item.numeric.unit.split(' ').length > 2) add('needs a unit of one or two words');
  if (item.topics) add('carries topics');
  if (/\b(?:about|roughly|approximately|around|nearly)\b/i.test(item.q)) add('a range, not one fixed value');
  return out;
}

export interface FileSpec { category: CategoryId; prefix: string; counts: readonly [number, number, number]; minimum: number }

/** Rules about a whole category file. */
export function lintFile(items: readonly TriviaItem[], spec: FileSpec): Issue[] {
  const out = items.flatMap((item) => lintItem(item, spec.prefix));
  const file = (rule: string, detail: string): void => { out.push({ id: spec.category, rule, detail }); };
  for (const item of items) {
    if (item.category !== spec.category) out.push({ id: item.id, rule: 'category', detail: item.category });
    if (item.numeric) out.push({ id: item.id, rule: 'category', detail: 'numeric items live in numbers.ts' });
  }
  const live = items.filter((item) => !item.retired);
  if (live.length < spec.minimum) file('count', `${live.length} items, at least ${spec.minimum} needed`);
  ([1, 2, 3] as const).forEach((d, i) => {
    const n = live.filter((item) => item.difficulty === d).length;
    if (n !== spec.counts[i]) file('count', `difficulty ${d}: ${n} items, COUNTS says ${spec.counts[i]}`);
    const share = n / live.length;
    if (share < MIX[d][0] || share > MIX[d][1]) file('mix', `difficulty ${d} is ${share.toFixed(2)} of the file`);
  });
  const longest = live.filter((item) => item.distractors.every((d) => length(d) < length(item.answer)));
  if (longest.length > RULES.longest * live.length) {
    file('longest', `the answer is the longest option in ${longest.length} items: ${longest.map((i) => i.id).join(' ')}`);
  }
  return out;
}

/** Rules about the whole bank. */
export function lintBank(items: readonly TriviaItem[]): Issue[] {
  const out: Issue[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) out.push({ id: item.id, rule: 'dup-id', detail: 'used twice' });
    seen.add(item.id);
  }
  const share = (test: (item: TriviaItem) => boolean): number => items.filter(test).length / Math.max(1, items.length);
  if (share((i) => i.stability === 'slow') > RULES.slow) out.push({ id: 'bank', rule: 'slow', detail: 'too many slow items' });
  if (share((i) => !!i.topics) > RULES.topics) out.push({ id: 'bank', rule: 'topics', detail: 'too many items with topics' });
  return out;
}
