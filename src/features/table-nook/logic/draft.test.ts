import { describe, expect, it } from 'vitest';
import { availableModes } from '@/kits/table-core-kit';
import { CAP_RELAX_MAX, CAP_RELAX_STEP, NIGHT_MINUTES, NIGHT_SLOT_CAP } from '../config';
import { SLOTS, draftNight, eligible, nightMinutes, optionFor, reroll, toSlot } from './draft';
import type { DraftInput, NightSlot, SlotId } from './draft';
import { CATALOG, byId, entry, random } from './fixtures';

const all = eligible(CATALOG, (id) => availableModes(id).includes('partner'));
const first = eligible(
  ['four-in-a-row', 'reversi', 'mancala', 'dots-boxes', 'checkers', 'chess', 'sea-battle', 'code-breaker', 'yacht', 'ten-thousand', 'gin-rummy', 'golf'].map(byId), () => true,
);
const input = (over: Partial<DraftInput> = {}): DraftInput => ({ entries: all, minutes: 20, seed: 's', favourites: new Set(), lastNight: [], random, ...over });
const own = { luck: ['luck'], skill: ['skill'], wild: ['bluff', 'mix'] } as const;
const isOwn = (slot: SlotId, flavour: string): boolean => (own[slot] as readonly string[]).includes(flavour);

describe('options', () => {
  it('the classic game when it fits, else a quick preset, else nothing', () => {
    expect(optionFor(byId('four-in-a-row'), 6)).toEqual({ game: 'table-four-in-a-row', est: 6, family: 'board' });
    expect(optionFor(byId('mancala'), 6)).toEqual({ game: 'table-mancala', presetId: 'quick', est: 5, family: 'board' });
    expect(optionFor(byId('chess'), 15)).toBeNull();
  });

  it('real-time games never qualify', () => {
    expect(all.some((e) => e.id === 'table-speed')).toBe(false);
  });
});

describe('the draft', () => {
  it.each([['the full catalog', all], ['the first games', first]])('keeps every promise with %s', (_, entries) => {
    for (const minutes of NIGHT_MINUTES) {
      for (let n = 0; n < 500; n++) {
        const i = input({ entries, minutes, seed: `night-${n}` });
        const d = draftNight(i)!;
        const picks = SLOTS.map((s) => d[s]);
        expect(new Set(picks.map((p) => p.game)).size).toBe(3);
        for (const p of picks) {
          const taken = picks.slice(0, picks.indexOf(p)).map((x) => x.game);
          const flavour = entries.find((e) => e.id === p.game)!.flavour;
          const some = entries.some((e) => isOwn(p.slot, e.flavour) && !taken.includes(e.id));
          expect(isOwn(p.slot, flavour)).toBe(some);
          expect(p.standIn).toBe(!some);
          if (p.relaxed <= CAP_RELAX_MAX) expect(p.est).toBeLessThanOrEqual(NIGHT_SLOT_CAP[minutes] + p.relaxed * CAP_RELAX_STEP);
        }
        expect(new Set(picks.map((p) => p.family)).size).toBeGreaterThan(1);
        if (n < 5) expect(draftNight(i)).toEqual(d);
      }
    }
  });

  it('makes a little more time when nothing fits, and takes the shortest when nothing ever does', () => {
    const slow = [entry('a', { flavour: 'luck', minutes: [11, 13] }), entry('b', { minutes: [60, 60] }), entry('c', { minutes: [50, 50] }), entry('d', { flavour: 'bluff' })];
    const d = draftNight(input({ entries: slow, minutes: 10 }))!;
    expect(d.luck).toMatchObject({ game: 'a', relaxed: 2, est: 12 });
    expect(d.skill).toMatchObject({ game: 'c', relaxed: CAP_RELAX_MAX + 1 });
  });

  it('lets another kind sit in when a kind is missing', () => {
    const d = draftNight(input({ entries: ['a', 'b', 'c'].map((id) => entry(id)) }))!;
    expect([d.luck.standIn, d.skill.standIn, d.wild.standIn]).toEqual([true, false, true]);
  });

  it('needs three games', () => {
    expect(draftNight(input({ entries: all.slice(0, 2) }))).toBeNull();
  });

  it('leans towards favourites and away from last time', () => {
    const count = (over: Partial<DraftInput>): number =>
      Array.from({ length: 600 }, (_, n) => draftNight(input({ seed: `f${n}`, ...over }))!.luck.game).filter((g) => g === 'table-shut-the-box').length;
    const plain = count({});
    expect(count({ favourites: new Set(['table-shut-the-box']) })).toBeGreaterThan(plain);
    expect(count({ lastNight: ['table-shut-the-box'] })).toBeLessThan(plain);
  });

  it('says how long, to five minutes', () => {
    const slot = (est: number): NightSlot => ({ game: 'x', est, roll: 0, seen: ['x'], relaxed: 0, standIn: false });
    expect(nightMinutes({ luck: slot(5), skill: slot(6), wild: slot(7) })).toBe(20);
  });
});

describe('swapping a slot', () => {
  const start = (i: DraftInput): Record<SlotId, NightSlot> => {
    const d = draftNight(i)!;
    return { luck: toSlot(d.luck), skill: toSlot(d.skill), wild: toSlot(d.wild) };
  };

  it('shows every alternative before one comes back, never the one on the table', () => {
    for (const slot of SLOTS) {
      const i = input({ entries: first, minutes: 40, seed: `swap-${slot}` });
      let slots = start(i);
      const others = SLOTS.filter((s) => s !== slot).map((s) => slots[s].game);
      const choices = first.filter((e) => isOwn(slot, e.flavour) && !others.includes(e.id)).length;
      const shown = [slots[slot].game];
      if (choices === 1) {
        expect(reroll(slot, slots, i)).toBeNull();
        continue;
      }
      for (let n = 0; n < choices * 3; n++) {
        const next = reroll(slot, slots, i)!;
        expect(next.game).not.toBe(slots[slot].game);
        expect(others).not.toContain(next.game);
        shown.push(next.game);
        slots = { ...slots, [slot]: next };
      }
      expect(new Set(shown.slice(0, choices)).size).toBe(choices);
    }
  });

  it('says so when only one fits', () => {
    const entries = [entry('a', { flavour: 'luck' }), entry('b'), entry('c', { flavour: 'bluff' })];
    const i = input({ entries });
    expect(reroll('luck', start(i), i)).toBeNull();
  });
});
