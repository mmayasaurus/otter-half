import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/kits/meta-voice';
import {
  BANDS, BUCKETS, CAPS, KEY_ALIASES, LANTERN, NEVER_GATED, NEVER_GATED_PREFIXES, ONE_OFFS, PAIRS, PRICE_BANDS, REWARDS, UNLOCK_ALIASES, UNLOCK_RULES,
  lintCatalog,
} from '../config';
import { COAST_FIRST, COAST_SECOND, PLACEHOLDERS, WAYPOINTS } from '../content/coast';
import { BAND_LINES, FIXED_LINES, LINE_POOL } from '../content/ceremony';
import { bandFor, bondInfo, cumulativeXp, levelForXp, xpForNext } from '../curve';
import { dayOfGrantId, dayOfTallyId, grantId, h53, pairDocId, tallyId } from '../ids';
import { cleanLine, coastName, currentCoast, numbered, placeOf, waypointAt } from '../lanterns';
import { computeGrant, computeOneOff, computePair, pairFields, previewFor, tallyFields } from '../payout';
import { STRINGS } from '../strings';
import { UNLOCKS, canonicalUnlock, evaluateUnlocks, isOpen, nextUnlocks, raftDayOf } from '../unlocks';
import type { Lantern, MemberTally, RaftTally, RepeatableKey } from '../types';

function add(into: Record<string, number | undefined>, fields: Record<string, number>): void {
  for (const [field, by] of Object.entries(fields)) into[field] = (into[field] ?? 0) + by;
}
/** Grants a list of keys on one day and returns each payout. */
function dayOf(keys: RepeatableKey[], tally: MemberTally = {}, raft: RaftTally = {}) {
  return keys.map((key) => {
    const pay = computeGrant(REWARDS[key], tally, raft);
    add(tally, tallyFields(REWARDS[key], pay));
    add(raft, { x: pay.bondXp });
    return pay;
  });
}
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);

describe('curve', () => {
  it('matches the table in spec 4.6', () => {
    const table: [number, number, number][] = [
      [1, 0, 76], [2, 76, 104], [3, 180, 134], [4, 314, 166], [5, 480, 200], [7, 916, 274], [10, 1860, 400], [12, 2706, 494], [15, 4340, 650],
      [18, 6460, 824], [20, 8170, 950], [25, 13600, 1300], [30, 20880, 1700], [40, 41990, 2650], [50, 73500, 3800], [100, 457050, 12550],
    ];
    for (const [level, total, next] of table) {
      expect([level, cumulativeXp(level), xpForNext(level)]).toEqual([level, total, next]);
    }
  });
  it('round-trips for levels 1 to 200 and only climbs', () => {
    for (let level = 1; level <= 200; level++) {
      expect(levelForXp(cumulativeXp(level))).toBe(level);
      if (level > 1) expect(levelForXp(cumulativeXp(level) - 1)).toBe(level - 1);
      expect(cumulativeXp(level + 1)).toBe(cumulativeXp(level) + xpForNext(level));
    }
  });
  it('splits XP into level and progress', () => {
    for (const xp of [0, 1, 75, 76, 500, 8169, 8170, 99999]) {
      const bond = bondInfo(xp);
      expect(bond.intoLevel + cumulativeXp(bond.level)).toBe(xp);
      expect(bond.intoLevel).toBeLessThan(bond.forNext);
    }
    expect(bondInfo(Number.NaN)).toMatchObject({ level: 1, xp: 0, introduced: false });
    expect(bondInfo(76).introduced).toBe(true);
  });
  it('names the bands', () => {
    expect([1, 4, 5, 24, 25, 74, 75, 100, 180].map(bandFor)).toEqual([
      'Driftmates', 'Driftmates', 'Paw in Paw', 'Lantern Keepers', 'Deepwater Pair', 'Moon-anchored', 'Keepers of the Cove', 'Sea-Glass Hearts',
      'Sea-Glass Hearts',
    ]);
  });
});

describe('payout: grants', () => {
  it('stops each bucket at its budget', () => {
    for (const [key, def] of Object.entries(REWARDS) as [RepeatableKey, (typeof REWARDS)[RepeatableKey]][]) {
      expect([key, sum(dayOf(Array(40).fill(key)).map((p) => p.shells))]).toEqual([key, BUCKETS[def.bucket]]);
    }
  });
  it('rests on the third check-in, and pays 40 for nine games', () => {
    expect(dayOf(['care.checkin', 'care.checkin', 'care.checkin']).map((p) => [p.shells, p.resting])).toEqual([[10, false], [10, false], [0, true]]);
    expect(sum(dayOf(Array(9).fill('play.finish')).map((p) => p.shells))).toBe(40);
  });
  it('shares buckets between games and between small tools', () => {
    expect(sum(dayOf([...Array<RepeatableKey>(4).fill('play.finish'), 'play.win', 'play.win', 'play.best', 'play.best', 'play.best']).map((p) => p.shells))).toBe(40);
    expect(dayOf(['ritual.note', 'ritual.memory', 'tool.use', 'tool.use', 'tool.use', 'tool.use']).map((p) => p.shells)).toEqual([2, 2, 2, 2, 2, 0]);
  });
  it('pays the rest of the day ceiling, never past 150', () => {
    expect(computeGrant(REWARDS['care.energised'], { s: 143 }, {})).toMatchObject({ shells: 7, resting: true });
    const all = (Object.keys(REWARDS) as RepeatableKey[]).flatMap((key) => Array<RepeatableKey>(30).fill(key));
    expect(sum(dayOf(all).map((p) => p.shells))).toBe(CAPS.shellsPerMemberDay);
  });
  it('counts XP per key and per shared group, apart from Shells', () => {
    expect(dayOf(['ritual.note', 'ritual.memory', 'ritual.note']).map((p) => p.bondXp)).toEqual([5, 5, 0]);
    expect(dayOf(Array(5).fill('play.finish')).map((p) => p.bondXp)).toEqual([4, 4, 4, 0, 0]);
    expect(computeGrant(REWARDS['play.finish'], { b_games: 40, s: 40 }, {})).toEqual({ shells: 0, bondXp: 4, resting: true });
    expect(computeGrant(REWARDS['care.goal'], {}, { x: 200 })).toEqual({ shells: 5, bondXp: 0, resting: false });
    expect(computeGrant(REWARDS['care.checkin'], {}, { x: 196 }).bondXp).toBe(4);
  });
});

describe('payout: pairs and one-offs', () => {
  const settle = (keys: (keyof typeof PAIRS)[], raft: RaftTally = {}) =>
    keys.map((key) => {
      const pay = computePair(PAIRS[key], raft);
      add(raft, pairFields(PAIRS[key], pay));
      return pay;
    });
  it('limits each key, and the Raft to four Pearls', () => {
    expect(settle(['pair.day', 'pair.day']).map((p) => p.pearls)).toEqual([1, 0]);
    const day = settle(['pair.day', 'pair.pawhold', 'pair.question', 'pair.play', 'pair.play']);
    expect(day.map((p) => p.pearls)).toEqual([1, 1, 1, 1, 0]);
    expect(day[4]).toMatchObject({ resting: true });
  });
  it('pays play XP four times and Pearls twice', () => {
    const plays = settle(Array(5).fill('pair.play'));
    expect(plays.map((p) => p.pearls)).toEqual([1, 1, 0, 0, 0]);
    expect(plays.map((p) => p.bondXp)).toEqual([10, 10, 10, 10, 0]);
  });
  it('keeps crates outside the limits', () => {
    const raft = { p: 4, x: 200, k_crate: 9 };
    expect(computePair(PAIRS['pair.crate'], raft)).toEqual({ pearls: 1, bondXp: 10, resting: false });
    expect(pairFields(PAIRS['pair.crate'], computePair(PAIRS['pair.crate'], raft))).toEqual({});
  });
  it('multiplies only `each` rows, and only their Shells', () => {
    expect(computeOneOff(ONE_OFFS['milestone.bond.level']!, 2)).toEqual({ shells: 100, pearls: 5, bondXp: 0 });
    expect(computeOneOff(ONE_OFFS['milestone.bond.level']!, 1)).toEqual({ shells: 50, pearls: 5, bondXp: 0 });
    expect(computeOneOff(ONE_OFFS['milestone.starter']!, 2).shells).toBe(150);
  });
  it('previews what is left', () => {
    expect(previewFor('care.goal', { b_goal: 30, s: 30 }, {})).toEqual({ shells: 5, pearls: 0, bondXp: 3, leftToday: 2 });
    expect(previewFor('pair.play', {}, { k_play: 1, p: 1 })).toMatchObject({ pearls: 1, leftToday: 1 });
    expect(previewFor('milestone.nonsense', {}, {})).toBeNull();
  });
});

describe('ids', () => {
  it('are the same everywhere and differ in every part', () => {
    const base = grantId('2026-12-25', 'memberA', 'care.goal', 'g1');
    expect(grantId('2026-12-25', 'memberA', 'care.goal', 'g1')).toBe(base);
    const others = [
      grantId('2026-12-26', 'memberA', 'care.goal', 'g1'), grantId('2026-12-25', 'memberB', 'care.goal', 'g1'),
      grantId('2026-12-25', 'memberA', 'care.checkin', 'g1'), grantId('2026-12-25', 'memberA', 'care.goal', 'g2'),
      grantId('ever', 'raft', 'milestone.set', 'g1'), pairDocId('pair.play', 'g1'), pairDocId('pair.day', 'g1'),
    ];
    expect(new Set([base, ...others]).size).toBe(8);
    expect(dayOfGrantId(base)).toBe('2026-12-25');
    expect(dayOfGrantId(others[4]!)).toBe('ever');
    expect(dayOfTallyId(tallyId('raft', '2026-12-25'))).toBe('2026-12-25');
    expect(h53('otter')).toBe(h53('otter'));
  });
  it('fit document names whatever they are made of', () => {
    for (const id of [grantId('2026-12-25', 'möbius/member id'.repeat(6), 'care.goal', '…'), tallyId('a.b c', '2026-12-25')]) {
      expect(id).toMatch(/^[A-Za-z0-9._-]{1,80}$/);
    }
  });
});

describe('unlocks', () => {
  const ladder = [{ id: 'x', level: 3, day: 2 }];
  it('opens by level, by day, and by level when both are met', () => {
    expect(evaluateUnlocks(2, 1, undefined, ladder)).toEqual([]);
    expect(evaluateUnlocks(3, 0, undefined, ladder)).toEqual([{ id: 'x', by: 'level' }]);
    expect(evaluateUnlocks(1, 2, undefined, ladder)).toEqual([{ id: 'x', by: 'day' }]);
    expect(evaluateUnlocks(3, 2, undefined, ladder)).toEqual([{ id: 'x', by: 'level' }]);
  });
  it('stays open once latched, whatever the config says later', () => {
    const latched = { o_x: { at: 1, by: 'day' as const } };
    expect(isOpen({ id: 'x', level: 90, day: 900 }, 1, 0, latched)).toBe(true);
    expect(evaluateUnlocks(99, 999, latched, ladder)).toEqual([]);
  });
  it('knows the next rung and when everything is open', () => {
    expect(nextUnlocks(1, 0, undefined).map((d) => d.id)).toEqual(['pet.shop.shells-1', 'pet.wardrobe']);
    expect(nextUnlocks(20, 0, undefined)).toEqual([]);
    expect(raftDayOf(0, 86_400_000 * 2 - 1)).toBe(1);
  });
  it('never gates a tool or a game, and every rung has words', () => {
    for (const def of UNLOCKS) {
      expect(NEVER_GATED).not.toContain(def.id);
      expect(NEVER_GATED_PREFIXES.some((p) => def.id.startsWith(p))).toBe(false);
      expect([def.id, def.title !== '' && def.line !== '']).toEqual([def.id, true]);
    }
    for (const [alias, id] of Object.entries(UNLOCK_ALIASES)) {
      expect(canonicalUnlock(alias)).toBe(id);
      expect(UNLOCKS.some((def) => def.id === id)).toBe(true);
    }
  });
});

describe('lanterns', () => {
  const lamp = (id: string, extra: Partial<Lantern> = {}): Lantern => ({ id, at: 0, by: 'a', ledgerId: id, ...extra });
  it('places the 100th, 101st and 200th', () => {
    expect([1, 100, 101, 200, 201].map(placeOf)).toEqual([
      { coast: 1, position: 1 }, { coast: 1, position: 100 }, { coast: 2, position: 1 }, { coast: 2, position: 100 }, { coast: 3, position: 1 },
    ]);
    expect(currentCoast(0)).toEqual({ coast: 1, inCoast: 0 });
    expect(currentCoast(100)).toEqual({ coast: 1, inCoast: 100 });
    expect(currentCoast(101)).toEqual({ coast: 2, inCoast: 1 });
  });
  it('skips lanterns that were taken back', () => {
    expect(numbered([lamp('c'), lamp('a'), lamp('b', { undone: true })]).map((l) => [l.id, l.n])).toEqual([['a', 1], ['c', 2]]);
  });
  it('names coasts, and repeats only after 144', () => {
    expect(coastName(1)).toBe('the Lantern Coast');
    expect(coastName(2)).toBe(`${COAST_FIRST[0]} ${COAST_SECOND[0]}`);
    expect(coastName(13)).toBe(`${COAST_FIRST[11]} ${COAST_SECOND[0]}`);
    expect(coastName(14)).toBe(`${COAST_FIRST[0]} ${COAST_SECOND[1]}`);
    expect(coastName(146)).toBe(coastName(2));
    expect(new Set(Array.from({ length: 144 }, (_, i) => coastName(i + 2))).size).toBe(144);
  });
  it('has a waypoint on every tenth, and tidies dedications', () => {
    expect([9, 10, 100].map(waypointAt)).toEqual([null, WAYPOINTS[0], WAYPOINTS[9]]);
    expect(cleanLine('  for   the\nrain ')).toBe('for the rain');
    expect(cleanLine('   ')).toBeUndefined();
    expect(cleanLine('x'.repeat(200))).toHaveLength(LANTERN.lineMax);
  });
});

describe('config', () => {
  it('has whole budgets', () => {
    for (const def of Object.values(REWARDS)) expect(BUCKETS[def.bucket] % def.shells).toBe(0);
    for (const def of Object.values(ONE_OFFS)) for (const n of [def.shells, def.pearls, def.bondXp]) expect(Number.isInteger(n) && n >= 0).toBe(true);
    for (const [alias, key] of Object.entries(KEY_ALIASES)) {
      expect(ONE_OFFS[key]).toBeDefined();
      expect(ONE_OFFS[alias]).toBeUndefined();
    }
  });
  it('has a ladder that climbs by level and by day', () => {
    UNLOCK_RULES.slice(1).forEach((rule, i) => {
      expect(rule.level).toBeGreaterThan(UNLOCK_RULES[i]!.level);
      expect(rule.day).toBeGreaterThan(UNLOCK_RULES[i]!.day);
    });
    expect(new Set(UNLOCKS.map((d) => d.id)).size).toBe(UNLOCKS.length);
    BANDS.slice(1).forEach((band, i) => expect(band.from).toBeGreaterThan(BANDS[i]!.from));
  });
  it('checks catalogs against the price bands', () => {
    for (const band of Object.values(PRICE_BANDS)) expect(band.min).toBeLessThanOrEqual(band.max);
    expect(lintCatalog([{ itemRef: 'a:1', band: 'shells.small', amount: 30 }])).toEqual([]);
    expect(lintCatalog([{ itemRef: 'a:1', band: 'shells.small', amount: 90 }, { itemRef: 'a:2', band: 'nope' as never, amount: 1 }])).toHaveLength(2);
  });
});

describe('copy', () => {
  it('passes the voice rules', () => {
    expect(lintStrings(STRINGS)).toEqual([]);
  });
  it('has all the content the spec asks for, with no line twice', () => {
    expect(Object.keys(FIXED_LINES)).toHaveLength(7);
    expect(LINE_POOL).toHaveLength(30);
    expect(Object.keys(BAND_LINES)).toHaveLength(10);
    expect([COAST_FIRST.length, COAST_SECOND.length, WAYPOINTS.length, PLACEHOLDERS.length]).toEqual([12, 12, 10, 12]);
    const lines = [...Object.values(FIXED_LINES), ...LINE_POOL, ...Object.values(BAND_LINES), ...PLACEHOLDERS];
    expect(new Set(lines).size).toBe(lines.length);
  });
});
