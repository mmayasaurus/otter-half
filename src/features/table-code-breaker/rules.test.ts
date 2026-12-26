import { describe, expect, it, vi } from 'vitest';
import { HIDDEN, TABLE_CATALOG, fuzzSelfPlay, nextInt, otherSeat, replay } from '@/kits/table-core-kit';
import type { HeadStart, Seat, SeedCursor } from '@/kits/table-core-kit';
import { ILLEGAL } from './content';
import { CLASSIC, decode, digits, encode, feedback, fromDigits, game, limitOf, roundScore, spell, step, tidyNote } from './rules';
import type { CbEvent, CbMove, CbRules, CbState } from './rules';
import { candidates } from './solve';

vi.setConfig({ testTimeout: 60_000 }); // the machine that runs this may be busy

const QUICK: CbRules = { ...CLASSIC, rounds: 1 };
const NAMES: [string, string] = ['Sam', 'Robin'];
const SEED = { seed: 'cb', n: 0 };
const start = (rules: CbRules = CLASSIC, headStart?: HeadStart): CbState => game.setup(rules, SEED, { firstSeat: 0, ...(headStart ? { headStart } : {}) });
const hide = (code: string, note?: string): CbMove => ({ t: 'set', code: fromDigits(code), ...(note ? { note } : {}) });
const guess = (code: string): CbMove => ({ t: 'guess', code: fromDigits(code) });

/** Guess scripts by length, from the spec: [secret, guesses]. */
const FOUR: [string, string[]] = ['0012', ['0123', '0145', '0014', '0012']];
const FOUR_B: [string, string[]] = ['4225', ['0011', '2233', '4252', '4225']];
const THREE: [string, string[]] = ['5310', ['0123', '1350', '5310']];
const THREE_B: [string, string[]] = ['1144', ['1122', '1133', '1144']];
const TWO: [string, string[]] = ['2305', ['0235', '2305']];
const TWO_B: [string, string[]] = ['0530', ['0011', '0530']];
const SIX: [string, string[]] = ['0012', ['3333', '3334', '0123', '0145', '0014', '0012']];
const HELD: [string, string[]] = ['0012', ['3333', '3334', '3335', '3343', '3344', '3345', '3353', '3354', '3355', '3433']];
type Script = [string, string[]];

/** Each round: [what seat 0 cracks, what seat 1 cracks]. */
function playMatch(rules: CbRules, rounds: [Script, Script][], headStart?: HeadStart): { s: CbState; points: [number, number][]; events: CbEvent[] } {
  let s = start(rules, headStart);
  const points: [number, number][] = [];
  const events: CbEvent[] = [];
  const go = (m: CbMove, seat: Seat): void => {
    const done = game.apply(s, m, seat);
    s = done.state;
    events.push(...done.events);
  };
  for (const [zero, one] of rounds) {
    go(hide(one[0]), 0);
    go(hide(zero[0]), 1);
    for (const g of zero[1]) go(guess(g), 0);
    for (const g of one[1]) go(guess(g), 1);
    points.push(s.points);
  }
  return { s, points, events };
}

describe('feedback', () => {
  it.each([
    ['0012', '0103', 1, 2], ['0012', '0012', 4, 0], ['0012', '2100', 0, 4], ['0012', '3345', 0, 0], ['0000', '0001', 3, 0], ['0001', '0000', 3, 0],
    ['0011', '1100', 0, 4], ['0011', '0101', 2, 2], ['0123', '3012', 0, 4], ['0122', '2212', 1, 2], ['0122', '2221', 1, 2], ['5500', '0055', 0, 4],
    ['0123', '0145', 2, 0], ['0112', '1011', 1, 2], ['01234', '43210', 1, 4], ['00112', '11200', 0, 5],
  ])('%s against %s is %i snug, %i adrift', (secret, g, e, n) => {
    expect(feedback(fromDigits(secret), fromDigits(g))).toEqual({ e, n });
  });

  it('agrees with counting by hand, both ways round, and never says three and one', () => {
    let cur: SeedCursor = { seed: 'pairs', n: 0 };
    const code = (): number[] => Array.from({ length: 4 }, () => {
      const [v, next] = nextInt(cur, 6);
      cur = next;
      return v;
    });
    for (let i = 0; i < 5000; i++) {
      const [a, b] = [code(), code()];
      const left = [...b] as (number | null)[];
      const rest: number[] = [];
      let e = 0;
      a.forEach((x, k) => {
        if (b[k] === x) {
          e += 1;
          left[k] = null;
        } else rest.push(x);
      });
      let n = 0;
      for (const x of rest) {
        const at = left.indexOf(x);
        if (at >= 0) {
          n += 1;
          left[at] = null;
        }
      }
      expect(feedback(a, b)).toEqual({ e, n });
      expect(feedback(b, a)).toEqual({ e, n });
      expect(e + n).toBeLessThanOrEqual(4);
      expect(e === 3 && n === 1).toBe(false);
    }
  });
});

describe('the path through a match', () => {
  it('hide, crack, hide, crack, without waiting for the other one to finish', () => {
    let s = start();
    const go = (m: CbMove, seat: Seat): void => void (s = game.apply(s, m, seat).state);
    expect([step(s, 0), step(s, 1), game.toMove(s)]).toEqual([{ t: 'set', round: 0 }, { t: 'set', round: 0 }, 'both']);
    go(hide('4225'), 0);
    expect([step(s, 0), game.toMove(s)]).toEqual([null, 1]);
    expect(game.legalMoves(s, 0)).toEqual([]);
    go(hide('0012'), 1);
    expect([step(s, 0), step(s, 1), game.toMove(s)]).toEqual([{ t: 'guess', round: 0 }, { t: 'guess', round: 0 }, 'both']);
    for (const g of FOUR[1]) go(guess(g), 0);
    expect([step(s, 0), step(s, 1)]).toEqual([{ t: 'set', round: 1 }, { t: 'guess', round: 0 }]);
    go(hide('1111'), 0);
    expect([step(s, 0), game.toMove(s)]).toEqual([null, 1]);
    for (const g of FOUR_B[1]) go(guess(g), 1);
    expect([step(s, 0), step(s, 1)]).toEqual([null, { t: 'set', round: 1 }]);
    go(hide('2222'), 1);
    expect(game.toMove(s)).toBe('both');
  });

  it('offers every code to hide, and every code not tried yet to guess', () => {
    let s = start();
    expect(game.legalMoves(s, 1)).toHaveLength(1296);
    s = replay(game, CLASSIC, 'x', 0, [{ seat: 0, move: hide('4225') }, { seat: 1, move: hide('0012') }, { seat: 0, move: guess('0123') }]);
    expect(game.legalMoves(s, 0)).toHaveLength(1295);
    expect(game.legalMoves(s, 1)).toHaveLength(1296);
    expect(game.legalMoves(start({ ...CLASSIC, repeats: false }), 0)).toHaveLength(360);
    expect(game.legalMoves(start({ ...CLASSIC, size: 'hard' }), 0)).toHaveLength(32768);
  });

  it('gives the marks of the spec', () => {
    const { s } = playMatch(QUICK, [[FOUR, FOUR_B]]);
    const marks = (seat: Seat): string[] => s.rounds[0]!.rows[seat].map((r) => `${r.e}/${r.n}`);
    expect(marks(0)).toEqual(['1/2', '1/1', '3/0', '4/0']);
    expect(marks(1)).toEqual(['0/0', '1/1', '2/2', '4/0']);
  });
});

describe('golden matches', () => {
  const win = (winner: Seat, reason: string, margin: number): object => ({ kind: 'win', winner, reason, margin });
  const level = { kind: 'draw', reason: 'level' };
  it.each([
    ['M1', CLASSIC, [[FOUR, FOUR_B], [TWO, THREE], [TWO_B, THREE_B]], [[1, 1], [2, 1], [3, 1]], win(0, 'points', 2), undefined],
    ['M2', CLASSIC, [[TWO, THREE], [TWO_B, THREE_B]], [[1, 0], [2, 0]], win(0, 'points', 2), undefined],
    ['M3', CLASSIC, [[TWO, THREE], [FOUR, THREE_B], [FOUR_B, FOUR]], [[1, 0], [1, 1], [2, 2]], level, undefined],
    ['M4', CLASSIC, [[TWO, FOUR], [FOUR, THREE_B], [FOUR_B, FOUR]], [[1, 0], [1, 1], [2, 2]], win(0, 'guesses', 1), undefined],
    ['M5', QUICK, [[THREE, HELD]], [[1, 0]], win(0, 'points', 1), undefined],
    ['M6', QUICK, [[HELD, HELD]], [[1, 1]], level, undefined],
    ['M7', QUICK, [[FOUR, SIX]], [[1, 1]], level, { forSeat: 1, optionId: 'free-2' }],
  ] as [string, CbRules, [Script, Script][], [number, number][], object, HeadStart | undefined][])('%s', (_name, rules, rounds, points, outcome, lift) => {
    const played = playMatch(rules, rounds, lift);
    expect(played.points).toEqual(points);
    expect(game.outcome(played.s)).toEqual(outcome);
    expect(game.toMove(played.s)).toBeNull();
    expect(played.events.filter((e) => e.t === 'match')).toHaveLength(1);
    expect(played.events.at(-1)!.t).toBe('match');
  });

  it('a Head Start gives two more rows that do not count', () => {
    const s = start(QUICK, { forSeat: 1, optionId: 'free-2' });
    expect([limitOf(s, 0), limitOf(s, 1)]).toEqual([10, 12]);
    const played = playMatch(QUICK, [[HELD, ['0012', [...HELD[1], '3434']]]], { forSeat: 1, optionId: 'free-2' });
    expect(played.s.rounds[0]!.ends).toEqual(['held', null]);
    const last = game.apply(played.s, guess('3435'), 1).state;
    expect(last.rounds[0]!.ends).toEqual(['held', 'held']);
    expect(roundScore(last, 0)).toEqual({ counted: [11, 11], held: [true, true], winner: 'shared' });
    const lucky = playMatch(QUICK, [[TWO, ['0530', ['0530']]]], { forSeat: 1, optionId: 'free-2' });
    expect(roundScore(lucky.s, 0)!.counted).toEqual([2, 1]);
  });

  it('comes out the same in whatever order the two of them play', () => {
    const lanes: [CbMove[], CbMove[]] = [[], []];
    for (const [zero, one] of [[FOUR, FOUR_B], [TWO, THREE], [TWO_B, THREE_B]] as [Script, Script][]) {
      lanes[0].push(hide(one[0], 'hello'), ...zero[1].map(guess));
      lanes[1].push(hide(zero[0]), ...one[1].map(guess));
    }
    const wanted = JSON.stringify(run(() => 0));
    let cur: SeedCursor = { seed: 'order', n: 0 };
    for (let i = 0; i < 50; i++) {
      expect(JSON.stringify(run(() => {
        const [v, next] = nextInt(cur, 2);
        cur = next;
        return v as Seat;
      }))).toBe(wanted);
    }
    function run(coin: () => Seat): CbState {
      let s = start();
      const at = [0, 0];
      while (!s.over) {
        const to = game.toMove(s);
        const seat = to === 'both' ? coin() : to!;
        s = game.apply(s, lanes[seat][at[seat]!]!, seat).state;
        at[seat]! += 1;
      }
      return s;
    }
  });
});

describe('refusals', () => {
  const no = (s: CbState, m: unknown, seat: Seat, line: string): void => {
    expect(game.explainIllegal!(s, m, seat)).toBe(line);
    expect(() => game.apply(s, m as CbMove, seat)).toThrow(line);
  };
  it('each has its own line', () => {
    const fresh = start();
    const hiddenOnce = game.apply(fresh, hide('4225'), 0).state;
    const ready = game.apply(hiddenOnce, hide('0012'), 1).state;
    const tried = [guess('0123'), guess('0145'), guess('0014')].reduce((s, m) => game.apply(s, m, 0).state, ready);
    no(playMatch(QUICK, [[TWO, THREE]]).s, guess('0123'), 0, ILLEGAL.over);
    no(hiddenOnce, guess('0123'), 0, ILLEGAL.nothing);
    no(hiddenOnce, hide('0123'), 0, ILLEGAL.nothing);
    no(fresh, guess('0123'), 0, ILLEGAL.hideFirst);
    no(ready, hide('0123'), 0, ILLEGAL.hidden);
    no(fresh, hide('012'), 0, 'Fill all four spots first.');
    no(fresh, hide('0127'), 0, 'Fill all four spots first.');
    no(start({ ...CLASSIC, size: 'hard' }), hide('0123'), 0, 'Fill all five spots first.');
    no(start({ ...CLASSIC, repeats: false }), hide('0012'), 0, ILLEGAL.twins);
    no(tried, guess('0014'), 0, "You've tried that one. It's guess 3.");
    expect(game.explainIllegal!(tried, guess('0012'), 0)).toBeNull();
  });
  it('leaves what it is given alone', () => {
    const freeze = <T>(x: T): T => {
      if (x && typeof x === 'object') Object.values(Object.freeze(x)).forEach(freeze);
      return x;
    };
    let s = freeze(start(QUICK));
    for (const [m, seat] of [[hide('4225'), 0], [hide('0012'), 1], [guess('0012'), 0], [guess('4225'), 1]] as [CbMove, Seat][]) s = freeze(game.apply(s, freeze(m), seat).state);
    expect(s.over).toEqual({ kind: 'draw', reason: 'level' });
  });
});

describe('words and codes', () => {
  it('encodes and decodes, notes included', () => {
    for (const m of [guess('0145'), hide('0012'), hide('0012', 'No crabs were harmed.'), hide('5555', '“Quotes”, "more" and  g0123')]) expect(decode(encode(m))).toEqual(m);
    expect(encode(hide('0012', 'No crabs were harmed.'))).toBe('s0012 No crabs were harmed.');
    for (const bad of ['', 'x0123', 'g012', 'g0189', 'g0123 note', 's0012 ', '0123']) expect(() => decode(bad), bad).toThrow();
  });
  it('tidies a note', () => {
    expect(tidyNote('  two \n lines ')).toBe('two lines');
    expect(tidyNote('   ')).toBeNull();
    expect(tidyNote('x'.repeat(80))).toHaveLength(60);
    const [e] = game.apply(start(), hide('0012', ' hi  there '), 0).events;
    expect(e).toEqual({ t: 'set', seat: 0, round: 0, note: 'hi there' });
  });
  it('tells what happened', () => {
    const say = (e: CbEvent): string => game.describe(e, NAMES);
    const row = { c: [0, 1, 4, 5], e: 1, n: 1 };
    expect(spell(row.c)).toBe('crab, fish, scallop, whelk');
    expect(say({ t: 'set', seat: 0, round: 0, note: null })).toBe('Sam hides a code for Robin.');
    expect(say({ t: 'set', seat: 0, round: 0, note: 'Boo' })).toBe('Sam hides a code for Robin: “Boo”');
    expect(say({ t: 'guess', seat: 1, round: 0, row })).toBe('Robin tries crab, fish, scallop, whelk: 1 snug, 1 adrift.');
    expect(say({ t: 'guess', seat: 1, round: 0, secret: { row: { ...row, e: 0, n: 0 } } })).toBe('Robin tries crab, fish, scallop, whelk: all at sea.');
    expect(say({ t: 'guess', seat: 1, round: 0, row: { ...row, e: 4, n: 0 } })).toBe("Robin tries crab, fish, scallop, whelk: that's it!");
    expect(say({ t: 'guess', seat: 1, round: 0 })).toBe("Robin is puzzling over Sam's code.");
    expect(say({ t: 'done', seat: 0, round: 0, end: 'cracked', used: 4 })).toBe('Sam cracks it in 4.');
    expect(say({ t: 'done', seat: 0, round: 0, secret: { end: 'cracked', used: 1 } })).toBe('Sam cracks it in one. Suspicious.');
    expect(say({ t: 'done', seat: 0, round: 0, end: 'held', used: 10 })).toBe("Robin's code holds. Ten guesses and still a secret.");
    expect(say({ t: 'done', seat: 1, round: 0 })).toBe("Robin has finished with Sam's code. No peeking until Sam is done too.");
    const round: { t: 'round'; round: number; points: [number, number] } = { t: 'round', round: 0, points: [0, 1] };
    expect(say({ ...round, winner: 1, counted: [5, 4], held: [false, false] })).toBe('Round 1 goes to Robin, 4 guesses to 5.');
    expect(say({ ...round, winner: 0, counted: [4, 11], held: [false, true] })).toBe('Round 1 goes to Sam, 4 guesses to not cracked.');
    expect(say({ ...round, winner: 'shared', counted: [4, 4], held: [false, false] })).toBe('Round 1 is shared, 4 guesses each.');
    expect(say({ ...round, winner: 'shared', counted: [11, 11], held: [true, true] })).toBe('Both codes held. Round 1 is shared.');
    expect(say({ t: 'match', winner: 1, reason: 'points', points: [1, 3] })).toBe('Robin takes the match, 3 – 1.');
    expect(say({ t: 'match', winner: 0, reason: 'guesses', points: [2, 2] })).toBe('Level on rounds, and Sam used fewer guesses. The match is theirs.');
    expect(say({ t: 'match', winner: null, reason: 'level', points: [2, 2] })).toBe('Level on rounds, level on guesses. You two think alike.');
  });
});

describe('what each of them may see', () => {
  it('says nothing about a round the viewer has not finished', () => {
    let seen = 0;
    for (let g = 0; seen < 200; g++) {
      let cur: SeedCursor = { seed: `view-${g}`, n: 0 };
      const draw = (max: number): number => {
        const [v, next] = nextInt(cur, max);
        cur = next;
        return v;
      };
      let s = start();
      for (let i = draw(40) + 1; i > 0 && !s.over; i--) {
        const to = game.toMove(s);
        const seat = to === 'both' ? (draw(2) as Seat) : to!;
        const now = step(s, seat)!;
        const rows = s.rounds[now.round]!.rows[seat];
        const list = now.t === 'set' || draw(3) ? game.legalMoves(s, seat) : candidates(s, rows).map((code): CbMove => ({ t: 'guess', code }));
        const { state, events } = game.apply(s, list[draw(list.length)]!, seat);
        for (const e of events) {
          const other = game.eventFor!(e, otherSeat(seat));
          if (e.t === 'guess' && e.secret) expect(other).toBeNull();
          if (e.t === 'done' && e.secret) expect(other).toEqual({ t: 'done', seat, round: e.round });
          if (other) expect(game.describe(other, NAMES)).not.toBe('');
          expect(game.eventFor!(e, seat)).toEqual(e);
        }
        s = state;
      }
      if (s.over) continue;
      seen += 1;
      for (const v of [0, 1] as const) {
        const view = game.viewFor!(s, v);
        const o = otherSeat(v);
        expect(game.viewFor!(view, v)).toEqual(view);
        expect(view.masked).toBe(true);
        expect([step(view, v), game.toMove(view)]).toEqual([step(s, v), game.toMove(s)]);
        s.rounds.forEach((q, r) => {
          const shown = view.rounds[r]!;
          expect([shown.codes[v], shown.rows[v], shown.ends[v], shown.notes]).toEqual([q.codes[v], q.rows[v], q.ends[v], q.notes]);
          if (q.ends[v] !== null) {
            expect(shown).toEqual(q);
            return;
          }
          expect(shown.codes[o]).toEqual(q.codes[o] && [HIDDEN, HIDDEN, HIDDEN, HIDDEN]);
          expect(shown.rows[o]).toEqual([]);
          expect(shown.ends[o]).toBe(q.ends[o] && 'sealed');
        });
      }
      const outside = game.viewFor!(s, 'spectator');
      s.rounds.forEach((q, r) => {
        if (!roundScore(s, r)) expect(outside.rounds[r]!.rows).toEqual([[], []]);
        else expect(outside.rounds[r]).toEqual(q);
      });
    }
  }, 60_000);
  it('opens everything once it is over', () => {
    const { s } = playMatch(QUICK, [[TWO, THREE]]);
    expect(game.viewFor!(s, 1)).toEqual({ ...s, masked: true });
  });
});

describe('played at random', () => {
  it.each([['classic', CLASSIC], ['quick', QUICK]] as const)('%s keeps every law of the table', (_n, rules) => {
    const r = fuzzSelfPlay(game, { games: 200, rules, seed: `cb-${_n}`, maxCommits: 66 });
    expect(r.finished).toBe(200);
  }, 240_000);
  it('ends with cracked codes when both think', () => {
    let cracked = 0;
    for (let g = 0; g < 100; g++) {
      let cur: SeedCursor = { seed: `think-${g}`, n: 0 };
      let s = start();
      let commits = 0;
      while (!s.over) {
        const seat = game.toMove(s) === 'both' ? ((commits % 2) as Seat) : (game.toMove(s) as Seat);
        const now = step(s, seat)!;
        const codes = candidates(s, now.t === 'set' ? [] : s.rounds[now.round]!.rows[seat]);
        const [at, next] = nextInt(cur, codes.length);
        cur = next;
        s = game.apply(s, { t: now.t, code: codes[at]! }, seat).state;
        commits += 1;
        expect(commits).toBeLessThanOrEqual(66);
      }
      cracked += s.rounds.flatMap((q) => q.ends).filter((e) => e === 'cracked').length;
      expect(digits(s.rounds[0]!.rows[0].at(-1)!.c)).toBe(digits(s.rounds[0]!.codes[1]!));
    }
    expect(cracked).toBeGreaterThan(400);
  }, 240_000);
});

it('is listed as a hidden game', () => {
  const row = TABLE_CATALOG.find((x) => x.id === game.id)!;
  expect([row.hidden, row.minCommitsEach, row.modes, row.presets.map((p) => p.id)]).toEqual([true, 2, ['partner'], ['classic', 'quick']]);
});
