// Every tale keeps the rules (spec 4.13), and its card tells the truth about it.
import { beforeAll, describe, expect, it } from 'vitest';
import { lintDeck } from '@/kits/party-deck-kit';
import type { Card } from '@/kits/party-deck-kit';
import { checkCopy } from '@/kits/party-play-kit';
import { endingsByAgreeing, LIMITS, measure, stringsOf, validateTale } from '../logic/validate';
import type { Tale } from '../types';
import { ALL_TALE_IDS, loadTale, TALE_CARDS } from '.';

const tales = new Map<string, Tale>();
beforeAll(async () => {
  for (const id of ALL_TALE_IDS) tales.set(id, await (loadTale(id) as Promise<Tale>));
});
const get = (id: string): Tale => tales.get(id) as Tale;

const asCards = (texts: string[]): Card[] => texts.map((text, i) =>
  ({ id: `line-${String(i).padStart(4, '0')}`, text, depth: 1, heat: 0, category: 'x', mood: ['cozy'], minutes: 1, topics: [] }));
const errors = (texts: string[]) => lintDeck(asCards(texts), { maxLen: 700 }).filter((i) => i.level === 'error')
  .map((i) => `${i.rule}: ${i.detail} | ${texts[Number(i.cardId.slice(5))]?.slice(0, 60)}`);

describe('the tales', () => {
  it.each(TALE_CARDS.map((c) => [c.title, c] as const))('%s is sound', (_, card) => {
    const tale = get(card.id);
    expect(tale.id).toBe(card.id);
    expect(validateTale(tale, LIMITS, card)).toEqual([]);
    expect(measure(tale).paths).toBeGreaterThanOrEqual(40);
  });
  it('hide endings behind a disagreement in at most two tales', () => {
    const hiding = TALE_CARDS.filter((c) => endingsByAgreeing(get(c.id)).length < c.endings).map((c) => c.id);
    expect(hiding).toEqual(['tale-0003', 'tale-0005']);
  });
  it('read cleanly: nobody is a he or a she, nothing is said twice', () => {
    for (const card of TALE_CARDS) {
      const texts = get(card.id).nodes.flatMap((n) => [...n.text, ...(n.split ? [n.split.a, n.split.b].flatMap((h) => [h.text, ...h.gists]) : []),
        ...(n.choices ?? []).map((c) => c.label)]);
      expect(errors(texts), card.title).toEqual([]);
    }
  });
  it('say nothing the copy rules forbid, in any string', () => {
    for (const card of TALE_CARDS) for (const text of get(card.id).nodes.flatMap(stringsOf)) expect(checkCopy(text), text).toEqual([]);
  });
  it('offer choices without a verdict in them', () => {
    const labels = TALE_CARDS.flatMap((c) => get(c.id).nodes.flatMap((n) => (n.choices ?? []).map((x) => x.label)));
    expect(labels.filter((l) => /\b(wrong|fail\w*|lose|should|right thing)\b/i.test(l))).toEqual([]);
    expect(labels.filter((l, i) => labels.indexOf(l) !== i)).toEqual([]);
  });
  it('have endings and questions that are all different', () => {
    const all = TALE_CARDS.flatMap((c) => get(c.id).nodes.flatMap((n) => (n.ending ? [n.ending] : [])));
    expect(all).toHaveLength(TALE_CARDS.reduce((n, c) => n + c.endings, 0));
    for (const key of ['title', 'line', 'ask', 'glyph'] as const) expect(new Set(all.map((e) => e[key])).size).toBe(all.length);
  });
  it('have cards that lint', () => {
    expect(lintDeck(TALE_CARDS, { maxLen: 120, require: ['mood', 'minutes'], maxHeat: 0 }).filter((i) => i.level === 'error')).toEqual([]);
    for (const c of TALE_CARDS) expect(checkCopy(`${c.title} ${c.text} ${c.note ?? ''}`)).toEqual([]);
  });
});
