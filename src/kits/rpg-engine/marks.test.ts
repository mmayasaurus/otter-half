import { expect, it, vi } from 'vitest';
import { buildIndex, FOREVER, legalActions, MARKS, resolveRound, spliceOf, type BattleState, type CallingId, type Knot, type KnotPattern, type MarkId } from './index';
import { makeKnots } from './battle/foes';
import { makeCtx } from './battle/state';
import { hasOp, marksLeft } from './battle/legal';
import { fixtures } from './fixtures';
import { act, at, CALLINGS, fight, guard, index, ofKind, PAIRS, partyOf, play, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const cashSkill = (c: CallingId): string => index.calling(c).loadoutPriority[2]!;
const marked = (s: BattleState, uid: string, id: MarkId, by: string, turns = 2): BattleState =>
  tweak(s, (x) => void at(x, uid).marks.push({ id, turns, by }));

it('every mark is left by two Callings and cashed by two others; no Calling cashes its own', () => {
  for (const mark of MARKS) {
    const by = CALLINGS.filter((c) => index.calling(c).applies.includes(mark));
    const cash = CALLINGS.filter((c) => index.calling(c).cashes.includes(mark));
    expect([by.length, cash.length]).toEqual([2, 2]);
    expect(by.some((c) => cash.includes(c))).toBe(false);
  }
  for (const [a, b] of PAIRS) {
    if (a === b) continue;
    const links = (x: CallingId, y: CallingId): boolean => index.calling(x).applies.some((m) => index.calling(y).cashes.includes(m));
    expect(links(a, b) || links(b, a), a + b).toBe(true);
  }
});

it('one partner sets up and the other cashes in the same round, whichever seat they sit in', () => {
  for (const pair of [['breakwater', 'whipcord'], ['whipcord', 'breakwater']] as const) {
    const s = fight(['fx-heap'], { pair });
    const [first, second] = pair[0] === 'breakwater' ? ['a', 'b'] : ['b', 'a'];
    const { events, state } = resolveRound(s, { [first!]: act('fx-douse', 'f0'), [second!]: act('fx-wring', 'f0') }, index, 'seed');
    expect(ofKind(events, 'hit').find((e) => e.src === second)).toMatchObject({ cashed: 'soaked' });
    expect(state.tether).toBe(1);
  }
});

it('mirror pairs cash one mark of the partner for half the bonus, and only the partner’s', () => {
  for (const c of CALLINGS) {
    const base = fight(['fx-grudge'], { pair: [c, c], level: 20 });
    const own = index.calling(c).applies[0];
    const theirs = marked(base, 'f0', own, 'a');
    const plain = ofKind(play(base, guard('a'), act(cashSkill(c), 'f0')).events, 'hit').find((e) => e.src === 'b')!;
    const out = play(theirs, guard('a'), act(cashSkill(c), 'f0'));
    const cashed = ofKind(out.events, 'hit').find((e) => e.src === 'b')!;
    expect(cashed.cashed).toBe(own);
    expect(cashed.amount).toBe(Math.floor((plain.amount * 125) / 100));
    expect(out.state.tether).toBe(1);
    const mine = play(marked(base, 'f0', own, 'b'), guard('a'), act(cashSkill(c), 'f0'));
    expect(ofKind(mine.events, 'hit').find((e) => e.src === 'b')!.cashed).toBeUndefined();
  }
});

it('one action cashes one mark on a target, in effect order, and says so once', () => {
  let s = fight(['fx-grudge', 'fx-heap']);
  s = marked(marked(s, 'f0', 'lit', 'a'), 'f0', 'soaked', 'a');
  const { events, state } = play(s, guard('a'), act('fx-wring', 'f0'));
  expect(ofKind(events, 'mark').filter((e) => e.op === 'cash').map((e) => e.id)).toEqual(['soaked']);
  expect(at(state, 'f0').marks.map((m) => m.id)).toEqual(['lit']);
  expect(ofKind(events, 'tether')).toEqual([{ t: 'tether', delta: 1, why: 'cash' }]);
});

it('a mark by the weather cashes without Tether; my own mark earns none either', () => {
  for (const by of ['field', 'b']) {
    const { events, state } = play(marked(fight(['fx-heap']), 'f0', 'soaked', by), guard('a'), act('fx-wring', 'f0'));
    expect(ofKind(events, 'hit').some((e) => e.cashed === 'soaked')).toBe(true);
    expect(state.tether).toBe(0);
  }
});

it('marks count the round they start in, refresh, and stretch with mods, weather and conditions', () => {
  const s = fight(['fx-heap']);
  const one = play(s, act('fx-douse', 'f0'), guard('b')).state;
  expect(at(one, 'f0').marks).toEqual([{ id: 'soaked', turns: 1, by: 'a' }]);
  const two = play(one, guard('a'), guard('b'));
  expect(at(two.state, 'f0').marks).toEqual([]);
  expect(ofKind(two.events, 'mark')).toEqual([{ t: 'mark', dst: 'f0', id: 'soaked', op: 'fade' }]);
  const longer = fight(['fx-heap'], { mods: [[{ k: 'markTurns', mark: 'soaked', plus: 1 }, { k: 'markTurns', mark: 'any', plus: 4 }]] });
  expect(at(play(longer, act('fx-douse', 'f0'), guard('b')).state, 'f0').marks[0]!.turns).toBe(3);
  const shorter = fight(['fx-heap'], { conditions: ['fx-short-notes'] });
  expect(at(play(shorter, act('fx-douse', 'f0'), guard('b')).state, 'f0').marks).toEqual([]);
  const damp = fight(['fx-heap'], { conditions: ['fx-damp'] });
  let wet = play(damp, act('fx-douse', 'f0'), guard('b')).state;
  for (let i = 0; i < 4; i++) wet = play(wet, guard('a'), guard('b')).state;
  expect(at(wet, 'f0').marks).toEqual([{ id: 'soaked', turns: 2, by: 'a' }]);
  expect(FOREVER).toBe(99);
});

it('names all 36 Splices and links some of them inside', () => {
  const names = new Set(CALLINGS.flatMap((x) => CALLINGS.map((y) => spliceOf(x, y, index).name)));
  expect(names.size).toBe(36);
  expect(spliceOf('breakwater', 'whipcord', index).name).toBe('Seawall Whipping');
  const s = fight(['fx-grudge', 'fx-heap'], { tether: 3 });
  const { events, state } = resolveRound(s, {
    a: { use: 'splice', splice: 'open', targets: [] }, b: { use: 'splice', splice: 'finish', targets: ['f0'] },
  }, index, 'seed');
  expect(events.slice(1, 5).map((e) => e.t)).toEqual(['splice', 'tether', 'act', 'cover']);
  expect(ofKind(events, 'hit').filter((e) => e.src === 'b').map((e) => e.cashed)).toEqual(['soaked', 'soaked', 'soaked']);
  expect(state.tether).toBe(1);
  expect(state.flags).toContain('spliced:fx-breakwater-open-fx-whipcord-finish');
  expect(at(state, 'a').focus).toBe(2);
});

it('half a Splice falls back to the second choice and keeps the Tether', () => {
  const s = fight(['fx-heap'], { tether: 4 });
  const { events, state } = resolveRound(s, {
    a: { use: 'splice', splice: 'open', targets: [], orElse: { use: 'fx-douse', targets: ['f0'] } }, b: { use: 'splice', splice: 'open', targets: [] },
  }, index, 'seed');
  expect(ofKind(events, 'act').filter((e) => e.uid === 'a')).toEqual([{ t: 'act', uid: 'a', use: 'fx-douse', speed: 'steady', was: 'splice' }]);
  expect(ofKind(events, 'act').find((e) => e.uid === 'b')).toMatchObject({ use: 'guard', was: 'splice' });
  expect(state.tether).toBe(4);
});

const PATTERNS: KnotPattern[] = [
  ...([1, 2, 3, 4] as const).map((count): KnotPattern => ({ count, rounds: 2, every: 3, effectId: 'mv-commotion' })),
  { knots: [{ by: 'a', pick: 0 }, { by: 'b', pick: 0 }], rounds: 2, every: 3, effectId: 'mv-commotion' },
  { knots: [{ by: 'a', pick: 1 }, { by: 'b', pick: 1 }, { by: 'either', pick: 0 }], rounds: 2, every: 3, effectId: 'mv-commotion' },
  ...MARKS.map((need): KnotPattern => ({ knots: [{ by: 'a', need }, { by: 'b', need }, { by: 'either', need }], rounds: 1, every: 2, effectId: 'mv-commotion' })),
];

it('no pair is ever shown a Knot that the named hero cannot untie', () => {
  let shown = 0;
  for (const pair of PAIRS) {
    const pools = pair.map((c) => [...index.calling(c).loadoutPriority, ...(c === 'breakwater' ? ['fx-long-haul'] : c === 'whipcord' ? ['fx-loosen'] : [])]);
    // Every loadout of up to four out of what the Calling has, the empty one included.
    const loadouts = (pool: string[]): string[][] =>
      Array.from({ length: 1 << pool.length }, (_, bits) => pool.filter((_, i) => bits & (1 << i))).filter((l) => l.length <= 4);
    for (const a of loadouts(pools[0]!)) {
      for (const b of loadouts(pools[1]!)) {
        const base = fight([], { pair, skills: [a, b], snarl: 'fx-muddle', tuning: 'knottier' });
        const ctx = makeCtx(base, index, 'seed');
        for (const pattern of PATTERNS) {
          for (const knot of makeKnots(ctx, pattern, 's0')) {
            shown++;
            const owners = [['a', a], ['b', b]].filter(([seat]) => knot.by === 'either' || knot.by === seat).map(([, l]) => l as string[]);
            const can = owners.some((l) => l.some((id) => {
              const d = index.skill(id);
              return hasOp(d.effects, 'untie') || marksLeft(d).some((m) => knot.need === 'any' || knot.need === m);
            }));
            if (!can) throw new Error(`${pair.join('+')} [${a.join()}] [${b.join()}] cannot untie ${JSON.stringify(knot)}`);
          }
        }
      }
    }
  }
  expect(shown).toBeGreaterThan(10_000);
});

const showing = (o: Parameters<typeof fight>[1] = {}): BattleState => play(fight([], { snarl: 'fx-muddle', ...o }), guard('a'), guard('b')).state;

it('a wind-up shows, is undone by both, and costs the Snarl its action', () => {
  const s = showing();
  expect(s.windUp).toEqual({ foe: 's0', lands: 3, effectId: 'mv-commotion' });
  expect(s.knots.map((k) => [k.id, k.by, k.need])).toEqual([['s0r2k0', 'a', 'any'], ['s0r2k1', 'b', 'any']]);
  expect(s.nextWindAt).toBe(6);
  const out = play(s, act('fx-lean-in', 's0'), act('fx-twirl', 's0'));
  expect(ofKind(out.events, 'knot').map((e) => e.op)).toEqual(['untie', 'untie']);
  expect(ofKind(out.events, 'stagger')).toHaveLength(1);
  expect(ofKind(out.events, 'act').some((e) => e.uid === 's0')).toBe(false);
  expect(out.state.windUp).toBeUndefined();
  expect(out.state.knots).toEqual([]);
  expect(out.state.tether).toBe(1);
  // Swift moves got in first, so this round's action was the one it lost.
  expect(ofKind(play(out.state, guard('a'), guard('b')).events, 'act').some((e) => e.uid === 's0')).toBe(true);
});

it('left alone, the wind-up lands Slow in its last round and the rhythm goes on', () => {
  const second = play(showing(), guard('a'), guard('b'));
  expect(ofKind(second.events, 'act').find((e) => e.uid === 's0')!.use).toBe('mv-fuss');
  const third = play(second.state, guard('a'), guard('b'));
  expect(ofKind(third.events, 'act').at(-1)).toMatchObject({ uid: 's0', use: 'mv-commotion', speed: 'slow' });
  expect(third.state.windUp).toBeUndefined();
  let s = third.state;
  while (s.round < 6) s = play(s, guard('a'), guard('b')).state;
  expect(s.windUp?.lands).toBe(7);
});

it('Knots pass to the one still standing, and retie when a pattern asks for one round', () => {
  const down = play(tweak(showing(), (x) => void (at(x, 'a').hp = 1)), act('basic', 's0'), guard('b'), 'seed');
  if (at(down.state, 'a').frazzled) expect(down.state.knots.map((k) => k.by)).toEqual(['either', 'b']);
  const s = tweak(showing(), (x) => void x.flags.push('same-round'));
  const out = play(s, act('fx-lean-in', 's0'), guard('b'));
  expect(ofKind(out.events, 'knot').map((e) => e.op)).toEqual(['untie', 'retie']);
  expect(out.state.knots.every((k) => !k.untied)).toBe(true);
});

it('while one hero sits, every Knot asks for something the other can do', () => {
  // Only the Breakwater leaves Soaked here; the Whipcord is the one still up.
  const either: KnotPattern = { knots: [{ by: 'either', pick: 0 }, { by: 'either', need: 'soaked' }], rounds: 3, every: 4, effectId: 'mv-commotion' };
  const down = tweak(fight([], { snarl: 'fx-muddle' }), (x) => void Object.assign(at(x, 'a'), { frazzled: true, hp: 0 }));
  const shown = makeKnots(makeCtx(down, index, 'seed'), either, 's0');
  expect(shown.map((k) => [k.by, k.need])).toEqual([['either', 'dizzy'], ['either', 'any']]);

  // The same, with the sitting down after the Knots have shown.
  const chapter = structuredClone(fixtures.chapter);
  chapter.snarls![0]!.phases[0]!.knots = either;
  const c = buildIndex(fixtures.core, [chapter]);
  const s = tweak(play(fight([], { snarl: 'fx-muddle' }, c), guard('a'), guard('b'), 'seed', c).state, (x) => {
    at(x, 'a').hp = 2; // the Snarl goes for whoever has more
    at(x, 'b').hp = 1;
    x.knots.push({ id: 'spare', need: 'soaked', by: 'a', untied: true, src: 's0' });
  });
  expect(s.knots.map((k) => k.need)).toEqual(['soaked', 'soaked', 'soaked']);
  const out = play(s, act('basic', 's0'), guard('b'), 'seed', c).state;
  expect(at(out, 'a').frazzled).toBe(true);
  // One that is undone already passes on as well: with `sameRound` it could tie itself again.
  expect(out.knots.map((k) => [k.by, k.need])).toEqual([['either', 'any'], ['either', 'any'], ['either', 'any']]);
});

it('knottier tuning adds one Knot, never to a bare pattern', () => {
  expect(showing({ tuning: 'knottier' }).knots).toHaveLength(3);
  const ctx = makeCtx(fight([], { snarl: 'fx-muddle', tuning: 'knottier' }), index, 'seed');
  expect(makeKnots(ctx, { rounds: 1, every: 2, effectId: 'mv-commotion' }, 's0')).toEqual<Knot[]>([]);
});

it('a delay buys the wind-up one round, once', () => {
  const c = { ...index, get: ((kind: string, id: string) => (id === 'fx-loosen' && kind === 'skill' ? { ...index.skill(id), effects: [{ op: 'delay', rounds: 1 }] } : index.get(kind as 'skill', id))) as typeof index.get };
  const s = showing({ skills: [undefined, ['fx-loosen']] });
  const first = resolveRound(s, { a: guard('a'), b: act('fx-loosen', 's0') }, c, 'seed').state;
  expect(first.windUp).toMatchObject({ lands: 4, delayed: true });
  const second = resolveRound(first, { a: guard('a'), b: act('fx-loosen', 's0') }, c, 'seed');
  expect(second.state.windUp!.lands).toBe(4);
  expect(ofKind(second.events, 'act').find((e) => e.uid === 's0')!.use).toBe('mv-fuss');
  // In the landing round itself it still works, and the Snarl acts as usual instead.
  const late = play(s, guard('a'), guard('b')).state;
  const landing = resolveRound(late, { a: guard('a'), b: act('fx-loosen', 's0') }, c, 'seed');
  expect(landing.state.windUp!.lands).toBe(4);
  expect(ofKind(landing.events, 'act').find((e) => e.uid === 's0')!.use).toBe('mv-fuss');
});

it('settling the Snarl settles its company, Knots and all; phases move on in between', () => {
  const s = tweak(showing({ pair: ['breakwater', 'whipcord'] }), (x) => void (at(x, 's0').hp = 1));
  const helped = tweak(fight(['fx-thread'], { snarl: 'fx-muddle' }), (x) => void (at(x, 's0').hp = 1));
  const out = play(helped, act('basic', 's0'), guard('b'));
  expect(ofKind(out.events, 'settle').map((e) => e.uid)).toEqual(['s0', 'f0']);
  expect(out.events.at(-1)).toEqual({ t: 'end', outcome: 'settled' });
  expect(play(s, act('basic', 's0'), guard('b')).state.knots).toEqual([]);
  const half = tweak(fight([], { snarl: 'fx-muddle' }), (x) => void (at(x, 's0').hp = Math.floor(at(x, 's0').maxHp / 2)));
  const next = play(half, guard('a'), guard('b'));
  expect(next.state.phase).toBe(1);
  expect(ofKind(next.events, 'say')).toEqual([{ t: 'say', uid: 's0', lineId: 'say-second' }]);
  expect(next.state.windUp).toBeDefined();
  expect(next.state.knots.map((k) => k.need)).toEqual(['soaked', 'dizzy']);
  expect(partyOf('rigger', 'rigger').heroes).toHaveLength(2);
  expect(legalActions(next.state, 'a', index)).toHaveLength(9);
});
