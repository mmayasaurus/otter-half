import { describe, expect, it } from 'vitest';
import { loadCore } from '@/kits/rpg-content';
import { previewAction } from './camp';
import { effectLine, gainText } from './gain-text';
import type { Words } from './gain-text';
import { pairOf } from './keep';
import { isNewCombo, lastTime, olderQuestion, shelfOf } from './shelf-view';
import type { AnswerDoc, Keep, NightDoc, Supplies } from './types';

const night = (n: number, over: Partial<NightDoc> = {}): NightDoc => ({
  v: 1, runId: `r${n}`, kind: 'camp', chapterId: 'ch1', regionId: 'greenhush', openedAt: n, heroes: { a: 'A', b: 'B' }, vignette: null, banter: null,
  prompt: { id: `p${n}`, depth: 'sparks', form: 'open', text: 'Q', round: 1 }, setAside: [], ...over,
});
const ans = (n: number, memberId: string, keep?: Keep): AnswerDoc => ({ v: 1, runId: `r${n}`, memberId, promptId: `p${n}`, text: 'x', extra: null, choice: null, sealedAt: n, ...(keep ? { keep } : {}) });
const pairs = (answers: AnswerDoc[], me = 'a') => (runId: string) => pairOf(answers, runId, me);

describe('the shelf', () => {
  const nights = [night(1), night(2, { chapterId: 'ch2' }), night(3), night(4)];
  const answers = [ans(1, 'a', 'keep'), ans(1, 'b', 'keep'), ans(2, 'a', 'keep'), ans(2, 'b', 'keep'), ans(3, 'a', 'keep'), ans(3, 'b', 'hidden'), ans(4, 'b')];
  it('is the same for both, whoever tucked something away', () => {
    for (const me of ['a', 'b']) {
      const { lid, kept } = shelfOf({ nights, pair: pairs(answers, me) }, ['ch1', 'ch2']);
      expect(kept.map((k) => [k.chapterId, k.nights.map((n) => n.runId)])).toEqual([['ch2', ['r2']], ['ch1', ['r1']]]);
      expect(lid.map((n) => n.runId)).toEqual(['r4']);
    }
  });
  it('shows twenty questions at most, newest first', () => {
    const many = Array.from({ length: 30 }, (_, i) => night(i + 1));
    const { lid } = shelfOf({ nights: many, pair: pairs(many.map((n) => ans(n.openedAt, 'b'))) }, []);
    expect(lid).toHaveLength(20);
    expect(lid[0]!.runId).toBe('r30');
  });
  it('one link to the newest question that waits for me, never to this one', () => {
    const wait = [ans(1, 'b'), ans(3, 'b'), ans(4, 'b'), ans(2, 'a')];
    expect(olderQuestion(nights, pairs(wait), 'r4')?.runId).toBe('r3');
    expect(olderQuestion(nights, pairs(wait), 'r9')?.runId).toBe('r4');
    expect(olderQuestion(nights, pairs([ans(2, 'a')]), 'r9')).toBeUndefined();
  });
  it('a returning question brings back only what both kept', () => {
    const again = night(9, { prompt: { ...night(1).prompt, round: 2 } });
    expect(lastTime([...nights, again], pairs(answers), again)?.runId).toBe('r1');
    expect(lastTime([...nights, again], pairs([ans(1, 'a', 'keep'), ans(1, 'b')]), again)).toBeUndefined();
    expect(lastTime(nights, pairs(answers), night(9, { prompt: night(1).prompt }))).toBeUndefined();
  });
  it('the camp book knows what is new', () => {
    const camp = (id: string): Pick<NightDoc, 'camp'> => ({ camp: { a: { action: 'cook', by: 'self' }, b: { action: 'cook', by: 'self' }, comboId: id } });
    const book = [night(1, camp('cook+cook')), night(2, camp('cook+tale')), night(3, camp('cook+cook'))];
    expect(book.map((n) => isNewCombo(book, n))).toEqual([true, true, false]);
    expect([...shelfOf({ nights: book, pair: pairs([]) }, []).found]).toEqual(['cook+cook', 'cook+tale']);
  });
});

it('a row says what the job gives right now', async () => {
  const core = await loadCore();
  const words: Words = { buff: (id) => [...core.buffs, ...(core.conditions ?? [])].find((c) => c.id === id), supply: (id) => core.materials.find((m) => m.id === id) };
  const from: Supplies = { supplies: {}, paws: 1, grit: 0, tether: 0, buffs: [] };
  const say = (action: Parameters<typeof previewAction>[1], over: Partial<Supplies> | null = {}): string =>
    effectLine(action, previewAction(over && { ...from, ...over }, action, (id) => words.buff(id) !== undefined), words);
  expect(say('tale')).toBe('Gives +1 Tether');
  expect(say('tale', { tether: 5 })).toBe('No room for the usual, so +1 Grit');
  expect(say('tale', { tether: 5, grit: 3, supplies: { 'sturdy-patch': 9 } })).toBe('Pockets are full. It is still a nice thing to do.');
  expect(say('tinker')).toBe('Gives +1 Sturdy Patch');
  expect(say('mend')).toBe(words.buff('patched')!.desc);
  expect(say('cook')).toBe(words.buff('warm-supper')!.desc);
  expect(say('scout', { buffs: ['scouted'] })).toBe('No room for the usual, so +1 Tether');
  expect(say('cook', null)).toBe('For the company');
  expect(gainText({ k: 'paws', n: 3 }, words)).toBe('Paws back to 3');
});
