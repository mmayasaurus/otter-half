import { describe, expect, it } from 'vitest';
import type { OtterStage, Traits } from '@/kits/pet-otter-kit';
import type { Discovery, VoyageStory } from '@/kits/pet-world-kit';
import type { CrewSeat, DockDoc, ReplyView, VoyageDoc } from '../types';
import {
  allowedLengths, bestAffordable, defaultLength, isVoyageId, makeVoyageId, monthsLeft, planBoarding, prevMonth, replyId, returnsAtFor, voyageColl,
} from './boarding';
import { LENGTH_ORDER, VOYAGE } from './config';
import { careWhileAboard, claimPearlDay, planLoot, rewardRow, sideEarned, sideGift } from './loot';
import type { LootInput } from './loot';
import { crewIds, isJoint, legOf, myStep, phaseOf, progressOf, routePosition } from './phase';
import { currentPair, dominantTrait, postcardLines, postcardMeta, repliesView, revealDecision, standInReply } from './reveal';

const T0 = Date.UTC(2026, 6, 31, 23, 59, 0);
const MIN = 60_000;
const story: VoyageStory = {
  v: 1, skeletonId: 'sk', beats: ['One.', 'Two.', 'Three.'], beatKinds: ['open', 'discovery', 'home'], lineIds: [], discoveryId: 'd1',
  isRevisit: false, sideFinds: ['s1'], blanks: [], flags: {},
};
const seat = (over: Partial<CrewSeat> = {}): CrewSeat => ({ role: 'paddling', how: 'launch', joinedAt: T0, cost: 10, care: 0, paidAt: T0, ...over });
const voyage = (over: Partial<VoyageDoc> = {}): VoyageDoc => ({
  v: 1, destinationId: 'tall-green', length: 'paddle', departedAt: T0, returnsAt: T0 + 90 * MIN, launchedBy: 'a',
  sky: { season: 'longlight', tide: 'mid', timeOfDay: 'day' }, crew: { a: seat() }, ...over,
});
const dockWith = (berths: DockDoc['berths']): DockDoc => ({ v: 1, berths });
const berth = { voyageId: '2026-07.x', destinationId: 'tall-green', length: 'paddle' as const, departedAt: T0, returnsAt: T0 + 90 * MIN };

describe('boarding', () => {
  const launch = { kind: 'launch', destinationId: 'tall-green', length: 'paddle', packed: 'reed-whistle' } as const;

  it('launches from a free berth', () => {
    const p = planBoarding(undefined, undefined, 'b', 'a', launch, T0);
    expect(p).toMatchObject({ kind: 'new', berth: { returnsAt: T0 + 90 * MIN }, seat: { how: 'launch', role: 'paddling', cost: 10, care: 0, packed: 'reed-whistle' } });
    expect(p.kind === 'new' && p.seat.paidAt).toBeUndefined();
  });
  it('refuses while my otter is out, and frees the berth at the minute of return', () => {
    const dock = dockWith({ b: berth });
    expect(planBoarding(dock, undefined, 'b', 'a', launch, T0 + MIN)).toEqual({ kind: 'blocked', why: 'away' });
    expect(planBoarding(dock, undefined, 'b', 'a', launch, berth.returnsAt).kind).toBe('new');
  });
  it('merges two launches for the same place and length inside 90 seconds', () => {
    const dock = dockWith({ a: berth });
    expect(planBoarding(dock, voyage(), 'b', 'a', launch, T0 + 90_000)).toMatchObject({ kind: 'join', berth: { voyageId: '2026-07.x' }, seat: { how: 'merge', cost: 10 } });
    expect(planBoarding(dock, voyage(), 'b', 'a', launch, T0 + 90_001).kind).toBe('new');
    expect(planBoarding(dock, voyage(), 'b', 'a', { ...launch, destinationId: 'cove-edge' }, T0 + 1).kind).toBe('new');
    expect(planBoarding(dock, voyage(), 'b', 'a', { ...launch, length: 'drift' }, T0 + 1).kind).toBe('new');
  });
  it('hops aboard at full price and rides along for free, keeping the return time', () => {
    const at = T0 + 80 * MIN;
    expect(planBoarding(undefined, voyage(), 'b', 'a', { kind: 'hop', voyageId: 'v', packed: 'p' }, at)).toMatchObject({ kind: 'join', berth: { returnsAt: berth.returnsAt }, seat: { how: 'hop', cost: 10, packed: 'p' } });
    const ride = planBoarding(undefined, voyage(), 'b', 'a', { kind: 'ride', voyageId: 'v' }, at);
    expect(ride).toMatchObject({ kind: 'join', seat: { how: 'ride', role: 'riding', cost: 0 } });
  });
  it('says gone when the boat is back, opened, missing, or I am on it', () => {
    const gone = { kind: 'blocked', why: 'gone' };
    for (const kind of ['hop', 'ride'] as const) {
      expect(planBoarding(undefined, voyage(), 'b', 'a', { kind, voyageId: 'v' }, berth.returnsAt)).toEqual(gone);
      expect(planBoarding(undefined, voyage({ story }), 'b', 'a', { kind, voyageId: 'v' }, T0)).toEqual(gone);
      expect(planBoarding(undefined, undefined, 'b', 'a', { kind, voyageId: 'v' }, T0)).toEqual(gone);
      expect(planBoarding(undefined, voyage(), 'a', 'b', { kind, voyageId: 'v' }, T0)).toEqual(gone);
    }
  });
  it('gates lengths by stage', () => {
    const by = (s: OtterStage): number => allowedLengths(['long', 'paddle', 'drift'], s).length;
    expect((['fluff', 'paddler', 'pocketer', 'forager', 'raftmate', 'keystone'] as const).map(by)).toEqual([1, 2, 2, 3, 3, 3]);
    expect(allowedLengths(['drift', 'long'], 'fluff')).toEqual([]);
    expect(allowedLengths(['paddle', 'drift'], 'keystone')).toEqual(['paddle', 'drift']);
  });
  it('suggests the longest length I can pay for', () => {
    expect(defaultLength(LENGTH_ORDER, 25)).toBe('drift');
    expect(defaultLength(LENGTH_ORDER, 3)).toBe('paddle');
    expect(bestAffordable(9)).toBeNull();
    expect(bestAffordable(30)).toBe('long');
  });
  it('names collections and replies', () => {
    const id = makeVoyageId(T0, 'abc');
    expect(id).toBe('2026-07.abc');
    expect(voyageColl(id)).toBe('pet-voyages.voyages.2026-07');
    expect([isVoyageId(id), isVoyageId('nope'), isVoyageId('2026-13.a')]).toEqual([true, false, false]);
    expect(prevMonth('2026-01')).toBe('2025-12');
    expect(replyId(id, 'm1')).toBe('2026-07.abc.m1');
    expect(replyId(id, 'm'.repeat(90))).toBe(`2026-07.abc.${'m'.repeat(16)}`);
  });
  it('offers earlier months until the Raft itself is behind us', () => {
    const born = Date.UTC(2026, 4, 9);
    expect(monthsLeft(['2026-07', '2026-06'], {}, born)).toBe(true);
    expect(monthsLeft(['2026-07', '2026-06', '2026-05'], { '2026-05': 1 }, born)).toBe(true);
    expect(monthsLeft(['2026-05', '2026-04'], { '2026-05': 1 }, born)).toBe(false); // a new Raft has nothing earlier
    expect(monthsLeft(['2026-05', '2026-04'], { '2026-04': 1 }, born)).toBe(true);
    expect(monthsLeft(['2026-07', '2026-06'], {}, undefined)).toBe(true);
  });
  it('shortens trips only in fast mode', () => {
    expect(returnsAtFor('paddle', T0, VOYAGE.fastDivisor) - T0).toBe(9_000);
    expect(returnsAtFor('long', T0) - T0).toBe(600 * MIN);
  });
});

describe('phases', () => {
  const back = T0 + 90 * MIN;
  it('walks away, ashore, asking, open', () => {
    expect(phaseOf(voyage(), back - 1)).toBe('away');
    expect(phaseOf(voyage(), back)).toBe('ashore');
    expect(phaseOf(voyage({ story }), back)).toBe('asking');
    expect(phaseOf(voyage({ story, reveal: { at: back, by: 'a', mode: 'solo' } }), back)).toBe('open');
  });
  it('knows my own step', () => {
    const v = voyage({ story });
    expect(myStep(voyage(), { unpacked: false, replied: false }, back)).toBe('homecoming');
    expect(myStep(v, { unpacked: false, replied: false }, back)).toBe('homecoming');
    expect(myStep(v, { unpacked: true, replied: false }, back)).toBe('question');
    expect(myStep(v, { unpacked: true, replied: true }, back)).toBe('waiting');
    expect(myStep({ ...v, reveal: { at: 1, by: 'b', mode: 'both' } }, { unpacked: true, replied: true }, back)).toBe('reveal');
  });
  it('lists the crew launcher first and knows a joint voyage', () => {
    const two = voyage({ launchedBy: 'b', crew: { a: seat({ how: 'hop', joinedAt: T0 + 5 }), b: seat() } });
    expect(crewIds(two)).toEqual(['b', 'a']);
    expect(isJoint(two)).toBe(true);
    expect(isJoint(voyage({ crew: { a: seat(), b: seat({ role: 'riding', cost: 0, paidAt: undefined }) } }))).toBe(false);
    expect(isJoint(voyage({ crew: { a: seat(), b: seat({ paidAt: undefined }) } }))).toBe(false);
    expect(isJoint(voyage())).toBe(false);
  });
  it('places the boat', () => {
    expect(routePosition(0)).toEqual({ at: 0, heading: 'out' });
    expect(routePosition(0.45)).toEqual({ at: 1, heading: 'parked' });
    expect(routePosition(0.5)).toEqual({ at: 1, heading: 'parked' });
    expect(routePosition(0.55).heading).toBe('parked');
    expect(routePosition(1)).toEqual({ at: 0, heading: 'home' });
    expect(progressOf(voyage(), T0 + 45 * MIN)).toBe(0.5);
    expect([0, 0.4, 0.9].map(legOf)).toEqual(['outbound', 'exploring', 'homebound']);
  });
});

describe('loot', () => {
  const input = (over: Partial<LootInput> = {}): LootInput => ({
    id: 'v', voyage: voyage(), story, destination: { discoveries: ['d1', 'd2', 'd3'] }, discovery: { id: 'd1', factId: 'f1' },
    keepsakeOf: (d) => (d === 'd2' ? 'k2' : d === 'd3' ? 's1' : undefined), voyageKeepsakes: ['s1', 'k9'], knownFacts: [], day: '2026-08-01',
    pickUnowned: (pool) => pool[0] ?? null, ...over,
  });
  it('pays by length, and more for two paddles', () => {
    expect(LENGTH_ORDER.map((l) => rewardRow(l, false))).toEqual([{ shells: 10, xp: 5, pearls: 0 }, { shells: 20, xp: 10, pearls: 0 }, { shells: 35, xp: 15, pearls: 0 }]);
    expect(rewardRow('drift', true)).toEqual({ shells: 20, xp: 15, pearls: 1 });
  });
  it('tells solo, a paddler with a rider, and joint apart', () => {
    expect(planLoot(input())).toMatchObject({ joint: false, keepsakeOwner: 'a', xp: 5 });
    const rider = seat({ role: 'riding', cost: 0, paidAt: undefined });
    expect(planLoot(input({ voyage: voyage({ crew: { a: seat(), b: rider } }) }))).toMatchObject({ joint: false, keepsakeOwner: 'raft', xp: 5 });
    expect(planLoot(input({ voyage: voyage({ crew: { a: seat(), b: seat() } }) }))).toMatchObject({ joint: true, keepsakeOwner: 'raft', xp: 10 });
  });
  it('falls through to other keepsakes, then to nothing', () => {
    expect(planLoot(input({ story: { ...story, keepsakeItemId: 'k1' } })).keepsakeItemId).toBe('k1');
    const without = (...gone: string[]): string | null =>
      planLoot(input({ pickUnowned: (pool) => pool.find((id) => !gone.includes(id)) ?? null })).keepsakeItemId;
    expect(without()).toBe('k2');
    expect(without('k2')).toBe('k9'); // s1 is already a side find of this story
    expect(without('k2', 'k9')).toBeNull();
  });
  it('unlocks a fact once, and knows a revisit', () => {
    expect(planLoot(input())).toMatchObject({ factId: 'f1', discoveryIsNew: true, day: '2026-08-01' });
    expect(planLoot(input({ knownFacts: ['f1'], story: { ...story, isRevisit: true } }))).toMatchObject({ factId: null, discoveryIsNew: false });
  });
  it('earns side finds from combined care, up to three', () => {
    const withCare = (a: number, b: number): VoyageDoc => voyage({ crew: { a: seat({ care: a }), b: seat({ care: b }) } });
    expect([sideEarned(withCare(0, 0)), sideEarned(withCare(1, 1)), sideEarned(withCare(3, 2))]).toEqual([0, 2, 3]);
  });
  it('turns a find without a new item into Shells', () => {
    expect(sideGift(story, 0, () => false)).toEqual({ itemId: 's1' });
    expect(sideGift(story, 0, () => true)).toEqual({ shells: VOYAGE.sideFindShells });
    expect(sideGift(story, 2, () => false)).toEqual({ shells: VOYAGE.sideFindShells });
  });
  it('gives one Pearl a day, to the first voyage that asks, however often it asks', () => {
    const first = claimPearlDay(undefined, '2026-08-01', 'v1');
    expect(first).toEqual({ '2026-08-01': 'v1' });
    expect(claimPearlDay(first!, '2026-08-01', 'v1')).toEqual(first);
    expect(claimPearlDay(first!, '2026-08-01', 'v2')).toBeNull();
    const many = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`2026-07-${10 + i}`, 'x']));
    const next = claimPearlDay(many, '2026-08-01', 'v1')!;
    expect(Object.keys(next)).toHaveLength(VOYAGE.pearlDaysKept);
    expect(next['2026-07-10']).toBeUndefined();
  });
  it('counts care only while aboard', () => {
    expect(careWhileAboard([T0, T0 + 1, T0 + 9, T0 + 10], T0, T0 + 9)).toBe(2);
    expect(careWhileAboard([1, 2, 3, 4, 5], 0, 9)).toBe(3);
  });
});

describe('replies', () => {
  const even: Traits = { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 };
  const discovery: Discovery = {
    id: 'd1', destinationId: 'tall-green', title: 'A Thing', inText: 'the thing', kind: 'object', rarity: 'common', text: 'T', question: 'Q?',
    otterOpinion: 'likes',
    replies: [{ id: 'a', text: 'A', traits: { tenderness: 2 } }, { id: 'b', text: 'B', traits: { mischief: 2 } }, { id: 'c', text: 'C', traits: { wonder: 2 } }],
  };
  const both = voyage({ story, crew: { a: seat(), b: seat() } });
  const from = (memberId: string, id: string | undefined, createdAt = T0): ReplyView => ({ memberId, createdAt, locked: id === undefined, ...(id ? { replyId: id, line: 'x' } : {}) });
  const guess = (): { replyId: string; line: string } => ({ replyId: 'b', line: 'snacks' });

  it('opens at once alone', () => {
    expect(revealDecision(voyage({ story }), [from('a', 'a')], 'a', T0, guess)).toEqual({ mode: 'solo' });
    expect(revealDecision(voyage({ story }), [], 'a', T0, guess)).toBeNull();
  });
  it('opens two replies together, never while one is locked', () => {
    expect(revealDecision(both, [from('a', 'a'), from('b', 'a')], 'a', T0, guess)).toEqual({ mode: 'both', pair: 'match' });
    expect(revealDecision(both, [from('a', 'a'), from('b', 'c')], 'b', T0, guess)).toEqual({ mode: 'both', pair: 'contrast' });
    expect(revealDecision(both, [from('a', 'a'), from('b', undefined)], 'a', T0 + 1e12, guess)).toBeNull();
  });
  it('stands in for the other one after a day, and never for its own member', () => {
    const day = VOYAGE.replyWindowMs;
    expect(revealDecision(both, [from('a', 'a')], 'a', T0 + day - 1, guess)).toBeNull();
    expect(revealDecision(both, [from('a', 'a')], 'a', T0 + day, guess)).toEqual({ mode: 'standin', pair: 'contrast', standIns: { b: guess() } });
    expect(revealDecision(both, [from('a', undefined)], 'b', T0 + day * 9, guess)).toBeNull();
    expect(revealDecision(both, [], 'a', T0 + day * 9, guess)).toBeNull();
    expect(revealDecision({ ...both, fast: true }, [from('a', 'b')], 'a', T0 + 144_000, guess)).toMatchObject({ mode: 'standin', pair: 'match' });
  });
  it('never decides twice, before the story, or for an onlooker', () => {
    const done = { ...both, reveal: { at: T0, by: 'a', mode: 'both' as const } };
    const rs = [from('a', 'a'), from('b', 'b')];
    expect(revealDecision(done, rs, 'a', T0, guess)).toBeNull();
    expect(revealDecision({ ...both, story: undefined }, rs, 'a', T0, guess)).toBeNull();
    expect(revealDecision(voyage({ story }), [from('a', 'a')], 'z', T0, guess)).toBeNull();
  });
  it('lets a late reply replace the stand-in in the pair', () => {
    const v = { ...both, reveal: { at: T0, by: 'a', mode: 'standin' as const, pair: 'contrast' as const, standIns: { b: guess() } } };
    expect(currentPair(v, [from('a', 'a')])).toBe('contrast');
    expect(currentPair(v, [from('a', 'a'), from('b', 'a')])).toBe('match');
    expect(currentPair(voyage({ story }), [from('a', 'a')])).toBeUndefined();
  });
  it('answers in character, the same way every time', () => {
    expect(standInReply(discovery, { ...even, mischief: 80 }, 's').replyId).toBe('b');
    expect(standInReply(discovery, { ...even, tenderness: 70 }, 's').replyId).toBe('a');
    expect(standInReply(discovery, even, 's')).toEqual(standInReply(discovery, even, 's'));
    expect([dominantTrait(even), dominantTrait({ ...even, stillness: 51 })]).toEqual(['pluck', 'stillness']);
  });

  const text = (id: string, answer: string): string => `${id}: ${answer}`;
  const card = (v: VoyageDoc, rs: ReplyView[]): Record<string, string> => postcardMeta('v', v, postcardLines(v, rs, text));
  const loot = { shells: 10, xp: 5, joint: true, day: '2026-08-01', keepsakeItemId: null, keepsakeOwner: 'raft', factId: null, discoveryIsNew: true };
  it('writes both lines on the postcard in eight keys', () => {
    const v = { ...both, loot, reveal: { at: T0, by: 'a', mode: 'both' as const } };
    expect(card(v, [from('a', 'a'), { ...from('b', 'b'), auto: true }])).toEqual({
      voyageId: 'v', discoveryId: 'd1', day: '2026-08-01', crew: 'a,b', 'line.a': 'a: x', 'by.a': 'self', 'line.b': 'b: x', 'by.b': 'auto',
    });
    expect(card(v, [{ ...from('a', 'a'), line: 'y'.repeat(300) }, from('b', 'b')])['line.a']).toHaveLength(140);
  });
  it('keeps a sealed line off the shared postcard until both are open', () => {
    const v = { ...both, loot, reveal: { at: T0, by: 'a', mode: 'standin' as const, standIns: { b: guess() } } };
    const early = card(v, [from('a', 'a')]);
    expect(early).toEqual({ voyageId: 'v', discoveryId: 'd1', day: '2026-08-01', crew: 'a,b', 'line.b': 'b: snacks', 'by.b': 'standin' });
    expect(card(v, [from('a', undefined)])).toEqual(early);
    expect(card(v, [from('a', 'a'), from('b', 'c')])).toMatchObject({ 'by.a': 'self', 'by.b': 'self', 'line.b': 'b: x' });
    expect(postcardLines(both, [from('a', 'a'), from('b', 'c')], text)).toEqual([]);
  });

  it('shows each viewer only what is open to them', () => {
    const state = (v: VoyageDoc, rs: ReplyView[], me: string): string => repliesView(v, rs, me).state;
    const alone = voyage({ story });
    expect(state(alone, [], 'a')).toBe('ask');
    expect(state(alone, [from('a', 'a')], 'a')).toBe('open');
    expect(state(both, [], 'a')).toBe('ask');
    expect(state(both, [from('a', 'a')], 'a')).toBe('waiting');
    expect(state(both, [from('a', undefined)], 'b')).toBe('theirs-sealed');
    expect(state(both, [from('a', 'a'), from('b', undefined)], 'a')).toBe('waiting');
    expect(state(both, [from('a', 'a'), from('b', 'b')], 'a')).toBe('open');
    const stood = { ...both, reveal: { at: T0, by: 'a', mode: 'standin' as const, standIns: { b: guess() } } };
    expect(state(stood, [from('a', 'a')], 'a')).toBe('open-standin');
    expect(state(stood, [from('a', undefined)], 'b')).toBe('standin-for-me');
    const late = repliesView(stood, [from('a', 'a'), from('b', 'c')], 'b');
    expect([late.state, late.footnotes]).toEqual(['open', [{ memberId: 'b', ...guess() }]]);
    expect(state(alone, [], 'z')).toBe('outside-none');
    expect(state(alone, [from('a', 'a')], 'z')).toBe('outside-sealed');
    expect(state({ ...alone, reveal: { at: T0, by: 'a', mode: 'solo' } }, [from('a', 'a')], 'z')).toBe('open');
  });
});
