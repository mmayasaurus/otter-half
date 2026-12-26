import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, TABLE_CATALOG, nextInt, otherSeat } from '@/kits/table-core-kit';
import { fuzzSelfPlay, replay, replaySteps } from '@/kits/table-core-kit/testing';
import type { TaggedMove } from '@/kits/table-core-kit/testing';
import type { Seat, SeedCursor } from '@/kits/table-core-kit';
import { FLEET, SIZE, cellsOf, fleetProblem, randomFleet } from './fleet';
import { CLASSIC, applyEvent, cellName, decode, encode, featsOf, game, isSeaView, masked, onTarget, openCells, pebbles, playback, sampleVolleys } from './rules';
import type { Fleet, SeaEvent, SeaMove, SeaRules, SeaState, Side } from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];
const TIDY = 'p000g0w1c1s';
const P = ['f000102', 'f030809', 'f0a0g0h', 'f0i0o0p', 'f0w0x1r'];
const M = ['f141516', 'f171819', 'f1a1b1c', 'f1d1e1f', 'f1g1h1i'];

type Tagged = TaggedMove<SeaMove>;
const anchored = (): Tagged[] => [{ seat: 0, move: decode(TIDY) }, { seat: 1, move: decode(TIDY) }];
/** Volleys by turns, seat 0 first. */
const duel = (a: string[], b: string[]): Tagged[] =>
  [...anchored(), ...a.flatMap((code, i) => [{ seat: 0 as Seat, move: decode(code) }, ...(b[i] ? [{ seat: 1 as Seat, move: decode(b[i]) }] : [])])];
const steps = (moves: Tagged[], rules: SeaRules = CLASSIC) => replaySteps(game, rules, 'otter', 0, moves).steps;
const kinds = (events: readonly unknown[]): string[] => (events as SeaEvent[]).map((e) => e.t);
const fire = (...cells: number[]): string => encode({ t: 'fire', cells });
const fresh = (moves: Tagged[] = anchored()): SeaState => replay(game, CLASSIC, 'otter', 0, moves);

function drawing(seed: string): (max: number) => number {
  let cur: SeedCursor = { seed, n: 0 };
  return (max) => {
    const [value, next] = nextInt(cur, max);
    cur = next;
    return value;
  };
}

/** A match somewhere in the middle, played with random fleets and random volleys. */
function midMatch(draw: (max: number) => number, commits: number): SeaState {
  let s = game.setup(CLASSIC, { seed: `mid-${draw(1e6)}`, n: 0 }, { firstSeat: draw(2) as Seat });
  for (const seat of [0, 1] as const) s = game.apply(s, { t: 'place', fleet: randomFleet(draw) }, seat).state;
  for (let i = 0; i < commits; i++) {
    const seat = game.toMove(s);
    if (seat === null || seat === 'both') break;
    const legal = game.legalMoves(s, seat);
    const next = game.apply(s, legal[draw(legal.length)]!, seat).state;
    if (next.over) break;
    s = next;
  }
  return s;
}

function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(frozen);
    Object.freeze(value);
  }
  return value;
}

describe('golden matches', () => {
  it('V1: a double find is a draw', () => {
    const played = steps(duel(P, P));
    const fifth = played[10]!;
    expect(fifth.events).toMatchObject([
      { t: 'volley', seat: 0, cells: [32, 33, 63] }, { t: 'shot', cell: 32, hit: true }, { t: 'shot', cell: 33, hit: true },
      { t: 'sunk', seat: 0, len: 2, at: 32, dir: 0 }, { t: 'shot', cell: 63, hit: false }, { t: 'reply', seat: 1, pebbles: 3 },
    ]);
    const end = played.at(-1)!;
    expect(kinds(end.events).at(-1)).toBe('over');
    expect(end.events.at(-1)).toMatchObject({ how: 'double', seat: 1 });
    expect(end.state).toMatchObject({ volleys: [5, 5], over: { kind: 'draw', reason: 'double' } });
    expect(game.scores!(end.state)).toEqual([5, 5]);
  });

  it('V2: a reply that falls short loses', () => {
    const end = steps(duel(P, [...P.slice(0, 4), 'f1p1q1r'])).at(-1)!;
    expect(end.state).toMatchObject({ volleys: [5, 5], over: { kind: 'win', winner: 0, reason: 'held' } });
    expect(end.events.at(-1)).toMatchObject({ t: 'over', how: 'held', seat: 0 });
  });

  it('V3 and V4: no reply when it is hopeless, nor for the starter', () => {
    const v3 = steps(duel(P, M.slice(0, 4))).at(-1)!;
    expect(v3.state).toMatchObject({ volleys: [5, 4], reply: null, over: { winner: 0, reason: 'fleet' } });
    expect(kinds(v3.events)).not.toContain('reply');
    const v4 = steps(duel(M, P)).at(-1)!;
    expect(v4.state).toMatchObject({ volleys: [5, 5], reply: null, over: { winner: 1, reason: 'fleet' } });
    expect(kinds(v4.events)).not.toContain('reply');
  });

  it('V5: the rule can be switched off', () => {
    const end = steps(duel(P, P.slice(0, 4)), { lastReply: false }).at(-1)!;
    expect(end.state).toMatchObject({ volleys: [5, 4], reply: null, over: { winner: 0, reason: 'fleet' } });
  });

  it('V6 and V7: three cells to go is worth a reply, four is not', () => {
    const three = steps(duel(P, [...P.slice(0, 3), fire(18, 24, 60)])).at(-1)!;
    expect(three.state).toMatchObject({ reply: 3, turn: 1, over: null });
    const four = steps(duel(P, [...P.slice(0, 3), fire(18, 59, 60)])).at(-1)!;
    expect(four.state).toMatchObject({ reply: null, over: { winner: 0, reason: 'fleet' } });
  });

  it('V8: Head Start gives the leader two pebbles for exactly four volleys', () => {
    const lift = { optionId: 'light-4', forSeat: 1 as Seat };
    let s = replay(game, CLASSIC, 'otter', 0, anchored(), lift);
    expect(s.light).toEqual([4, 0]);
    expect(game.explainIllegal!(s, { t: 'fire', cells: [0, 1, 2] }, 0)).toBe('Use both pebbles.');
    s = replay(game, CLASSIC, 'otter', 0, [...anchored(), { seat: 0, move: { t: 'fire', cells: [0, 1] } }, { seat: 1, move: { t: 'fire', cells: [0, 1, 2] } }], lift);
    expect(s.light).toEqual([3, 0]);
    const thrown: number[] = [];
    for (let i = 0; i < 5; i++) {
      thrown.push(pebbles(s, 0));
      s = game.apply(s, { t: 'fire', cells: openCells(s.sides[1]).slice(-pebbles(s, 0)) }, 0).state;
      s = game.apply(s, { t: 'fire', cells: openCells(s.sides[0]).slice(-3) }, 1).state;
    }
    expect(thrown).toEqual([2, 2, 2, 3, 3]);
    expect(replay(game, CLASSIC, 'x', 0, [], { optionId: 'light-6', forSeat: 0 }).light).toEqual([0, 6]);
  });

  it('gives a Last Reply three pebbles, also to somebody on two', () => {
    const lift = { optionId: 'light-6', forSeat: 0 as Seat };
    const slow = [fire(0, 1), fire(2, 3), fire(8, 9), fire(10, 16), fire(17, 18)];
    let s = replay(game, CLASSIC, 'otter', 0, duel(P, slow.slice(0, 4)), lift);
    expect(s.over).toMatchObject({ reason: 'fleet' }); // six to go
    // the same finish with only three left to find
    s = replay(game, CLASSIC, 'otter', 0, anchored(), lift);
    const close: SeaState = { ...s, sides: [{ ...s.sides[0], marks: s.sides[0].marks.map((_, c) => (P.slice(0, 4).some((p) => (decode(p) as { cells: number[] }).cells.includes(c)) ? 2 : 0)) }, s.sides[1]] };
    let t: SeaState = { ...close, sides: [close.sides[0], { ...close.sides[0], boats: s.sides[1].boats.map((b, i) => ({ ...b, sunk: i < 4 })) }] };
    t = game.apply(t, decode(P[4]!), 0).state;
    expect(t).toMatchObject({ reply: 3, light: [0, 6] });
    expect(pebbles(t, 1)).toBe(3);
  });
});

describe('anchoring', () => {
  it('is simultaneous and gives the same state in either order', () => {
    const start = game.setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 1 });
    expect(game.toMove(start)).toBe('both');
    const place = decode(TIDY);
    const one = game.apply(start, place, 0);
    expect(one.events).toEqual([{ t: 'placed', seat: 0 }]);
    expect(game.toMove(one.state)).toBe(1);
    const both = game.apply(one.state, place, 1).state;
    expect(game.apply(game.apply(start, place, 1).state, place, 0).state).toEqual(both);
    expect(game.toMove(both)).toBe(1);
  });

  it('names ten different boats by the seed, five each', () => {
    const s = fresh();
    const names = s.sides.flatMap((side) => side.boats.map((b) => b.name));
    expect(new Set(names).size).toBe(10);
    expect(fresh().sides[0].boats.map((b) => b.name)).toEqual(names.slice(0, 5));
  });
});

describe('refusals', () => {
  const s = fresh();
  const looked = fresh([...anchored(), { seat: 0, move: decode(P[0]!) }, { seat: 1, move: decode(P[0]!) }]);
  const start = game.setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 0 });
  const done = replay(game, CLASSIC, 'otter', 0, duel(P, P));
  const place = (fleet: unknown): SeaMove => ({ t: 'place', fleet: fleet as Fleet });
  const volley = (...cells: number[]): SeaMove => ({ t: 'fire', cells });
  it.each<[string, SeaState, SeaMove, Seat, string]>([
    ['after the end', done, volley(1, 2, 3), 0, "This one's finished."],
    ['twice anchored', s, decode(TIDY), 0, 'Your fleet is already anchored.'],
    ['four boats', start, place([{ at: 0, dir: 0 }]), 0, 'All five boats need a mooring.'],
    ['over the edge', start, place([{ at: 6, dir: 0 }, ...(decode(TIDY) as { fleet: Fleet }).fleet.slice(1)]), 0, 'That boat is hanging off the chart.'],
    ['on top of another', start, place([{ at: 8, dir: 0 }, ...(decode(TIDY) as { fleet: Fleet }).fleet.slice(1)]), 0, "Two boats can't share a mooring."],
    ['too early', start, volley(1, 2, 3), 0, 'Both fleets need to be anchored first.'],
    ['out of turn', s, volley(1, 2, 3), 1, "It isn't your go just yet."],
    ['too few', s, volley(1, 2), 0, 'Use all three pebbles.'],
    ['the same cell twice', s, volley(1, 2, 2), 0, 'Each pebble needs its own patch of water.'],
    ['off the chart', s, volley(1, 2, 64), 0, 'Each pebble needs its own patch of water.'],
    ['a cell already looked at', looked, volley(1, 40, 41), 0, 'Already looked there.'],
    ['nonsense', s, { t: 'sing' } as unknown as SeaMove, 0, 'That is not a move for this chart.'],
  ])('%s', (_name, state, move, seat, reason) => {
    expect(game.explainIllegal!(state, move, seat)).toBe(reason);
    expect(() => game.apply(state, move, seat)).toThrow(IllegalMoveError);
    try {
      game.apply(state, move, seat);
    } catch (err) {
      expect((err as IllegalMoveError).reason).toBe(reason);
    }
  });
});

describe('a volley', () => {
  /** Nearly there: every boat of side 1 has one cell left, except the skiffs, which are gone. */
  it('can find three boats at once', () => {
    const s = fresh();
    const hit = new Set([0, 1, 2, 8, 9, 16, 17, 24, 25, 32, 33]);
    const target: Side = { ...s.sides[1], marks: s.sides[1].marks.map((_, c) => (hit.has(c) ? 2 : 0)), boats: s.sides[1].boats.map((b, i) => ({ ...b, sunk: i > 2 })) };
    const { events, state } = game.apply({ ...s, sides: [s.sides[0], target] }, { t: 'fire', cells: [18, 3, 10] }, 0);
    expect(kinds(events)).toEqual(['volley', 'shot', 'sunk', 'shot', 'sunk', 'shot', 'sunk', 'over']);
    expect(state.best).toEqual([3, 0]);
    expect(featsOf(state).map((f) => f.id)).toEqual(['dry-fleet', 'quick-find', 'three-plonks']);
  });

  it('shrinks with the water that is left', () => {
    const s = fresh();
    const last = { ...s, sides: [s.sides[0], { ...s.sides[1], marks: s.sides[1].marks.map((_, c) => (c === 3 || c === 40 ? 0 : 1)) }] } as SeaState;
    expect(pebbles(last, 0)).toBe(2);
    expect(game.legalMoves(last, 0)).toEqual([{ t: 'fire', cells: [3, 40] }]);
    expect(game.explainIllegal!(last, { t: 'fire', cells: [3] }, 0)).toBe('Use both pebbles.');
  });

  it('never changes its input', () => {
    const s = frozen(fresh());
    const move = frozen(decode('f0002 1r'.replace(' ', '')));
    expect(() => game.apply(s, move, 0)).not.toThrow();
  });

  it('plays back to the new view, event by event, for both seats', () => {
    const draw = drawing('playback');
    let volleys = 0;
    for (let g = 0; g < 40; g++) {
      let s = midMatch(draw, draw(24));
      while (!s.over) {
        const seat = s.turn;
        const legal = game.legalMoves(s, seat);
        const { state, events } = game.apply(s, legal[draw(legal.length)]!, seat);
        for (const viewer of [0, 1, 'spectator'] as const) {
          expect(playback(game.viewFor!(s, viewer), events as SeaEvent[]).at(-1)).toEqual(masked(state, viewer));
        }
        volleys += 1;
        s = state;
      }
    }
    expect(volleys).toBeGreaterThan(200);
    const start = game.setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 0 });
    expect(applyEvent(game.viewFor!(start, 0), { t: 'placed', seat: 1 }).sides[1].placed).toBe(true);
  });
});

describe('what each seat may see', () => {
  it('hides the boats of the other side until they are found', () => {
    const s = fresh([...anchored(), { seat: 0, move: decode('f0o0p1r') }]);
    const view = game.viewFor!(s, 0);
    expect(view.sides[0]).toEqual(s.sides[0]);
    expect(view.sides[1].boats.map((b) => [b.at, b.dir, b.name, b.sunk])).toEqual([
      ...[0, 1, 2].map(() => [HIDDEN, HIDDEN, HIDDEN, false]), [24, 0, s.sides[1].boats[3]!.name, true], [HIDDEN, HIDDEN, HIDDEN, false],
    ]);
    expect(game.viewFor!(s, 'spectator').sides[0].boats.every((b) => b.at === HIDDEN)).toBe(true);
    const end = replay(game, CLASSIC, 'otter', 0, duel(P, P));
    expect(game.viewFor!(end, 0)).toEqual(end);
  });

  it('is the same view whatever the hidden boats are', () => {
    const draw = drawing('swap');
    let swapped = 0;
    let tries = 0;
    while (swapped < 300 && tries++ < 6000) {
      const s = midMatch(draw, draw(16));
      const owner = draw(2) as Seat;
      const side = s.sides[owner];
      // another fleet that fits the same marks: found boats stay, the others cover exactly the loose hits
      const other = alternative(side, draw);
      if (!other) continue;
      swapped += 1;
      const twin: SeaState = { ...s, sides: owner === 0 ? [other, s.sides[1]] : [s.sides[0], other] };
      expect(twin).not.toEqual(s);
      for (const viewer of [otherSeat(owner), 'spectator'] as const) {
        expect(JSON.stringify(game.viewFor!(twin, viewer))).toBe(JSON.stringify(game.viewFor!(s, viewer)));
      }
    }
    expect(swapped).toBe(300);
  });

  function alternative(side: Side, draw: (max: number) => number): Side | null {
    const afloat = side.boats.flatMap((b, i) => (b.sunk ? [] : [i]));
    const found = new Set(side.boats.filter((b) => b.sunk).flatMap((b) => cellsOf(b.at, b.dir, b.len)));
    const loose = side.marks.flatMap((m, c) => (m === 2 && !found.has(c) ? [c] : []));
    if (!afloat.length || loose.length > 3) return null;
    for (let tries = 0; tries < 60; tries++) {
      const taken = new Set(found);
      const boats = side.boats.map((b) => ({ ...b }));
      let ok = true;
      for (const [k, i] of afloat.entries()) {
        const len = FLEET[i]!;
        // aim the first boats at the loose hits so that every hit is explained
        const options = [0, 1].flatMap((dir) => Array.from({ length: SIZE * SIZE }, (_, at) => ({ at, dir }))).filter(({ at, dir }) => {
          if (fleetProblem([{ at, dir: dir as 0 | 1 }], [len])) return false;
          const cells = cellsOf(at, dir, len);
          return cells.every((c) => !taken.has(c) && side.marks[c] !== 1) && cells.some((c) => side.marks[c] !== 2)
            && (loose[k] === undefined || taken.has(loose[k]) || cells.includes(loose[k]));
        });
        if (!options.length) {
          ok = false;
          break;
        }
        const chosen = options[draw(options.length)]!;
        Object.assign(boats[i]!, chosen, { name: (boats[i]!.name + 7) % 40 });
        cellsOf(chosen.at, chosen.dir, len).forEach((c) => taken.add(c));
      }
      if (ok && loose.every((c) => taken.has(c))) return { ...side, boats };
    }
    return null;
  }

  it('offers the same moves on a view as on the state', () => {
    const draw = drawing('legal');
    for (let i = 0; i < 80; i++) {
      const s = midMatch(draw, draw(20));
      for (const seat of [0, 1] as const) expect(game.legalMoves(game.viewFor!(s, seat), seat)).toEqual(game.legalMoves(s, seat));
    }
    const start = game.setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 0 });
    expect(game.legalMoves(game.viewFor!(start, 1), 1)).toEqual(game.legalMoves(start, 1));
  });

  it('is shown with a shape the chart accepts', () => {
    expect(isSeaView(game.viewFor!(fresh(), 1))).toBe(true);
    for (const bad of [null, 4, {}, { ...fresh(), size: 9 }, { ...fresh(), sides: [fresh().sides[0]] }]) expect(isSeaView(bad)).toBe(false);
  });
});

describe('sampled volleys', () => {
  it('match the golden vector', () => {
    const all = sampleVolleys(Array.from({ length: 64 }, (_, c) => c), 3);
    expect(all).toHaveLength(64);
    expect(all[0]).toEqual([0, 21, 42]);
  });

  it('reach every open cell, never twice in one volley', () => {
    for (const n of [1, 2, 3]) {
      for (let L = n; L <= 64; L++) {
        const open = Array.from({ length: L }, (_, i) => i);
        const all = sampleVolleys(open, n);
        expect(new Set(all.flat()).size).toBe(L);
        expect(all.every((v) => new Set(v).size === n)).toBe(true);
      }
    }
    expect(sampleVolleys([4], 3)).toEqual([]);
  });
});

describe('codes and words', () => {
  it('round trip', () => {
    const draw = drawing('codes');
    for (let i = 0; i < 200; i++) {
      const place: SeaMove = { t: 'place', fleet: randomFleet(draw) };
      expect(encode(place)).toHaveLength(11);
      expect(decode(encode(place))).toEqual(place);
    }
    expect(encode({ t: 'fire', cells: [63, 0, 40] })).toBe('f00141r');
    expect(decode('f00141r')).toEqual({ t: 'fire', cells: [0, 40, 63] });
  });

  it('refuse anything else', () => {
    for (const bad of ['', 'x', 'f', 'f0', 'f00000000', 'p00', 'p000g0w1c1', 'F000102', 'f00 102', '{}']) expect(() => decode(bad)).toThrow();
  });

  it('name cells and describe every event', () => {
    expect([cellName(0), cellName(63), cellName(26)]).toEqual(['a8', 'h1', 'c5']);
    const lines = steps(duel(P, P)).flatMap((s) => s.events.map((e) => game.describe(e as SeaEvent, NAMES)));
    expect(lines).toContain("Sam's fleet is anchored.");
    expect(lines).toContain('Sam throws at a8, b8 and c8.');
    expect(lines).toContain('Plonk! A hit at a4.');
    expect(lines).toContain('Splash. Just water at h1.');
    expect(lines).toContain('The whole fleet is found. Robin has one last reply.');
    expect(lines.at(-1)).toBe('Both fleets found. Call it a draw and put the kettle on.');
    expect(lines.some((l) => /^That's the .+, a skiff\. Sam found it\.$/.test(l))).toBe(true);
    expect(game.describe({ t: 'over', seat: 1, how: 'fleet' }, NAMES)).toBe('Robin found the whole fleet.');
    expect(game.describe({ t: 'over', seat: 0, how: 'held' }, NAMES)).toBe('Close, but not quite. Sam found the fleet first.');
  });

  it('score a finished match', () => {
    const end = replay(game, CLASSIC, 'otter', 0, duel(P, P));
    expect(onTarget(end, 0)).toBe('14 of 15');
    expect(featsOf(end)).toEqual([
      { id: 'double-find', line: 'Both fleets found in the very same round', feed: true },
      { id: 'three-plonks', line: 'Three plonks in one volley', feed: false },
    ]);
    const quick = replay(game, CLASSIC, 'otter', 0, duel(M, P));
    expect(featsOf(quick)).toMatchObject([{ id: 'dry-fleet', seat: 1 }, { id: 'quick-find', seat: 1, line: 'Found five boats in 5 volleys' }, { id: 'three-plonks', seat: 1 }]);
    expect(featsOf(fresh())).toEqual([]);
  });

  it('is listed in the catalog as a hidden game', () => {
    const row = TABLE_CATALOG.find((g) => g.id === game.id)!;
    expect(row.hidden).toBe(Boolean(game.viewFor));
  });
});

describe('random self-play', () => {
  it.each([
    ['classic', CLASSIC, undefined], ['last reply off', { lastReply: false }, undefined],
    ['light-4', CLASSIC, { optionId: 'light-4', forSeat: 1 as Seat }], ['light-6', CLASSIC, { optionId: 'light-6', forSeat: 0 as Seat }],
  ])('%s: 300 games finish within 50 commits', (name, rules, headStart) => {
    const report = fuzzSelfPlay(game, { games: 300, rules, seed: `sea-${name}`, maxCommits: 50, headStart });
    expect(report.finished).toBe(300);
    expect(report.longest).toBeLessThanOrEqual(50);
  }, 120_000);
});

