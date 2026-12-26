import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, canonicalJson, catalogEntry, otherSeat } from '@/kits/table-core-kit';
import type { Seat, SetupContext } from '@/kits/table-core-kit';
import { fuzzSelfPlay } from '@/kits/table-core-kit/testing';
import { WHY } from './content';
import { CLASSIC, FACES, beats, game, ladder, minQuantity, onTable, rank, revealOf, rollCup, support, tooLow } from './rules';
import type { Face, LiarEvent, LiarMove, LiarRules, LiarState } from './rules';

const SEED = { seed: 'otter', n: 0 };
const QUICK: LiarRules = { ...CLASSIC, dice: 3 };
const SPOT: LiarRules = { ...CLASSIC, spotOn: true };
const start = (rules: LiarRules = CLASSIC, ctx: SetupContext = { firstSeat: 0 }): LiarState => game.setup(rules, SEED, ctx);
/** "5.4" is a bid, "l" a lift, "s" a spot-on call. */
const move = (text: string): LiarMove => game.decode!(/\d/.test(text) ? `b${text}` : text);
function run(from: LiarState, text: string): { s: LiarState; events: LiarEvent[] } {
  let s = from;
  let events: LiarEvent[] = [];
  for (const code of text.split(' ')) ({ state: s, events } = game.apply(s, move(code), s.turn));
  return { s, events };
}
const freeze = <T>(x: T): T => {
  if (typeof x === 'object' && x !== null) {
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
};
const names: [string, string] = ['Robin', 'Sam'];
const EVERY = Array.from({ length: 10 }, (_, i) => FACES.map((f) => ({ q: i + 1, f }))).flat();

describe('the ladder', () => {
  it('puts all bids in one strict order', () => {
    for (const wilds of [true, false]) {
      expect(new Set(EVERY.map((b) => rank(b.q, b.f, wilds))).size).toBe(EVERY.length);
      for (const a of EVERY) for (const b of EVERY) if (a !== b) expect(beats(a, b, wilds)).toBe(!beats(b, a, wilds));
    }
  });
  it('converts to and from wild ones', () => {
    for (let q = 1; q <= 10; q++) {
      expect(minQuantity({ q, f: 1 }, 1, true, 99)).toBe(q + 1);
      for (const f of FACES.slice(1)) {
        expect(minQuantity({ q, f }, 1, true, 99)).toBe(Math.ceil(q / 2));
        expect(minQuantity({ q, f: 1 }, f, true, 99)).toBe(2 * q + 1);
        for (const g of FACES.slice(1)) expect(minQuantity({ q, f }, g, true, 99)).toBe(g > f ? q : q + 1);
      }
      expect(minQuantity({ q, f: 3 }, 1, false, 99)).toBe(q + 1);
      expect(minQuantity({ q, f: 1 }, 2, false, 99)).toBe(q);
    }
  });
  it('agrees with the legal moves, and leaves only the lift at the top', () => {
    for (const cur of EVERY) {
      const s: LiarState = { ...start(), bids: [{ s: 1, ...cur }] };
      const legal = game.legalMoves(s, 0);
      for (const f of FACES) {
        const qs = legal.flatMap((m) => (m.t === 'bid' && m.f === f ? [m.q] : []));
        expect(qs[0] ?? null).toBe(minQuantity(cur, f, true, 10));
      }
      expect(legal).toContainEqual({ t: 'lift' });
    }
    expect(game.legalMoves({ ...start(), bids: [{ s: 1, q: 10, f: 1 }] }, 0)).toEqual([{ t: 'lift' }]);
  });
  it('lists the steps lowest first', () => {
    expect(ladder({ q: 3, f: 5 }, true, 10).slice(0, 8).map((b) => `${b.q}.${b.f}`)).toEqual(['3.6', '4.2', '4.3', '4.4', '4.5', '4.6', '2.1', '5.2']);
  });
});

describe('the dice', () => {
  it('rolls the known cups', () => {
    const cups = (n: number) => [1, 2, 3].map((round) => ([0, 1] as Seat[]).map((seat) => rollCup(SEED, round, seat, n).join('')));
    expect(cups(5)).toEqual([['11224', '12345'], ['22466', '23455'], ['33566', '11334']]);
    expect(cups(3)).toEqual([['112', '345'], ['246', '245'], ['335', '134']]);
  });
  it('counts wild ones for every face but their own', () => {
    expect(support([1, 1, 2, 5], 5, true)).toBe(3);
    expect(support([1, 1, 2, 5], 1, true)).toBe(2);
    expect(support([1, 1, 2, 5], 5, false)).toBe(1);
  });
  it('does not care how many bids came first', () => {
    expect(run(start(), '6.4 l').s.cups).toEqual(run(start(), '1.2 1.3 2.3 6.4 7.4 l').s.cups);
  });
});

describe('known matches', () => {
  it('V1 to V4: exact and tall bids, on 4s and on wild ones', () => {
    const v1 = run(start(), '5.4 l').s;
    expect(v1).toMatchObject({ left: [5, 4], turn: 1, round: 2, cups: [[2, 2, 4, 6, 6], [2, 4, 5, 5]], last: { count: 5, ones: 3, right: false, loser: 1 } });
    expect(run(start(), '6.4 l').s).toMatchObject({ left: [4, 5], turn: 0, last: { count: 5, right: true, loser: 0 } });
    expect(run(start(), '3.1 l').s.last).toMatchObject({ count: 3, ones: 0, loser: 1 });
    expect(run(start(), '4.1 l').s.last).toMatchObject({ count: 3, loser: 0 });
  });
  it('V5: without wild ones', () => {
    const rules = { ...CLASSIC, wilds: false };
    expect(run(start(rules), '3.2 l').s.last).toMatchObject({ count: 3, ones: 0, loser: 1 });
    expect(run(start(rules), '4.2 l').s.last).toMatchObject({ count: 3, loser: 0 });
  });
  it('V6 to V8: spot-on calls', () => {
    expect(run(start(SPOT), '5.4 s').s).toMatchObject({ left: [5, 5], turn: 0, spots: [0, 1], last: { right: true, loser: null, gainer: null } });
    const v7 = run(start(SPOT), '4.4 s').s;
    expect(v7).toMatchObject({ left: [5, 4], turn: 1, last: { count: 5, right: false, loser: 1 } });
    const v8 = run(v7, '1.2 3.2 s').s;
    expect(v8).toMatchObject({ left: [5, 5], turn: 0, spots: [0, 2], last: { count: 3, gainer: 1 } });
    const later = run(v8, '1.2').s;
    expect(game.legalMoves(later, 1)).not.toContainEqual({ t: 'spot' });
    expect(() => game.apply(later, { t: 'spot' }, 1)).toThrow(WHY.spotsUsed);
  });
  it('V9: a Head Start costs the leader one die', () => {
    const s = start(CLASSIC, { firstSeat: 1, headStart: { optionId: 'one-fewer', forSeat: 1 } });
    expect(s).toMatchObject({ left: [4, 5], start: [4, 5], turn: 1, cups: [[1, 1, 2, 4], [1, 2, 3, 4, 5]] });
  });
  it('V10: a whole quick match', () => {
    const rounds = ['2.2 3.5 2.1 l', '2.5 l', '2.3 4.2 l', '2.2 l', '1.1 l'];
    let s = start(QUICK);
    const starters: Seat[] = [];
    const left = rounds.map((round) => {
      starters.push(s.turn);
      s = run(s, round).s;
      return s.left.join('–');
    });
    expect(left).toEqual(['3–2', '3–1', '2–1', '1–1', '1–0']);
    expect(starters).toEqual([0, 1, 1, 0, 0]);
    expect(s).toMatchObject({ over: { winner: 0 }, round: 5, brink: [1, 3], cups: [[], []] });
    expect(s.tally[0]).toMatchObject({ bids: 5, tall: 2, caught: 2, bare: 1, lifts: 1, good: 1, lost: 2, rolled: 12, wild: 3 });
    expect(s.tally[1]).toMatchObject({ bids: 3, tall: 1, caught: 1, bare: 0, lifts: 4, good: 2, lost: 3, rolled: 8, wild: 0 });
    expect(game.outcome(s)).toEqual({ kind: 'win', winner: 0, reason: 'last-die', margin: 1 });
    expect(game.toMove(s)).toBeNull();
    expect(() => game.apply(s, { t: 'lift' }, 0)).toThrow(WHY.over);
  });
});

describe('events', () => {
  it('tells a lift in one order, enough to draw the whole reveal', () => {
    const before = run(start(), '5.4').s;
    const { state, events } = game.apply(before, { t: 'lift' }, 1);
    expect(events.map((e) => `${e.t}${e.seat}`)).toEqual(['lift1', 'cup1', 'cup0', 'count1', 'lose1', 'round1']);
    expect(revealOf(before, events)).toEqual(state.last);
    expect(revealOf(before, [{ t: 'bid', seat: 0, q: 1, f: 2 }])).toBeNull();
  });
  it('describes them in plain words', () => {
    const say = (text: string, rules = CLASSIC) => run(start(rules), text).events.map((e) => game.describe(e, names));
    expect(say('5.4')).toEqual(['Robin bids five 4s.']);
    expect(say('1.5')).toEqual(['Robin bids one 5.']);
    expect(say('5.4 l')).toEqual([
      'Sam lifts the cups on five 4s.', 'Sam had 1, 2, 3, 4 and 5.', 'Robin had 1, 1, 2, 2 and 4.',
      'There are five 4s, three of them wild. The bid holds.', 'Sam sets a die aside. 4 left.', 'Round 2. Sam starts.',
    ]);
    expect(say('4.1 l')[3]).toBe('There are three 1s. The bid was tall.');
    expect(say('5.4 s', SPOT).slice(3)).toEqual(['Exactly five. Spot on!', 'Round 2. Robin starts.']);
    expect(say('4.4 s', SPOT)[3]).toBe('There are five 4s. Not quite spot on.');
  });
});

describe('what is hidden', () => {
  it('masks the other cup, both for a spectator, none at the end', () => {
    const s = run(start(), '2.2').s;
    expect(game.viewFor!(s, 0).cups).toEqual([s.cups[0], Array(5).fill(HIDDEN)]);
    expect(game.viewFor!(s, 1).cups).toEqual([Array(5).fill(HIDDEN), s.cups[1]]);
    expect(game.viewFor!(s, 'spectator').cups.flat()).toEqual(Array(10).fill(HIDDEN));
    for (const viewer of [0, 1, 'spectator'] as const) {
      const view = game.viewFor!(s, viewer);
      expect(view.cur).toEqual({ seed: '', n: 0 });
      expect(game.viewFor!(view, viewer)).toEqual(view);
      expect(game.legalMoves(view, 1)).toEqual(game.legalMoves(s, 1));
    }
    const over = { ...s, over: { winner: 0 as Seat } };
    expect(game.viewFor!(over, 1)).toBe(over);
  });
  it('lets nothing about a hidden cup into a bid, its log line or the view', () => {
    const a = start();
    const b: LiarState = { ...a, cups: [a.cups[0], [6, 6, 6, 6, 6]] };
    const bid: LiarMove = { t: 'bid', q: 2, f: 5 };
    const one = game.apply(a, bid, 0);
    const two = game.apply(b, bid, 0);
    expect(one.events).toEqual(two.events);
    expect(canonicalJson(game.viewFor!(one.state, 0))).toBe(canonicalJson(game.viewFor!(two.state, 0)));
  });
  it('knows which moves turn dice up', () => {
    expect((['1.1', 'l', 's'] as const).map((m) => game.reveals!(start(), move(m)))).toEqual([false, true, true]);
    expect(catalogEntry(game.id)).toMatchObject({ hidden: true, minCommitsEach: 2 });
  });
});

describe('moves that do not count', () => {
  it('says why in a friendly sentence', () => {
    const on = (text: string) => run(start(), text).s;
    expect(tooLow(on('3.5'), 3, 4)).toBe("That's not higher than three 5s.");
    expect(tooLow(on('3.5'), 1, 1)).toBe('To switch to 1s you need at least two.');
    expect(tooLow(on('2.1'), 4, 6)).toBe('After two 1s you need at least five of anything else.');
    expect(tooLow(on('3.5'), 11, 4)).toBe('There are only ten dice on the table.');
    expect(tooLow(on('10.5'), 10, 4)).toBe(WHY.spent);
    expect(tooLow(on('3.5'), 3, 6)).toBeNull();
    expect(game.explainIllegal!(start(), { t: 'lift' }, 0)).toBe(WHY.noBid);
    expect(game.explainIllegal!(start(), { t: 'spot' }, 0)).toBe(WHY.noSpots);
  });
  it('refuses junk, the wrong seat and low bids', () => {
    const s = run(start(), '3.5').s;
    const bad: unknown[] = [{ t: 'bid', q: 3, f: 5 }, { t: 'bid', q: 4.5, f: 5 }, { t: 'bid', q: 4, f: 7 }, { t: 'bid', q: 0, f: 2 }, { t: 'bid', q: 11, f: 2 }, { t: 'hop' }, null];
    for (const m of bad) expect(() => game.apply(s, m as LiarMove, 1), JSON.stringify(m)).toThrow(IllegalMoveError);
    expect(() => game.apply(s, { t: 'lift' }, 0)).toThrow(WHY.turn);
    expect(game.legalMoves(s, 0)).toEqual([]);
  });
  it('writes and reads its own move codes only', () => {
    expect(game.encode!({ t: 'bid', q: 10, f: 5 })).toBe('b10.5');
    for (const bad of ['', 'b', 'b0.1', 'b3.7', 'b3', 'L', 'b3.4 ']) expect(() => game.decode!(bad)).toThrow();
  });
  it('never changes the state it was given', () => {
    const s = freeze(run(start(), '3.5').s);
    expect(() => game.apply(s, { t: 'lift' }, 1)).not.toThrow();
    expect(() => game.apply(s, { t: 'bid', q: 4, f: 2 }, 1)).not.toThrow();
  });
});

describe('five hundred matches of everything', () => {
  const invariant = (s: LiarState): void => {
    for (const seat of [0, 1] as const) {
      if (s.left[seat] < 0 || s.left[seat] > s.start[seat]) throw new Error(`left ${s.left.join()}`);
      if (!s.over && s.cups[seat].length !== s.left[seat]) throw new Error('a cup and its count differ');
    }
    if (s.over ? s.left[otherSeat(s.over.winner)] !== 0 || s.left[s.over.winner] === 0 : s.left.includes(0)) throw new Error('the end and the dice differ');
    if (onTable(s) > s.start[0] + s.start[1]) throw new Error('dice from nowhere');
  };
  for (const [name, rules, maxCommits] of [['classic', CLASSIC, 333], ['quick', QUICK, 125], ['spot on', SPOT, 1037], ['quick spot on', { ...SPOT, dice: 3 }, 1037]] as const) {
    for (const wilds of [true, false]) {
      for (const headStart of [undefined, { optionId: 'one-fewer', forSeat: 0 as Seat }]) {
        it(`${name}, ${wilds ? 'wild' : 'plain'} ones${headStart ? ', Head Start' : ''}`, () => {
          const out = fuzzSelfPlay(game, { games: 500, rules: { ...rules, wilds }, seed: `${name}${wilds}`, maxCommits, ...(headStart ? { headStart } : {}), invariant });
          expect(out).toMatchObject({ finished: 500, draws: 0 });
        }, 120_000);
      }
    }
  }
  it('takes exactly one die off the table for every lift', () => {
    let s = start();
    while (!s.over) {
      const before = onTable(s);
      const opened = run(s, `1.${(2 + (s.round % 5)) as Face}`).s;
      s = run(opened, 'l').s;
      expect(onTable(s)).toBe(before - 1);
    }
  });
});
