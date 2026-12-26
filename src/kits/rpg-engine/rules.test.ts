import { describe, expect, it, vi } from 'vitest';
import {
  buildIndex, foeIntents, isLegal, legalActions, logLine, resolveRound, withdraw, type ActionOption, type BattleState, type ContentIndex, type Effect, type Mod, type SkillDef, type StatusDef,
} from './index';
import { fixtures } from './fixtures';
import { act, at, fight, guard, index, ofKind, play, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

const option = (s: BattleState, uid: string, use: string): ActionOption => legalActions(s, uid, index).find((o) => o.use === use)!;
const status = (s: BattleState, uid: string, id: string, by = 'f0', turns = 2): BattleState =>
  tweak(s, (x) => {
    const charges = index.get<StatusDef>('status', id)?.charges;
    at(x, uid).statuses.push({ id, turns, stacks: 1, by, ...(charges !== undefined && { charges }) });
  });
/** The fixture index with one skill swapped for another set of effects. */
const withSkill = (id: string, change: Partial<SkillDef>): ContentIndex => {
  const core = { ...fixtures.core, skills: fixtures.core.skills.map((d) => (d.id === id ? { ...d, ...change } : d)) };
  return buildIndex(core, [fixtures.chapter]);
};
const doing = (effects: Effect[], change: Partial<SkillDef> = {}): ContentIndex => withSkill('fx-douse', { effects, ...change });
const down = (s: BattleState, uid: string): BattleState =>
  tweak(s, (x) => {
    at(x, uid).hp = 0;
    at(x, uid).frazzled = true;
    at(x, uid).focus = 0;
  });

describe('what is legal', () => {
  it('lists the tray in order, with reasons', () => {
    const s = fight(['fx-thread', 'fx-heap']);
    expect(legalActions(s, 'a', index).map((o) => [o.use, o.splice, o.disabled])).toEqual([
      ['basic', undefined, undefined], ['fx-douse', undefined, undefined], ['fx-lean-in', undefined, undefined], ['fx-big-heave', undefined, undefined],
      ['fx-in-between', undefined, undefined], ['guard', undefined, undefined], ['rally', undefined, 'no-target'], ['splice', 'open', 'tether'], ['splice', 'finish', 'tether'],
    ]);
    expect(option(s, 'a', 'basic').targetChoices).toEqual([['f0'], ['f1']]);
    expect(option(s, 'a', 'fx-in-between').targetChoices).toEqual([['b']]);
    const broke = tweak(s, (x) => void (at(x, 'a').focus = 0));
    expect(option(broke, 'a', 'fx-douse')).toMatchObject({ disabled: 'focus', targetChoices: [] });
    const alone = down(s, 'b');
    expect(option(alone, 'a', 'fx-in-between').disabled).toBe('partner-down');
    expect(option(alone, 'a', 'rally').targetChoices).toEqual([['b']]);
    expect(legalActions(alone, 'b', index).filter((o) => !o.disabled).map((o) => o.use)).toEqual(['guard']);
    expect(option(alone, 'b', 'basic').disabled).toBe('frazzled');
    expect(legalActions(s, 'nobody', index)).toEqual([]);
  });

  it('knows loops and holds', () => {
    let s = tweak(status(fight(['fx-thread', 'fx-heap']), 'a', 'in-a-loop'), (x) => void (at(x, 'a').mem.lastUse = 'fx-lean-in'));
    const open = (x: BattleState): string[] => legalActions(x, 'a', index).filter((o) => !o.disabled).map((o) => o.use);
    expect(open(s)).toEqual(['fx-lean-in', 'guard']);
    s = tweak(s, (x) => void (at(x, 'a').focus = 0));
    expect(open(s)).toEqual(['basic', 'guard']);
    const held = status(fight(['fx-limpet', 'fx-heap']), 'a', 'clung');
    expect(option(held, 'a', 'basic').targetChoices).toEqual([['f1']]);
    expect(option(status(fight(['fx-limpet']), 'a', 'clung'), 'a', 'basic').disabled).toBe('no-target');
  });

  it('isLegal is kind to targets that are gone, and strict about the rest', () => {
    const s = tweak(fight(['fx-thread', 'fx-heap']), (x) => {
      at(x, 'f0').hp = 0;
      at(x, 'f0').settled = true;
    });
    expect(isLegal(s, 'a', act('basic', 'f0'), index)).toBe(true);
    expect(isLegal(s, 'a', act('basic', 'b'), index)).toBe(false);
    expect(isLegal(s, 'a', act('fx-in-between'), index)).toBe(true);
    expect(isLegal(s, 'a', act('fx-wring', 'f1'), index)).toBe(false);
    expect(isLegal(s, 'b', { use: 'fx-twirl', targets: ['f1'], assistOf: 'm-b' }, index)).toBe(true);
    expect(isLegal(s, 'b', { use: 'fx-douse', targets: ['f1'], assistOf: 'm-b' }, index)).toBe(false);
    const out = play(s, act('basic', 'f0'), guard('b'));
    expect(ofKind(out.events, 'hit')[0]).toMatchObject({ src: 'a', dst: 'f1' });
  });

  it('pays at the start and gives nothing to spend this round', () => {
    const c = withSkill('fx-step-aside', { effects: [{ op: 'focus', amount: 2, to: 'party' }] });
    const s = tweak(fight(['fx-heap']), (x) => void (at(x, 'a').focus = 0));
    const { events, state } = resolveRound(s, { a: { ...act('fx-douse', 'f0'), orElse: { use: 'basic', targets: ['f0'] } }, b: act('fx-step-aside', 'b') }, c, 'seed');
    expect(ofKind(events, 'act').find((e) => e.uid === 'a')).toMatchObject({ use: 'basic', was: 'fx-douse' });
    expect(at(state, 'a').focus).toBe(3);
  });

  it('an assist costs nothing and teaches nothing', () => {
    const s = tweak(fight(['fx-rerun']), (x) => void (at(x, 'b').focus = 0));
    const { events, state } = play(s, guard('a'), { use: 'fx-twirl', targets: ['f0'], assistOf: 'm-b' });
    expect(ofKind(events, 'act').find((e) => e.uid === 'b')).toMatchObject({ use: 'fx-twirl', assist: true });
    expect(at(state, 'b').focus).toBe(1);
    expect(at(state, 'f0').mem.echoUse).toBeUndefined();
  });
});

describe('Guard, cover, redirect, decoy, side-step', () => {
  it('Guard halves every hit, gives Focus and runs onGuard mods', () => {
    const s = fight(['fx-thread'], { mods: [undefined, [{ k: 'onGuard', to: 'partner', effects: [{ op: 'cover', power: 1000, turns: 2 }] }]] });
    const plain = ofKind(play(s, act('fx-big-heave', 'f0'), act('basic', 'f0')).events, 'hit').find((e) => e.dst === 'a')!;
    const { events, state } = play(s, guard('a'), act('basic', 'f0'));
    const soft = ofKind(events, 'hit').find((e) => e.dst === 'a')!;
    expect(soft).toMatchObject({ amount: Math.floor(plain.amount / 2), note: 'guarded' });
    expect(at(state, 'a').focus).toBe(3);
    expect(at(state, 'a').mem.rested).toBe(true);
    const covered = play(s, act('basic', 'f0'), guard('b'));
    expect(logLine(ofKind(covered.events, 'hit').find((e) => e.dst === 'a')!, covered.state, index, { a: 'Alder' })).toMatch(/^Cover takes all \d+ of it for Alder\.$/);
    expect(ofKind(covered.events, 'cover')).toMatchObject([{ dst: 'a' }]);
    expect(ofKind(covered.events, 'hit').find((e) => e.dst === 'a')).toMatchObject({ covered: plain.amount });
    expect(at(covered.state, 'a').hp).toBe(at(s, 'a').maxHp);
  });

  it('cover is one pool: the larger one stays', () => {
    const c = doing([{ op: 'cover', power: 10, turns: 1, to: 'partner' }]);
    const s = tweak(fight(['fx-thread']), (x) => {
      at(x, 'b').cover = 500;
      at(x, 'b').coverTurns = 1;
    });
    const { events, state } = resolveRound(s, { a: act('fx-douse', 'f0'), b: guard('b') }, c, 'seed');
    expect(ofKind(events, 'cover')).toEqual([{ t: 'cover', src: 'b', dst: 'b', amount: 0 }]);
    expect(at(state, 'b').cover).toBe(0);
  });

  it('redirect moves single hits, decoy takes the next one whole, side-step one hit only', () => {
    const s = tweak(fight(['fx-wisp']), (x) => void (at(x, 'b').hp = 20));
    const between = play(s, act('fx-in-between', 'b'), guard('b'));
    expect(ofKind(between.events, 'hit')).toMatchObject([{ src: 'f0', dst: 'a', redirected: true }]);
    const r = fight(['fx-wisp', 'fx-thread'], { pair: ['breakwater', 'rigger'] });
    const duck = play(r, guard('a'), act('fx-decoy', 'b'));
    expect(ofKind(duck.events, 'hit')[0]).toMatchObject({ dst: 'b', amount: 0, note: 'decoyed' });
    expect(ofKind(duck.events, 'hit')[1]!.amount).toBeGreaterThan(0);
    const both = tweak(fight(['fx-wisp', 'fx-wisp']), (x) => void (at(x, 'b').hp = 100));
    const step = play(both, guard('a'), act('fx-step-aside', 'b'));
    expect(ofKind(step.events, 'hit').map((e) => [e.dst, e.note])).toEqual([['b', 'slipped'], ['b', undefined]]);
  });

  it('steady stops at full, ignores the Frazzled, and mist halves one hit', () => {
    const k = tweak(fight(['fx-thread'], { pair: ['weatherhand', 'lightkeeper'] }), (x) => {
      at(x, 'a').hp -= 1;
      at(x, 'b').focus = 3;
    });
    const { events } = play(k, act('fx-fog', 'a', 'b'), act('fx-low-song', 'a', 'b'));
    expect(ofKind(events, 'steady')).toEqual([{ t: 'steady', src: 'b', dst: 'a', amount: 1 }]);
    expect(ofKind(events, 'hit')).toMatchObject([{ note: 'misted' }]);
    const lone = play(down(k, 'a'), undefined, act('fx-low-song', 'a', 'b'));
    expect(at(lone.state, 'a').hp).toBe(0);
  });
});

describe('statuses and weather', () => {
  it('changes speeds: weather, wobble, tailwind, gear', () => {
    const s = fight(['fx-thread']);
    expect(option(s, 'a', 'fx-lean-in').speed).toBe('swift');
    const gusty = tweak(s, (x) => {
      x.weather = 'gusts';
      x.weatherTurns = 2;
    });
    expect(option(gusty, 'a', 'fx-lean-in').speed).toBe('steady');
    expect(option(gusty, 'a', 'guard').speed).toBe('swift');
    expect(option(status(s, 'a', 'off-balance'), 'a', 'fx-lean-in').speed).toBe('slow');
    expect(option(status(s, 'a', 'tailwind'), 'a', 'fx-douse').speed).toBe('swift');
    const used = play(status(s, 'a', 'tailwind'), act('fx-douse', 'f0'), guard('b'));
    expect(at(used.state, 'a').statuses).toEqual([]);
    expect(ofKind(used.events, 'act').find((e) => e.uid === 'a')!.speed).toBe('swift');
    const quick = fight(['fx-heap'], { skills: [['fx-long-haul']], mods: [[{ k: 'speedUp', from: 'slow', to: 'steady', uses: 1 }, { k: 'startFocus', n: 2 }]] });
    expect(option(quick, 'a', 'fx-long-haul').speed).toBe('steady');
    const after = play(quick, act('fx-long-haul', 'f0'), guard('b')).state;
    expect(option(after, 'a', 'fx-long-haul')).toMatchObject({ speed: 'slow' });
  });

  it('downpour leaves Soaked for the next round and drizzle keeps it', () => {
    const wet = tweak(fight(['fx-heap']), (x) => {
      x.weather = 'downpour';
      x.weatherTurns = 99;
    });
    const one = play(wet, guard('a'), guard('b')).state;
    expect(at(one, 'f0').marks).toEqual([{ id: 'soaked', turns: 1, by: 'field' }]);
    const two = play(one, guard('a'), act('fx-wring', 'f0'));
    expect(ofKind(two.events, 'hit').some((e) => e.cashed === 'soaked')).toBe(true);
    expect(two.state.tether).toBe(0);
  });

  it('a Gloom’s weather leaves with it, and a condition’s comes back', () => {
    for (const conditions of [[], ['fx-damp']]) {
      const c = buildIndex({ ...fixtures.core, looseEnds: fixtures.core.looseEnds.map((d) => (d.id === 'fx-gloom' ? { ...d, params: { weatherId: 'chill' } } : d)) }, [fixtures.chapter]);
      const s = fight(['fx-gloom', 'fx-heap'], { conditions }, c);
      const one = resolveRound(s, { a: guard('a'), b: guard('b') }, c, 'seed');
      expect(one.state.weather).toBe('chill');
      const two = resolveRound(tweak(one.state, (x) => void (at(x, 'f0').hp = 1)), { a: act('basic', 'f0'), b: guard('b') }, c, 'seed');
      expect(two.state.weather).toBe(conditions.length ? 'drizzle' : undefined);
    }
    expect(fight(['fx-heap'], { conditions: ['fx-damp'], mods: [[{ k: 'noWeather' }]] }).weather).toBeUndefined();
  });

  it('drowsy skips one Focus, sipping steadies, helper lends a hit', () => {
    let s = status(fight(['fx-heap']), 'a', 'drowsy', 'f0', 1);
    s = status(tweak(status(s, 'b', 'sipping', 'a', 2), (x) => void (at(x, 'b').hp = 50)), 'b', 'helper', 'b', 1);
    const { events, state } = play(s, act('basic', 'f0'), act('basic', 'f0'));
    expect([at(state, 'a').focus, at(state, 'b').focus]).toEqual([1, 2]);
    expect(at(state, 'a').statuses).toEqual([]);
    expect(ofKind(events, 'status').filter((e) => e.op === 'tick').map((e) => e.id)).toEqual(['sipping', 'helper']);
    expect(ofKind(events, 'steady')).toHaveLength(1);
    expect(ofKind(events, 'hit').filter((e) => e.src === 'b')).toHaveLength(2);
  });

  it('cleanse takes what it is told to', () => {
    const all = status(status(fight(['fx-heap']), 'b', 'second-guessing'), 'b', 'heartened', 'a');
    for (const [tag, left] of [['bother', ['heartened']], ['boon', ['second-guessing']], ['all', []]] as const) {
      const out = resolveRound(all, { a: act('fx-douse', 'f0'), b: act('basic', 'f0') }, doing([{ op: 'cleanse', tag, to: 'partner' }], { speed: 'swift' }), 'seed');
      expect(at(out.state, 'b').statuses.map((x) => x.id)).toEqual(left);
    }
  });
});

describe('the eight behaviors', () => {
  it('a sock wanders off after round 3 unless both reach for it', () => {
    let s = fight(['fx-sock', 'fx-heap']);
    for (let i = 0; i < 2; i++) s = play(s, guard('a'), act('basic', 'f0')).state;
    const gone = play(s, guard('a'), guard('b'));
    expect(ofKind(gone.events, 'away')).toEqual([{ t: 'away', uid: 'f0' }]);
    expect(at(gone.state, 'f0')).toMatchObject({ away: true });
    expect(at(gone.state, 'f0').settled).toBeUndefined();
    const caught = play(fight(['fx-sock', 'fx-heap']), act('basic', 'f0'), act('basic', 'f0'));
    expect(at(caught.state, 'f0').mem.cornered).toBe(true);
    let only = fight(['fx-sock']);
    for (let i = 0; i < 4; i++) only = play(only, guard('a'), guard('b')).state;
    expect(at(only, 'f0').away).toBeUndefined();
  });

  it('a murmur answers whoever touched it last before the round, at 60 percent of what they did', () => {
    const first = play(fight(['fx-murmur']), guard('a'), act('fx-twirl', 'f0'));
    const { power } = index.skill('fx-twirl').effects.find((e) => e.op === 'hit')!;
    expect(at(first.state, 'f0').mem).toMatchObject({ echoBy: 'b', echoPower: power });
    // It had already made up its mind when b touched it, so round 1 is its plain bother; round 2 is the answer.
    const next = foeIntents(first.state, index, 'seed', 1)[0]![0]!;
    expect(next).toMatchObject({ use: 'mv-repeat-it-wrong', targets: ['b'], tell: 'trick' });
    const second = play(first.state, act('fx-lean-in', 'f0'), guard('b'));
    const hit = ofKind(second.events, 'hit').find((e) => e.src === 'f0')!;
    expect(hit).toMatchObject({ dst: 'b', note: 'guarded' });
    expect(at(second.state, 'f0').mem.echoBy).toBe('a');
  });

  it('a limpet holds one hero, squeezes, and lets go when the other touches it', () => {
    const one = play(tweak(fight(['fx-limpet', 'fx-heap']), (x) => void (at(x, 'b').hp = 60)), guard('a'), guard('b'));
    expect(at(one.state, 'a').statuses).toMatchObject([{ id: 'clung', by: 'f0' }]);
    const two = play(one.state, act('basic', 'f1'), guard('b'));
    expect(ofKind(two.events, 'act').find((e) => e.uid === 'f0')!.use).toBe('mv-squeeze');
    const three = play(two.state, act('basic', 'f0'), act('basic', 'f0'));
    expect(ofKind(three.events, 'status')).toContainEqual({ t: 'status', dst: 'a', id: 'clung', op: 'end' });
    // The held hero reached for the holder and was sent elsewhere.
    expect(ofKind(three.events, 'hit').find((e) => e.src === 'a')!.dst).not.toBe('f0');
  });

  it('a Later puts off what is not Swift; it happens first thing next round', () => {
    const s = tweak(fight(['fx-later']), (x) => {
      at(x, 'f0').focus = 2;
      at(x, 'a').focus = 3;
    });
    const quick = play(s, act('fx-lean-in', 'f0'), guard('b'));
    expect(quick.state.held).toBeUndefined();
    const slow = play(s, act('fx-douse', 'f0'), guard('b'));
    expect(slow.state.held).toEqual([{ uid: 'a', action: act('fx-douse', 'f0'), from: 1 }]);
    expect(ofKind(slow.events, 'focus')).toContainEqual({ t: 'focus', uid: 'a', delta: -1 });
    const next = play(slow.state, act('basic', 'f0'), guard('b'));
    expect(ofKind(next.events, 'act').filter((e) => e.uid === 'a').map((e) => [e.use, e.held])).toEqual([['fx-douse', true], ['basic', undefined]]);
    expect(next.state.held).toBeUndefined();
  });

  it('a Rerun shrugs off what loosened it last, except from Fray', () => {
    const s = fight(['fx-rerun'], { level: 20 });
    const one = play(s, guard('a'), act('basic', 'f0')).state;
    const same = play(one, act('basic', 'f0'), guard('b'));
    expect(ofKind(same.events, 'hit').find((e) => e.src === 'a')!.note).toBe('no-grip');
    const other = play(one, guard('a'), act('fx-twirl', 'f0')).state;
    expect(at(other, 'f0').mem.echoUse).toBe('fx-twirl');
    const fray = play(one, { ...act('basic', 'f0'), fray: true }, guard('b'));
    expect(ofKind(fray.events, 'hit').find((e) => e.src === 'a')!.note).toBeUndefined();
  });

  it('a Ticker goes off in round 3, unless its Knot is undone', () => {
    let s = fight(['fx-ticker', 'fx-heap']);
    expect(s.knots).toEqual([{ id: 'f0k0', need: 'any', by: 'either', untied: false, src: 'f0' }]);
    for (let i = 0; i < 2; i++) s = play(s, guard('a'), guard('b')).state;
    expect(at(s, 'f0').mem.fuse).toBe(1);
    expect(ofKind(play(s, guard('a'), guard('b')).events, 'act').find((e) => e.uid === 'f0')).toMatchObject({ use: 'mv-commotion', speed: 'slow' });
    const undone = play(s, act('fx-lean-in', 'f0'), guard('b'));
    expect(ofKind(undone.events, 'act').some((e) => e.uid === 'f0')).toBe(false);
    expect(undone.state.tether).toBe(1);
    expect(at(undone.state, 'f0').mem.fuse).toBe(3);
    expect(undone.state.knots[0]!.untied).toBe(false);
  });

  it('a Loop ties the hero to this round’s move', () => {
    const s = tweak(fight(['fx-loop']), (x) => void (at(x, 'f0').hp = Math.floor(at(x, 'f0').maxHp / 3)));
    const { state } = play(s, act('fx-in-between', 'b'), guard('b'));
    expect(at(state, 'a').statuses.map((x) => x.id)).toEqual(['in-a-loop']);
    expect(legalActions(state, 'a', index).filter((o) => !o.disabled).map((o) => o.use)).toEqual(['fx-in-between', 'guard']);
  });

  it('a signature shows up on rounds 2, 5 and 8 when the rules never name it', () => {
    const c = buildIndex({ ...fixtures.core, looseEnds: fixtures.core.looseEnds.map((d) => (d.id === 'fx-loop' ? { ...d, ai: [{ when: { k: 'always' }, use: 'mv-fuss', target: 'mostTangled' }] } : d)) }, [fixtures.chapter]);
    let s = fight(['fx-loop'], { level: 30, foeLevel: 1 }, c);
    const rounds: number[] = [];
    while (s.round < 9) {
      const out = resolveRound(s, { a: guard('a'), b: guard('b') }, c, 'seed');
      if (ofKind(out.events, 'act').some((e) => e.use === 'mv-tie-in-a-loop')) rounds.push(s.round);
      s = out.state;
    }
    expect(rounds).toEqual([2, 5, 8]);
  });
});

describe('conditions, sitting down, long fights', () => {
  it('reversed rounds run Slow first', () => {
    const s = tweak(fight(['fx-thread'], { conditions: ['fx-slack-water'] }), (x) => void (x.round = 2));
    const { events } = play(s, act('fx-lean-in', 'f0'), act('fx-wring', 'f0'));
    expect(ofKind(events, 'act').map((e) => e.uid)).toEqual(['b', 'f0', 'a']);
  });

  it('a Splice broken on a reversed round gives the Tether back', () => {
    const s = tweak(fight(['fx-later'], { conditions: ['fx-slack-water'], tether: 3 }), (x) => {
      x.round = 2;
      at(x, 'f0').focus = 2;
      at(x, 'a').focus = 3;
    });
    const c = buildIndex({ ...fixtures.core, moves: fixtures.core.moves.map((m) => (m.id === 'mv-put-it-off' ? { ...m, speed: 'steady' as const } : m)) }, [fixtures.chapter]);
    const orElse = { use: 'basic', targets: ['f0'] };
    const { state, events } = resolveRound(s, {
      a: { use: 'splice', splice: 'open', targets: [], orElse }, b: { use: 'splice', splice: 'finish', targets: ['f0'], orElse },
    }, c, 'seed');
    expect(ofKind(events, 'splice')).toEqual([]);
    expect(state.tether).toBe(3);
    expect(state.held).toMatchObject([{ uid: 'a', action: { use: 'basic' } }]);
    expect(ofKind(events, 'act').find((e) => e.uid === 'b')).toMatchObject({ use: 'basic', was: 'splice' });
    expect(ofKind(events, 'tether')).toEqual([]);
    // No Focus was spent on a Splice, so none is shown leaving; a second choice that costs some is.
    expect(ofKind(events, 'focus').filter((e) => e.uid === 'a')).toEqual([]);
    expect(at(state, 'a').mem.lastUse).toBe('basic');
    const dearer = resolveRound(s, {
      a: { use: 'splice', splice: 'open', targets: [], orElse: act('fx-douse', 'f0') }, b: { use: 'splice', splice: 'finish', targets: ['f0'], orElse },
    }, c, 'seed');
    expect(ofKind(dearer.events, 'focus').filter((e) => e.uid === 'a')).toEqual([{ t: 'focus', uid: 'a', delta: -index.skill('fx-douse').cost }]);
  });

  it('a Splice that never happens costs nothing: not the Tether, not the discount', () => {
    const cheaper = { conditions: ['fx-slack-water'], tether: 2, mods: [[{ k: 'spliceCost', minus: 1, uses: 1 }], []] as [Mod[], Mod[]] };
    const both = { a: { use: 'splice', splice: 'open' as const, targets: [] }, b: { use: 'splice', splice: 'finish' as const, targets: ['f0'] } };
    // Reversed: the Slow commotion Frazzles b before the two of them get to it.
    const loud = tweak(fight(['fx-ticker', 'fx-heap'], cheaper), (x) => {
      x.round = 2;
      at(x, 'f0').mem.fuse = 1;
      at(x, 'b').hp = 1;
    });
    const broken = resolveRound(loud, both, index, 'seed');
    expect(ofKind(broken.events, 'frazzle').map((e) => e.uid)).toEqual(['b']);
    expect(broken.state.tether).toBe(2);
    expect(at(broken.state, 'a').mem.spent).toBeUndefined();
    const again = tweak(broken.state, (x) => {
      delete at(x, 'b').frazzled;
      at(x, 'b').hp = 50;
    });
    expect(legalActions(again, 'a', index).filter((o) => o.use === 'splice').map((o) => o.disabled)).toEqual([undefined, undefined]);
    // Something put off last round settles the last one first.
    const over = tweak(fight(['fx-heap'], cheaper), (x) => {
      at(x, 'f0').hp = 1;
      x.held = [{ uid: 'a', action: act('basic', 'f0'), from: 1 }];
      x.round = 3;
    });
    const early = resolveRound(over, both, index, 'seed').state;
    expect([early.outcome, early.tether, at(early, 'a').mem.spent]).toEqual(['settled', 2, undefined]);
    // One that does happen uses both up.
    const done = resolveRound(fight(['fx-grudge', 'fx-heap'], cheaper), both, index, 'seed');
    expect(ofKind(done.events, 'tether')[0]).toEqual({ t: 'tether', delta: -2, why: 'spent' });
    expect(at(done.state, 'a').mem.spent).toMatchObject({ m0: 1 });
  });

  it('a line of content may name the pair, and the log fills the names in', () => {
    const s = fight(['fx-thread']);
    const c: ContentIndex = { ...index, line: () => '{a} goes east. {b} goes west. {b} waves.' };
    const say = { t: 'say', uid: 'f0', lineId: 'any' } as const;
    expect(logLine(say, s, c, { a: 'Alder', b: 'Birch', f0: 'The Thread' })).toBe('The Thread: "Alder goes east. Birch goes west. Birch waves."');
    expect(logLine(say, s, c, {})).not.toMatch(/[{}]/);
    // A name that looks like a placeholder is still only a name.
    expect(logLine(say, s, c, { a: '{b}', b: 'Birch', f0: 'It' })).toBe('It: "{b} goes east. Birch goes west. Birch waves."');
  });

  it('rest, head start, good company, softer hits, one level up', () => {
    const rested = play(fight(['fx-heap'], { conditions: ['fx-sunday'] }), guard('a'), guard('b')).state;
    expect(option(rested, 'a', 'fx-douse').speed).toBe('swift');
    const early = fight(['fx-heap'], { conditions: ['fx-head-start'] });
    expect([at(early, 'a').focus, early.tether]).toEqual([2, 1]);
    const marked = tweak(fight(['fx-heap'], { conditions: ['fx-good-company'] }), (x) => void at(x, 'f0').marks.push({ id: 'soaked', turns: 2, by: 'a' }));
    expect(ofKind(play(marked, act('basic', 'f0'), act('fx-wring', 'f0')).events, 'focus').filter((e) => e.delta > 0).map((e) => e.uid)).toEqual(['a', 'b']);
    expect(at(fight(['fx-thread'], { conditions: ['fx-steeper'] }), 'f0').level).toBe(9);
    expect(at(fight(['fx-thread'], { conditions: ['fx-steeper'], tuning: 'gentler' }), 'f0').level).toBe(8);
    expect(fight(['fx-thread'], { conditions: ['fx-soft-landing', 'fx-soft-landing', 'nothing'] }).foeHitPct).toBe(80);
    const soup = fight(['fx-thread'], { conditions: ['fx-hot-soup'] });
    expect(at(soup, 'a').maxHp).toBe(Math.floor((at(fight(['fx-thread']), 'a').maxHp * 110) / 100));
    expect(at(soup, 'a').cover).toBe(Math.floor(at(soup, 'a').maxHp / 10));
  });

  it('Rally stands the partner up; both down means regroup', () => {
    const s = down(fight(['fx-thread']), 'b');
    const { events, state } = play(s, act('rally', 'b'), undefined);
    expect(ofKind(events, 'rally')).toEqual([{ t: 'rally', uid: 'b' }]);
    expect(at(state, 'b').frazzled).toBeUndefined();
    expect(at(state, 'b').hp).toBeGreaterThan(0);
    expect(at(state, 'b').focus).toBe(1);
    for (const [pct, want] of [[45, 45], [15, 45], [80, 60]] as const) {
      const better = down(fight(['fx-heap'], { mods: [undefined, [{ k: 'rallyPct', pct }]] }), 'b');
      const up = ofKind(play(better, act('rally', 'b'), undefined).events, 'steady')[0]!;
      expect(up.amount).toBe(Math.floor((at(better, 'b').maxHp * want) / 100));
    }
    const last = tweak(down(fight(['fx-thread']), 'b'), (x) => void (at(x, 'a').hp = 1));
    const over = play(last, act('basic', 'f0'), undefined);
    expect(over.state.outcome).toBe('regroup');
    expect(over.events.at(-1)).toEqual({ t: 'end', outcome: 'regroup' });
    expect(play(over.state, guard('a'), undefined)).toEqual({ state: over.state, events: [] });
  });

  it('lastStand holds once; settled wins over regroup', () => {
    const s = tweak(fight(['fx-wisp'], { mods: [[{ k: 'lastStand' }], [{ k: 'lastStand' }]] }), (x) => {
      at(x, 'a').hp = 1;
      at(x, 'b').frazzled = true;
      at(x, 'b').hp = 0;
    });
    const one = play(s, act('basic', 'f0'), undefined).state;
    expect(at(one, 'a').hp).toBe(1);
    expect(play(one, act('basic', 'f0'), undefined).state.outcome).toBe('regroup');
    const both = tweak(fight(['fx-wisp']), (x) => {
      at(x, 'a').hp = 1;
      at(x, 'f0').hp = 1;
    });
    expect(play(both, act('basic', 'f0'), guard('b')).state.outcome).toBe('settled');
  });

  it('long fights lean the pair’s way and always end', () => {
    let s = tweak(fight(['fx-heap'], { level: 30, foeLevel: 1 }), (x) => void (x.round = 10));
    const before = at(s, 'f0').hp;
    s = play(s, guard('a'), guard('b')).state;
    expect(at(s, 'f0').hp).toBe(before);
    const out = play(s, guard('a'), guard('b'));
    expect(out.events[1]).toEqual({ t: 'say', uid: 'fray', lineId: 'fray-long-one' });
    expect(at(out.state, 'f0').hp).toBe(before - Math.ceil(at(s, 'f0').maxHp / 10));
    while (!s.outcome) s = play(s, guard('a'), guard('b')).state;
    expect(s.round).toBeLessThanOrEqual(20);
    expect(s.outcome).toBe('settled');
  });

  it('withdraw ends it; an empty encounter is settled at once', () => {
    const s = fight(['fx-heap']);
    expect(withdraw(s)).toEqual({ state: { ...s, outcome: 'withdrew' }, events: [{ t: 'end', outcome: 'withdrew' }] });
    expect(withdraw(withdraw(s).state).events).toEqual([]);
    expect(fight(['no-such-thing']).outcome).toBe('settled');
  });
});
