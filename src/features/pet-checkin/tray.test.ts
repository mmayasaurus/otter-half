import { describe, expect, it } from 'vitest';
import { PROMPTS_GENERAL, PROMPTS_ROUGH, PROMPTS_STATE, PROMPTS_TAG } from './content/reactions';
import { pickAsks, reactionId, trayFor } from './tray';
import type { SharedEntry, WishChip } from './types';

const share = (wish: WishChip, over: Partial<SharedEntry> = {}): SharedEntry =>
  ({ v: 1, by: 'm_a', day: '2026-03-10', at: 1, state: 'foggy', tags: [], wish, ...over });

// wish → gestures, line bank, own words, asks, offers, notifies (spec 4.10)
const TABLE: [WishChip, string[], string | undefined, boolean, number, number, boolean][] = [
  ['listen', ['lean-in', 'paw', 'hug'], 'listen', true, 0, 0, true],
  ['cheer', ['cheer', 'proud', 'paw'], 'cheer', true, 3, 0, true],
  ['distract', ['silly', 'paw'], undefined, true, 0, 8, true],
  ['space', ['lantern'], undefined, false, 0, 0, false],
  ['hug-later', ['hug', 'paw'], 'hug', true, 0, 0, true],
  ['one-thing', ['on-it', 'paw'], undefined, true, 0, 4, true],
  ['nothing', ['paw'], undefined, false, 0, 0, true],
];

describe('trayFor', () => {
  it.each(TABLE)('%s on rough water', (wish, gestures, bank, own, asks, offers, notifies) => {
    for (const state of ['choppy', 'foggy'] as const) {
      const t = trayFor(share(wish, { state }), 'e1');
      expect(t.gestures).toEqual(gestures);
      expect(t.lineBank).toBe(bank);
      expect(t.ownWords).toBe(own);
      expect(t.asks).toHaveLength(asks);
      expect(t.offers).toHaveLength(offers);
      expect(t.notifies).toBe(notifies);
    }
  });
  it.each(TABLE)('%s on pleasant water', (wish, gestures, bank, own, _asks, offers, notifies) => {
    for (const state of ['sparkling', 'still'] as const) {
      const t = trayFor(share(wish, { state }), 'e1');
      const space = wish === 'space';
      expect(t.gestures).toEqual(space ? ['lantern'] : [...new Set([...gestures, 'cheer', 'proud'])]);
      expect(t.asks).toHaveLength(space ? 0 : 3);
      expect(t.lineBank).toBe(bank);
      expect(t.ownWords).toBe(own);
      expect(t.offers).toHaveLength(offers);
      expect(t.notifies).toBe(notifies);
    }
  });
  it('reads an unknown chip as "nothing needed"', () => {
    expect(trayFor(share('someday' as WishChip), 'e1').gestures).toEqual(['paw']);
  });
});

describe('pickAsks', () => {
  it('is the same for the same entry and never repeats', () => {
    for (let i = 0; i < 200; i++) {
      const s = share('cheer', { state: i % 2 ? 'sparkling' : 'still', tags: ['outside', 'made'] });
      const asks = pickAsks(s, `entry-${i}`);
      expect(asks).toEqual(pickAsks(s, `entry-${i}`));
      expect(new Set(asks).size).toBe(3);
    }
  });
  it('puts the first prompting tag first, then the state, then a general one', () => {
    const asks = pickAsks(share('cheer', { state: 'still', tags: ['work', 'chores', 'made'] }), 'abc');
    expect(PROMPTS_TAG.made.map((p) => p.id)).toContain(asks[0]);
    expect(PROMPTS_STATE.still?.map((p) => p.id)).toContain(asks[1]);
    expect(PROMPTS_GENERAL.map((p) => p.id)).toContain(asks[2]);
  });
  it('fills with general prompts when no tag has any', () => {
    const general = PROMPTS_GENERAL.map((p) => p.id);
    expect(pickAsks(share('cheer', { state: 'still', tags: ['chores'] }), 'abc').slice(1).every((id) => general.includes(id))).toBe(true);
  });
  it('never asks a good-day question on rough water', () => {
    const goodDay = new Set([...PROMPTS_GENERAL, ...Object.values(PROMPTS_STATE).flat(), ...Object.values(PROMPTS_TAG).flat().filter((p) => p.good)].map((p) => p?.id));
    const rough = PROMPTS_ROUGH.map((p) => p.id);
    for (let i = 0; i < 100; i++) {
      const asks = pickAsks(share('cheer', { state: i % 2 ? 'choppy' : 'foggy', tags: i % 3 ? ['us-time', 'work'] : ['work'] }), `entry-${i}`);
      expect(asks.filter((id) => goodDay.has(id))).toEqual([]);
      expect(new Set(asks).size).toBe(3);
      // "work" only has good-day questions, so it is passed over
      expect(asks.filter((id) => rough.includes(id))).toHaveLength(i % 3 ? 2 : 3);
    }
  });
});

it('reaction ids are fixed per entry and kind', () => {
  expect(reactionId('e', 'gesture', 'paw')).toBe('e.g.paw');
  expect(reactionId('e', 'line')).toBe('e.line');
});
