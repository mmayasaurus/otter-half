import { describe, expect, it, vi } from 'vitest';
import {
  ARCHETYPE, checkOdds, deriveStats, fixtures, hash32, levelFromXp, resolveRound, rollCheck, rollInt, rollKey, shuffled, startBattle, stream,
  unlocksBetween, validateBuild, XP_TABLE, XP_TOTAL, xpFor, xpToNext, type HeroBuild, type ItemInstance, type LooseEndDef,
} from './index';
import { foeNumbers } from './battle/start';
import { hashOf } from './util';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const { index, party, seedKey } = fixtures;

describe('randomness', () => {
  it('matches the printed vectors', () => {
    expect(hash32('otter')).toBe(100818881);
    expect(hash32('raft-7|battle:b1|r3|hero:a|crit')).toBe(3589605611);
    expect(rollInt('raft-7', 'battle:b1|r3|hero:a|variance', 21)).toBe(6);
    const next = stream('raft-7', 'map|ch1:0:story|a0');
    expect([next(), next(), next()]).toEqual([2491300123, 1232591228, 2082072331]);
    expect(shuffled(stream('raft-7', 'shuffle'), [1, 2, 3, 4, 5, 6])).toEqual([3, 4, 1, 2, 6, 5]);
    expect(hashOf({ b: 1, a: [1, { c: 'x' }] })).toBe('0ece9aa5');
    expect(hashOf({ a: [1, { c: 'x' }], b: 1, z: undefined })).toBe('0ece9aa5');
  });
});

describe('progression', () => {
  it('follows the table', () => {
    expect(XP_TABLE).toEqual([
      25, 35, 47, 59, 72, 86, 101, 117, 134, 151, 170, 189, 210, 231, 253, 276, 300, 325, 351, 377, 405, 433, 463, 493, 524, 556, 589, 623, 658,
    ]);
    expect(XP_TABLE.reduce((a, b) => a + b, 0)).toBe(XP_TOTAL);
    expect(xpToNext(1)).toBe(25);
    expect(levelFromXp(676)).toEqual({ level: 10, into: 0, toNext: 151 });
    expect(levelFromXp(XP_TOTAL)).toEqual({ level: 30, into: 0, toNext: 0 });
    expect(levelFromXp(Number.NaN)).toEqual({ level: 1, into: 0, toNext: 25 });
    expect(levelFromXp(-5).level).toBe(1);
    expect(xpFor('untangle', { together: true })).toBe(12);
    expect(xpFor('snarl', { together: true })).toBe(75);
    expect(xpFor('untangle', { offPathRunsToday: 6 })).toBe(5);
    expect(unlocksBetween(9, 11)).toEqual([{ level: 10, kind: 'path', n: 1 }, { level: 10, kind: 'trait', n: 1 }, { level: 11, kind: 'skill', n: 1 }]);
  });

  it('derives the worked example', () => {
    const me: HeroBuild = { ...party.heroes[0]!.build, traits: { brawn: 3, finesse: 0, wits: 0, heart: 2 } };
    const item = (uid: string, baseId: string, id: 'poise' | 'power' | 'ward', value: number, giftedBy?: string): ItemInstance => ({
      v: 1, uid, baseId, ilvl: 1, rarity: 0, plus: 0, stat: { id, value }, ownerId: 'm-a', foundBy: 'm-a', foundAt: 0, ...(giftedBy !== undefined && { giftedBy }),
    });
    const gear = [
      item('i1', 'fx-oar', 'power', 3), item('i2', 'fx-coat', 'poise', 4), item('i3', 'fx-button', 'ward', 3), item('i4', 'fx-shell', 'poise', 2, 'm-b'),
    ];
    const plain = deriveStats(me, 10, gear, [], index);
    expect([plain.maxPoise, plain.power, plain.ward]).toEqual([253, 39, 32]);
    const theirs = [{ ...item('i5', 'fx-coat', 'ward', 0, 'm-a'), ownerId: 'm-b' }];
    const both = deriveStats(me, 10, gear, [], index, theirs);
    expect(both.maxPoise).toBe(257);
    expect(both.cherished).toBe(true);
  });

  it('activates a Twin only across two heroes', () => {
    const [a, b] = party.heroes;
    const glove = (half: 'left' | 'right', owner: string): ItemInstance => ({
      v: 1, uid: half, baseId: `fx-${half}-glove`, ilvl: 1, rarity: 1, plus: 0, stat: { id: 'ward', value: 3 }, ownerId: owner, foundBy: owner, foundAt: 0,
    });
    const on = deriveStats(a!.build, 5, [glove('left', 'm-a')], [], index, [glove('right', 'm-b')]);
    expect(on.twinActive).toEqual(['tw-fx-gloves']);
    expect(on.mods?.some((m) => m.k === 'onGuard')).toBe(true);
    expect(deriveStats(b!.build, 5, [glove('left', 'm-b'), glove('right', 'm-b')], [], index).twinActive).toBeUndefined();
  });

  it('validates builds', () => {
    const b = party.heroes[0]!.build;
    // Four points to begin with, dealt as 2, 1, 1, 0; one more at every fifth level. The fixtures leave one unspent.
    const dealt = { ...b, traits: { brawn: 2, finesse: 1, wits: 0, heart: 1 } };
    expect(validateBuild(dealt, 1, index)).toEqual([]);
    expect(validateBuild(dealt, 5, index)).toEqual(['trait-unspent']);
    expect(validateBuild({ ...dealt, traits: { ...dealt.traits, wits: 1 } }, 1, index)).toEqual(['trait-total']);
    expect(validateBuild(b, 1, index)).toEqual(['trait-unspent']);
    expect(validateBuild({ ...b, traits: { ...b.traits, brawn: 5 } }, 1, index)).toEqual(expect.arrayContaining(['bad-trait', 'trait-total']));
    expect(validateBuild({ ...b, traits: { ...b.traits, brawn: 0 } }, 1, index)).toEqual(['trait-unspent']);
    expect(validateBuild({ ...b, skillIds: ['fx-wring'] }, 1, index)).toContain('equipped-unknown');
    expect(validateBuild({ ...b, name: ' ' }, 1, index)).toContain('bad-name');
  });
});

describe('checks', () => {
  it('rolls the printed dice', () => {
    const base = { seed: 'raft-7', key: 'scene:s1|r0|m-a|check#2', trait: 0, difficulty: 0 as const, gritSpent: 0 as const };
    const alone = rollCheck({ ...base, pawLent: false });
    expect(alone.dice).toEqual([5, 1]);
    expect(alone.band).toBe('setback');
    expect(alone.gritGain).toBe(1);
    const helped = rollCheck({ ...base, pawLent: true });
    expect(helped.dice).toEqual([5, 1, 6]);
    expect(helped.kept).toEqual([6, 5]);
    expect(helped.total).toBe(11);
    expect(helped.band).toBe('clean');
    expect(rollKey('scene', 's1', 0, 'm-a', 'check', 2)).toBe('scene:s1|r0|m-a|check#2');
  });

  it('prints the odds table', () => {
    const table: [number, number[], number[]][] = [
      [-3, [83, 17, 0, 0], [64, 36, 0, 0]], [-2, [72, 25, 3, 0], [48, 45, 7, 0]], [-1, [59, 33, 8, 0], [32, 48, 20, 0]],
      [0, [42, 41, 14, 3], [20, 45, 28, 7]], [1, [28, 45, 19, 8], [11, 37, 32, 20]], [2, [17, 42, 25, 16], [5, 27, 32, 36]],
      [3, [8, 33, 31, 28], [2, 18, 28, 52]], [4, [3, 25, 30, 42], [1, 10, 21, 68]], [5, [0, 17, 25, 58], [0, 5, 14, 81]], [6, [0, 8, 20, 72], [0, 2, 9, 89]],
    ];
    for (const [m, alone, paw] of table) {
      for (const [lent, want] of [[false, alone], [true, paw]] as const) {
        const o = checkOdds(m, lent);
        expect([m, lent, o.setback, o.mixed, o.clean, o.flourish]).toEqual([m, lent, ...want]);
      }
    }
  });
});

describe('the curve', () => {
  const basic = (l: number): number => Math.floor(((10 + 3 * l) * 100) / (100 + 8 + 2 * l));
  it('prints the table', () => {
    const rows = [
      [1, 74, 13, 10, 11, 38, 60, 22, 95, 304, 10], [3, 102, 19, 14, 16, 56, 89, 33, 140, 448, 14], [5, 130, 25, 18, 21, 73, 116, 43, 182, 584, 19],
      [8, 172, 34, 24, 27, 94, 150, 56, 235, 752, 25], [12, 228, 46, 32, 34, 119, 190, 71, 297, 952, 33], [15, 270, 55, 38, 39, 136, 217, 81, 340, 1088, 38],
      [20, 340, 70, 48, 47, 164, 262, 98, 410, 1312, 45], [30, 480, 100, 68, 59, 206, 329, 123, 515, 1648, 58],
    ];
    const kinds: (LooseEndDef['archetype'] | 'snarl')[] = ['plain', 'bruiser', 'slippery', 'knotty', 'snarl'];
    for (const row of rows) {
      const l = row[0]!;
      const foe = foeNumbers(l, 'plain', 'standard');
      expect([
        l, 60 + 14 * l, 10 + 3 * l, foe.ward, basic(l), ...kinds.map((k) => foeNumbers(l, k, 'standard').tangle), Math.floor((foe.power * 100) / (100 + 8 + 2 * l)),
      ]).toEqual(row);
    }
    expect(Object.keys(ARCHETYPE)).toHaveLength(5);
  });
  it('keeps every level between 6 and 9 hits', () => {
    for (let l = 1; l <= 30; l++) {
      const foe = foeNumbers(l, 'plain', 'standard');
      const hits = (60 + 14 * l) / Math.floor((foe.power * 100) / (100 + 8 + 2 * l));
      expect(hits).toBeGreaterThanOrEqual(6);
      expect(hits).toBeLessThanOrEqual(9);
    }
  });
});

describe('the worked round', () => {
  it('goes exactly as printed', () => {
    const s = startBattle(index.encounter('fx-two-threads'), party, index, seedKey);
    expect(s.units.map((u) => [u.uid, u.hp, u.power, u.ward])).toEqual([['a', 86, 11, 11], ['b', 67, 14, 9], ['f0', 38, 11, 10], ['f1', 38, 11, 10]]);
    const out = resolveRound(s, { a: { use: 'fx-douse', targets: ['f0'] }, b: { use: 'fx-wring', targets: ['f0'] } }, index, seedKey);
    expect(out.events.filter((e) => e.t !== 'focus')).toEqual([
      { t: 'round', n: 1 },
      { t: 'act', uid: 'a', use: 'fx-douse', speed: 'steady' },
      { t: 'hit', src: 'a', dst: 'f0', amount: 8 },
      { t: 'mark', dst: 'f0', id: 'soaked', op: 'add' },
      { t: 'act', uid: 'b', use: 'fx-wring', speed: 'steady' },
      { t: 'mark', dst: 'f0', id: 'soaked', op: 'cash' },
      { t: 'tether', delta: 1, why: 'cash' },
      { t: 'hit', src: 'b', dst: 'f0', amount: 19, cashed: 'soaked' },
      { t: 'act', uid: 'f0', use: 'mv-fuss', speed: 'steady', byRule: 0 },
      { t: 'hit', src: 'f0', dst: 'a', amount: 8 },
      { t: 'act', uid: 'f1', use: 'mv-fuss', speed: 'steady', byRule: 0 },
      { t: 'hit', src: 'f1', dst: 'a', amount: 8 },
    ]);
    expect(out.state.units.map((u) => [u.uid, u.hp, u.focus])).toEqual([['a', 70, 1], ['b', 67, 1], ['f0', 11, 2], ['f1', 38, 2]]);
    expect(out.state.tether).toBe(1);
    expect(out.state.round).toBe(2);
  });
});
