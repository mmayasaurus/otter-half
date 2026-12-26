import { describe, expect, it } from 'vitest';
import { ASKS } from '../content/asks';
import { PROMPTS } from '../content/prompts';
import { addDays } from './weeks';
import { another, moveLines, partOf, pickAsks, shelfOfPrompt, shelfOrder, todaysThree } from './pick';
import type { Part } from './pick';

const base = { prompts: PROMPTS, seed: 'm_a:2026-12-25:morning', part: 'morning' as Part, quiet: false, answered: {}, today: '2026-12-25', reroll: 0, paired: true };

describe('today’s three questions', () => {
  it('knows the part of the day', () => {
    expect([4, 5, 11, 12, 16, 17, 23, 0].map(partOf)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'evening']);
  });
  it('fills the slots of each part, stays put, and changes with "Three others"', () => {
    const slots: Record<Part, string[]> = { morning: ['morning', 'lift', 'big'], afternoon: ['lift', 'inward', 'us'], evening: ['night', 'settle', 'us'] };
    for (const part of Object.keys(slots) as Part[]) {
      const three = todaysThree({ ...base, part });
      expect(three.map((p) => p.shelf)).toEqual(slots[part]);
      expect(todaysThree({ ...base, part })).toEqual(three);
    }
    const seen = new Set(Array.from({ length: 8 }, (_, reroll) => todaysThree({ ...base, reroll }).map((p) => p.id).join()));
    expect(seen.size).toBeGreaterThan(5);
  });
  it('asks only for one line on a quiet day, three different questions', () => {
    for (let reroll = 0; reroll < 40; reroll++) {
      const three = todaysThree({ ...base, quiet: true, reroll });
      expect(three.map((p) => [p.shelf, p.lines])).toEqual([['settle', 1], ['settle', 1], ['night', 1]]);
      expect(new Set(three).size).toBe(3);
    }
  });
  it('never brings up a partner who is not there', () => {
    for (let reroll = 0; reroll < 30; reroll++) {
      for (const part of ['morning', 'afternoon', 'evening'] as Part[]) {
        expect(todaysThree({ ...base, part, reroll, paired: false }).some((p) => p.shelf === 'us')).toBe(false);
      }
    }
  });
  it('rests an answered question for sixty days, then takes the one from longest ago', () => {
    const shelf = PROMPTS.filter((p) => p.shelf === 'morning');
    const recent = Object.fromEntries(shelf.map((p, i) => [p.id, addDays(base.today, -(i + 1))]));
    expect(todaysThree({ ...base, answered: recent })[0].id).toBe(shelf[shelf.length - 1].id);
    const rested = { ...recent, [shelf[3].id]: addDays(base.today, -60) };
    expect(todaysThree({ ...base, answered: rested })[0].id).toBe(shelf[3].id);
    const one = { ...recent };
    delete one[shelf[7].id];
    expect(todaysThree({ ...base, answered: one })[0].id).toBe(shelf[7].id);
  });
});

describe('a shelf', () => {
  it('keeps its order for the month; an answered question moves to the end and the rest stay', () => {
    const before = shelfOrder(PROMPTS, 'us', {}, 'm_a:2026-12').fresh.map((p) => p.id);
    expect(before).toHaveLength(22);
    const after = shelfOrder(PROMPTS, 'us', { [before[4]]: '2026-12-01', [before[9]]: '2026-12-20' }, 'm_a:2026-12');
    expect(after.fresh.map((p) => p.id)).toEqual(before.filter((_, i) => i !== 4 && i !== 9));
    expect(after.done.map((p) => p.id)).toEqual([before[9], before[4]]);
    expect(shelfOrder(PROMPTS, 'us', {}, 'm_a:2027-01').fresh.map((p) => p.id)).not.toEqual(before);
  });
  it('offers another question, never the same', () => {
    const p = PROMPTS[0];
    for (const roll of [0, 0.5, 0.999]) {
      const next = another(PROMPTS, p, {}, roll);
      expect(next.shelf).toBe(p.shelf);
      expect(next.id).not.toBe(p.id);
    }
  });
  it('carries typed lines over, and the overflow to the free field', () => {
    expect(moveLines(['a', 'b', 'c'], 'more', 1)).toEqual({ lines: ['a'], more: 'more\nb\nc' });
    expect(moveLines(['a'], '', 3)).toEqual({ lines: ['a', '', ''], more: '' });
  });
  it('reads the shelf from an id', () => {
    expect([shelfOfPrompt('us-small-habit'), shelfOfPrompt('nope-x'), shelfOfPrompt(undefined)]).toEqual(['us', undefined, undefined]);
  });
});

describe('questions to send back', () => {
  it('one of the group and two general ones, the same every time', () => {
    const groups = (about: Parameters<typeof pickAsks>[2]): string[] => pickAsks(ASKS, 'page1', about).map((a) => a.group);
    expect(groups('lift')).toEqual(['lift', 'general', 'general']);
    expect(groups('night')).toEqual(['deep', 'general', 'general']);
    expect(groups('us')).toEqual(['us', 'general', 'general']);
    expect(groups('tides')).toEqual(['tides', 'general', 'general']);
    expect(groups(undefined)).toEqual(['general', 'general', 'general']);
    expect(groups('settle')).toEqual([]);
    expect(pickAsks(ASKS, 'page1', 'lift')).toEqual(pickAsks(ASKS, 'page1', 'lift'));
  });
});
