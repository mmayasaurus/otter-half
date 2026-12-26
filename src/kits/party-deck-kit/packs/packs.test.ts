import { describe, expect, it } from 'vitest';
import { BOTTLE_SLOTS, bottleSlot } from '../bottleSlots';
import { lintCards } from '../logic/lint';
import type { Card } from '../types';
import { cards as surfacing } from './surfacing';
import { cards as wildcards } from './wildcards';
import { surfacingDeck, wildcardDeck } from './index';

const count = <T,>(list: T[], test: (t: T) => boolean) => list.filter(test).length;
const setting = (c: Card<unknown>) => c.setting ?? 'anywhere';

describe('wildcards', () => {
  const issues = lintCards(wildcards, { require: ['category', 'mood', 'minutes'], maxHeat: 1, maxLen: 110,
    categories: ['say', 'do', 'draw', 'timer'] }, true);

  it('lint clean', () => {
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    // "Give your partner a job title" is a joke about the day, not a card about work.
    expect(issues.map((i) => `${i.cardId} ${i.rule}`)).toEqual(['wild-0001 untagged-topic']);
  });

  it('meet the quotas', () => {
    expect(wildcards).toHaveLength(120);
    expect(wildcardDeck.def.packs[0].count).toBe(120);
    expect(count(wildcards, (c) => c.act === 'say')).toBe(36);
    expect(count(wildcards, (c) => c.act === 'do')).toBe(34);
    expect(count(wildcards, (c) => c.act === 'draw')).toBe(20);
    expect(count(wildcards, (c) => c.act === 'timer')).toBe(30);
    expect(count(wildcards, (c) => setting(c) === 'anywhere')).toBeGreaterThanOrEqual(60);
    expect(count(wildcards, (c) => setting(c) === 'together')).toBeLessThanOrEqual(40);
    expect(count(wildcards, (c) => setting(c) === 'apart')).toBeGreaterThanOrEqual(20);
    expect(count(wildcards, (c) => c.heat === 1)).toBeLessThanOrEqual(20);
    expect(count(wildcards, (c) => c.depth === 2)).toBeLessThanOrEqual(12);
  });

  it('carry honest tags', () => {
    for (const c of wildcards) {
      expect(c.category, c.id).toBe(c.act);
      expect(c.minutes, c.id).toBe(1);
      expect(c.depth, c.id).toBeLessThanOrEqual(2);
      if (c.act === 'timer') expect(c.seconds, c.id).toBeGreaterThanOrEqual(20);
      if (c.act === 'timer') expect(c.seconds, c.id).toBeLessThanOrEqual(90);
      else expect(c.seconds, c.id).toBeUndefined();
      expect(c.needs?.includes('drawing') ?? false, c.id).toBe(c.act === 'draw');
      // These needs are only ever met when the two are together, so the card has to say so.
      if (c.needs?.some((n) => n === 'movement' || n === 'props')) expect(setting(c), c.id).toBe('together');
      if (c.needs?.includes('movement')) expect(c.text, c.id).toMatch(/seated|if that’s easier|let two fingers|sit like one/);
    }
  });
});

describe('both packs', () => {
  const all: Card<{ text: string }>[] = [...wildcards, ...surfacing];

  it('ask nobody to get up without the movement tag', () => {
    // "Moving about" can be left out, but only cards that carry the need are. The rest must work from a seat.
    const moving = /\b(fetch|hunt|tidy|walk|stand|standing|step|jump|climb|kneel|get up|go to|search|move around|look out of|find(?! it))\b/i;
    const seated = /within reach|from (where you sit|your( own)? seat|a window or from right where you are)|seated|sit like one|let two fingers|pointing is enough/i;
    for (const c of all) {
      if (!moving.test(c.text)) continue;
      expect(seated.test(c.text), `${c.id}: ${c.text}`).toBe(true);
    }
  });

  it('never ask for a photo, which can be left out too', () => {
    for (const c of all) if (!c.needs?.includes('camera')) expect(c.text, c.id).not.toMatch(/\b(send|take|snap|share)\b.*\b(photo|picture|selfie)\b/i);
  });

  it('use the same punctuation throughout', () => {
    for (const c of all) expect(c.text, c.id).not.toMatch(/\p{L}'\p{L}|'\s|\.\.\.|\s--?\s/u);
  });
});

describe('surfacing', () => {
  it('lint clean', () => {
    expect(lintCards(surfacing, { require: ['category', 'mood', 'minutes'], maxHeat: 1,
      categories: ['thanks', 'ahead', 'silly', 'tiny-plan'] }, false)).toEqual([]);
  });

  it('meet the quotas', () => {
    expect(surfacing).toHaveLength(60);
    expect(surfacingDeck.def.packs[0].count).toBe(60);
    const by = (cat: string) => count(surfacing, (c) => c.category === cat);
    expect([by('thanks'), by('ahead'), by('silly'), by('tiny-plan')]).toEqual([20, 15, 15, 10]);
    expect(count(surfacing, (c) => c.heat === 1)).toBeLessThanOrEqual(8);
    expect(count(surfacing, (c) => setting(c) === 'anywhere')).toBeGreaterThanOrEqual(50);
    expect(count(surfacing, (c) => (c.needs?.length ?? 0) > 0)).toBeLessThanOrEqual(5);
    for (const c of surfacing) {
      expect(c.depth, c.id).toBeLessThanOrEqual(2);
      expect(c.topics, c.id).toBeUndefined();
      expect(c.needs?.every((n) => n === 'shared-history') ?? true, c.id).toBe(true);
      expect(c.text, c.id).not.toMatch(/^why\b/i);
    }
  });
});

describe('bottle slots', () => {
  it('list every deck once and know their module', () => {
    expect(BOTTLE_SLOTS).toHaveLength(12);
    expect(new Set(BOTTLE_SLOTS.map((s) => s.deckId)).size).toBe(12);
    expect(bottleSlot('party-trivia.about-us')).toBeUndefined();
    for (const s of BOTTLE_SLOTS) {
      expect(s.deckId.startsWith(`${s.moduleId}.`)).toBe(true);
      expect(s.deckId.length).toBeLessThanOrEqual(40);
      expect(s.noText === true).toBe(s.placeholder === '');
    }
    expect(bottleSlot('party-doodle.words')?.maxLen).toBe(30);
    expect(bottleSlot('party-nope.words')).toBeUndefined();
  });
});
