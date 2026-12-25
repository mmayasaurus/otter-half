import { beforeAll, describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { toCard } from '../decks';
import { lintBank, lintFile, lintItem, lintNumber } from '../logic/lint';
import { cycleLength } from '../logic/daily';
import { CATEGORIES, NUMBERS_COUNT, loadBank, loadNumbers } from './index';
import { SOLO_QUIPS } from './quips';
import type { TriviaItem } from './types';

const MINIMUM = 45;
/** The deck kit's own errors. Its warnings ask for moods and guess at topics from words like "child" in a stem. */
const kitErrors = (items: TriviaItem[]): string[] =>
  lintDeck(items.map(toCard), { trivia: true, textOf: (c) => c.q }).filter((i) => i.level === 'error')
    .map((i) => `${i.cardId} ${i.rule}: ${i.detail}`);
const say = (issues: { id: string; rule: string; detail: string }[]): string[] => issues.map((i) => `${i.id} ${i.rule}: ${i.detail}`);

let bank: TriviaItem[] = [];
let numbers: TriviaItem[] = [];
beforeAll(async () => { bank = await loadBank(); numbers = (await loadNumbers()).default; });

describe.each(CATEGORIES)('$title', ({ id, prefix, counts, load }) => {
  it('passes both lints', async () => {
    const items = (await load()).default;
    expect(say(lintFile(items, { category: id, prefix, counts, minimum: MINIMUM }))).toEqual([]);
    expect(kitErrors(items)).toEqual([]);
  });
});

it('the tide-breakers pass both lints, five per category', () => {
  expect(say(numbers.flatMap((item) => [...lintItem(item, 'tnu'), ...lintNumber(item)]))).toEqual([]);
  expect(kitErrors(numbers)).toEqual([]);
  expect(numbers).toHaveLength(NUMBERS_COUNT);
  for (const { id } of CATEGORIES) expect(numbers.filter((item) => item.category === id)).toHaveLength(5);
});

it('the whole bank holds together', () => {
  const all = [...bank, ...numbers];
  expect(all.length).toBeGreaterThanOrEqual(600);
  expect(say(lintBank(all))).toEqual([]);
  expect(kitErrors(all).filter((line) => line.includes('near-dup'))).toEqual([]);
  expect(cycleLength(bank)).toBeGreaterThan(60);
});

it('no copy uses a banned phrase', () => {
  const lines = [...bank, ...numbers].flatMap((i) => [i.q, i.explain]).concat(Object.values(SOLO_QUIPS).flat());
  expect(lines.filter((line) => { const found = checkCopy(line); return Array.isArray(found) ? found.length > 0 : !!found; })).toEqual([]);
});
