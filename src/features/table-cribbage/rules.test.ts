import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, fuzzSelfPlay, otherSeat, type Seat } from '@/kits/table-core-kit';
import { cardCode, formatCards, parseCards, type CardId } from '@/kits/table-cards-kit';
import { possessive } from './content';
import { CLASSIC, currentCount, game, type CribEvent, type CribMove, type CribRules, type CribState } from './rules';

const p = parseCards;
const one = (code: string): CardId => p(code)[0]!;
const NAMES: [string, string] = ['Sam', 'Robin'];
const SHORT: CribRules = { target: 61, countIt: false };
const start = (rules = CLASSIC, seed = 'otter', firstSeat: Seat = 0): CribState => game.setup(rules, { seed, n: 0 }, { firstSeat });

/** Mid-deal: seat 0 leads, seat 1 deals, the cut is turned. */
function table(non: string, dealer: string, cut: string, crib: string, scores: [number, number] = [0, 0], rules = CLASSIC): CribState {
  const four = p(crib);
  const s = start(rules, 'table', 1);
  return {
    ...s, phase: 'play', turn: 0, hand: [p(non), p(dealer)], kept: [p(non), p(dealer)], laid: [four.slice(0, 2), four.slice(2)], cut: one(cut), turned: true,
    scores, head: [...scores],
  };
}

/** Plays a script of card codes and 'g', and returns the end with every event on the way. */
function run(s: CribState, script: string): { s: CribState; events: CribEvent[] } {
  const events: CribEvent[] = [];
  for (const word of script.split(' ')) {
    const seat = game.toMove(s) as Seat;
    const r = game.apply(s, word === 'g' ? { t: 'go' } : { t: 'play', card: one(word) }, seat);
    s = r.state;
    events.push(...r.events);
  }
  return { s, events };
}
const points = (events: CribEvent[]): string =>
  events.flatMap((e) => (e.t === 'score' ? [`${e.seat}${e.why}+${e.pts}`] : e.t === 'reset' ? ['/'] : [])).join(' ');
const shown = (events: CribEvent[]): string => events.flatMap((e) => (e.t === 'show' ? [e.pts] : [])).join(' ');

describe('scripted deals', () => {
  it.each([
    ['go, then last', table('TS JH 4C 2D', 'QC KD 9S 8S', '3H', 'AS 6D 7C 5H'), 'TS QC JH g 9S 4C 8S 2D g KD', '0run+3 0go+1 / 0go+1 / 1last+1', '8 0 7', [13, 8]],
    ['31 with a run', table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD'), '7S 8S 9C 7D KD 6C 8H 2H', '115+2 0run+3 131+2 1run+3 / 1last+1', '5 7 4', [8, 19]],
    ['go, then the other side carries on', table('7S 7H 7D 2C', '7C 4H 9S KD', 'JC', 'AS 3D 8H QD'), '7S 7C 7H 9S g 7D 4H 2C KD', '1pair+2 0pair+6 1go+1 / 1last+1', '6 0 0', [12, 4]],
    ['long runs, 31, then last', table('AS 2H 3C QD', '4H 5S 6D TC', '8C', '9S 9H JS KC'), 'AS 4H 3C 5S 2H 6D QD TC', '1run+3 015+2 0run+5 1run+6 031+2 / 1last+1', '5 7 2', [14, 19]],
  ] as const)('%s', (_, from, script, pegs, show, scores) => {
    const { s, events } = run(from, script);
    expect(points(events.slice(0, events.findIndex((e) => e.t === 'show')))).toBe(pegs);
    expect(shown(events)).toBe(show);
    expect(s.scores).toEqual(scores);
    expect([s.dealNo, s.dealer, s.phase]).toEqual([2, 0, 'toss']);
    expect(events.at(-1)).toMatchObject({ t: 'deal', no: 2, dealer: 0 });
    expect(game.toMove(s)).toBe('both');
  });

  it('stops the moment somebody gets home', () => {
    const d5 = run(table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', [120, 120]), '7S 8S');
    expect(d5.s.scores).toEqual([120, 121]);
    expect(game.outcome(d5.s)).toEqual({ kind: 'win', winner: 1, reason: 'play', margin: 1 });
    const d6 = run(table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', [118, 100]), '7S 8S 9C');
    expect(d6.s.scores).toEqual([121, 102]);
    expect(d6.events.at(-1)).toMatchObject({ t: 'score', seat: 0, why: 'run', at: 121 });
    expect(game.toMove(d6.s)).toBeNull();
    expect(game.legalMoves(d6.s, 0)).toEqual([]);
  });

  it('counts the leading hand first when both are nearly home', () => {
    const { s, events } = run(table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', [116, 105]), '7S 8S 9C 7D KD 6C 8H 2H');
    expect(game.outcome(s)).toMatchObject({ winner: 0, reason: 'hand' });
    expect(s.show!.parts).toHaveLength(1);
    expect(events.at(-1)).toMatchObject({ t: 'score', seat: 0, why: 'hand', pts: 2, full: 5, at: 121 });
    expect(s.show!.max).toEqual([5, 0]);
  });
});

describe('the cards of a seed never change', () => {
  it('deals the same three deals', () => {
    let s = start();
    const seen: string[] = [];
    for (let no = 1; no <= 3; no++) {
      while (s.dealNo < no) {
        const seat = game.toMove(s) === 'both' ? 0 : (game.toMove(s) as Seat);
        s = game.apply(s, game.legalMoves(s, seat)[0]!, seat).state;
      }
      seen.push([s.hand[otherSeat(s.dealer)], s.hand[s.dealer], [s.cut]].map(formatCards).join(' | '));
    }
    expect(seen).toEqual([
      '8C AD KH TD 9D 8S | 2S TS 9S 5S JH 5D | AC',
      '3D 6S JC 9H 7D JH | QH 2H AH 8S 5C TS | 2D',
      'TD 4S JD AS KS 5H | KH 7D AD 7S 4D AH | JS',
    ]);
  });

  it.each([
    ['otter', CLASSIC, [70, 72], 13, [121, 97], 0, 'hand', '33/68/20 21/52/24'],
    ['otter', SHORT, [39, 39], 7, [61, 57], 0, 'crib', '16/38/7 14/27/16'],
    ['kelp', CLASSIC, [76, 78], 14, [121, 108], 0, 'hand', '30/70/21 28/44/36'],
    ['pebble', { target: 61, countIt: true }, [39, 37], 6, [53, 61], 1, 'hand', '10/29/14 17/31/13'],
  ] as const)('%s plays out as recorded', (seed, rules, commits, deals, scores, winner, reason, tally) => {
    let s = start(rules, seed);
    const made = [0, 0];
    while (!s.over) {
      const due = game.toMove(s);
      const seat: Seat = due === 'both' ? 0 : due!;
      s = game.apply(s, game.legalMoves(s, seat)[0]!, seat).state;
      made[seat]!++;
    }
    expect(made).toEqual(commits);
    expect([s.dealNo, s.scores, s.over.winner, s.over.reason]).toEqual([deals, scores, winner, reason]);
    expect(s.tally.map((t) => `${t.peg}/${t.hand}/${t.crib}`).join(' ')).toBe(tally);
  });
});

/** Everything that must hold at any position. */
function healthy(s: CribState): void {
  const want = (ok: boolean, what: string): void => {
    if (!ok) throw new Error(`${what}: ${JSON.stringify(s)}`);
  };
  for (const k of [0, 1] as const) {
    want(s.scores[k] <= s.rules.target, 'past the target');
    want(s.scores[k] === s.head[k] + s.tally[k].peg + s.tally[k].hand + s.tally[k].crib, 'the tally adds up');
    const v = game.viewFor!(s, k);
    want(JSON.stringify(game.viewFor!(v, k)) === JSON.stringify(v), 'masking twice');
    want(JSON.stringify(game.legalMoves(v, k)) === JSON.stringify(game.legalMoves(s, k)), 'legal moves of a view');
    want(game.toMove(v) === game.toMove(s), 'toMove of a view');
    if (!s.over) want([v.hand, v.kept, v.laid].every((zone) => zone[otherSeat(k)].every((c) => c === HIDDEN)), 'the other hand is hidden');
    if (!s.over && !s.turned) want(v.cut === HIDDEN, 'the cut is hidden');
    if (!s.over) want(v.cur.seed === '', 'the seed is hidden');
    if (s.owes[k]) want(v.scores.join() === s.show!.before.join() && v.show!.parts.every((x) => x.pts === HIDDEN), 'a due count is hidden');
  }
  const cards = [...s.hand[0], ...s.hand[1], ...s.laid[0], ...s.laid[1], ...s.pile.map((x) => x.c), s.cut];
  want(cards.length === 13 && new Set(cards).size === 13, 'thirteen different cards');
  want(currentCount(s) <= 31, 'the count');
  want((game.toMove(s) === null) !== (game.outcome(s) === null), 'over or not');
  for (const m of [...game.legalMoves(s, 0), ...game.legalMoves(s, 1)]) want(JSON.stringify(game.decode!(game.encode!(m))) === JSON.stringify(m), 'codes');
}

/** The kit checks every law at every position, which takes a while: 1,000 matches each with CRIB_FULL=1. */
const LAWFUL = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CRIB_FULL === '1' ? 1000 : 60;

describe('random matches', () => {
  it.each([
    [CLASSIC, 320], [{ target: 121, countIt: true }, 370], [SHORT, 180], [{ target: 61, countIt: true }, 210],
  ] as [CribRules, number][])('%o ends within %i moves', { timeout: LAWFUL > 60 ? 6 * 3_600_000 : 240_000 }, (rules, maxCommits) => {
    const report = fuzzSelfPlay(game, { games: LAWFUL, rules, seed: 'cribbage', maxCommits });
    expect(report.finished).toBe(LAWFUL);
    expect(report.draws).toBe(0);
    // and a thousand without the kit looking over their shoulder
    let n = 1;
    for (let g = 0; g < 1000; g++) {
      let s = start(rules, `random${g}`, (g % 2) as Seat);
      let commits = 0;
      for (; !s.over; commits++) {
        n = (n * 48271) % 2147483647;
        const due = game.toMove(s);
        const seat: Seat = due === 'both' ? ((n % 2) as Seat) : due!;
        const moves = game.legalMoves(s, seat);
        s = game.apply(s, moves[(n >> 3) % moves.length]!, seat).state;
      }
      if (commits > maxCommits) throw new Error(`match ${g} took ${commits} moves`);
    }
  });

  it.each([CLASSIC, { target: 61, countIt: true }] as CribRules[])('%o stays healthy', { timeout: 120_000 }, (rules) => {
    let last: CribState | null = null;
    fuzzSelfPlay(game, {
      games: 60, rules, seed: 'health', maxCommits: 370,
      invariant(s: CribState) {
        healthy(s);
        const fresh = s.dealNo === 1 && s.phase === 'toss' && !s.laid[0].length && !s.laid[1].length;
        if (last && !fresh) for (const k of [0, 1] as const) if (s.scores[k] < last.scores[k]) throw new Error('a score fell');
        last = s;
      },
    });
  });

  it('pegs exactly what its events say', () => {
    for (let i = 0; i < 40; i++) {
      let s = start(i % 2 ? CLASSIC : { target: 61, countIt: true }, `events${i}`);
      let n = i;
      while (!s.over) {
        const due = game.toMove(s);
        const seat: Seat = due === 'both' ? ((n % 2) as Seat) : due!;
        const moves = game.legalMoves(s, seat);
        const r = game.apply(s, moves[(n = (n * 31 + 7) % 1009) % moves.length]!, seat);
        for (const k of [0, 1] as const) {
          const mine = r.events.filter((e) => e.t === 'score' && e.seat === k) as Extract<CribEvent, { t: 'score' }>[];
          expect(r.state.scores[k] - s.scores[k]).toBe(mine.reduce((sum, e) => sum + e.pts, 0));
          if (mine.length) expect(mine.at(-1)!.at).toBe(r.state.scores[k]);
        }
        s = r.state;
      }
    }
  });
});

describe('the discards', () => {
  const away: CribMove = { t: 'crib', slots: [0, 3] };
  it('may come in either order, and only the second turns the cut', () => {
    for (const first of [0, 1] as const) {
      const s = start();
      expect(game.toMove(s)).toBe('both');
      const a = game.apply(s, away, first);
      expect(a.events).toEqual([{ t: 'laid', seat: first }]);
      expect(game.toMove(a.state)).toBe(otherSeat(first));
      expect(game.legalMoves(a.state, first)).toEqual([]);
      expect(game.viewFor!(a.state, otherSeat(first)).laid[first]).toEqual([HIDDEN, HIDDEN]);
      const b = game.apply(a.state, away, otherSeat(first));
      expect(b.events[1]).toEqual({ t: 'cut', card: one('AC') });
      expect(game.toMove(b.state)).toBe(1); // seat 0 deals, so seat 1 leads
      expect(formatCards(b.state.laid[1])).toBe('8C TD');
    }
  });

  it('wait for a count that is due, seat by seat', () => {
    let s: CribState = { ...start({ target: 121, countIt: true }), owes: [true, true] };
    s.show = { dealNo: 0, dealer: 1, cut: one('KD'), parts: [], max: [4, 9], before: [3, 5], pegged: [0, 0], tallyBefore: s.tally };
    s.scores = [7, 14];
    expect(game.scores!(s)).toEqual([3, 5]);
    expect(game.toMove(s)).toBe('both');
    expect(game.legalMoves(s, 0)).toHaveLength(5);
    expect(() => game.apply(s, away, 0)).toThrow(IllegalMoveError);
    const counted = game.apply(s, { t: 'count', found: 3 }, 0);
    expect(counted.events).toEqual([{ t: 'counted', seat: 0, found: 3, of: 4 }]);
    s = game.apply(counted.state, away, 0).state;
    expect(game.toMove(s)).toBe(1);
    expect(game.legalMoves(s, 1)).toHaveLength(10);
    expect(game.viewFor!(s, 0).scores).toEqual([7, 14]);
    expect(game.viewFor!(s, 1).scores).toEqual([3, 5]);
    expect(game.scores!(s)).toEqual([3, 5]);
    s = game.apply(s, { t: 'count', found: 9 }, 1).state;
    expect(game.scores!(s)).toEqual([7, 14]);
    expect(game.toMove(s)).toBe(1);
    expect(game.apply(s, away, 1).state.phase).toBe('play');
  });

  it('win on a jack for a dealer who needs two', () => {
    const s = { ...start(), scores: [119, 0] as [number, number], head: [119, 0] as [number, number], cut: one('JD') };
    const r = game.apply(game.apply(s, away, 0).state, away, 1);
    expect(game.outcome(r.state)).toMatchObject({ winner: 0, reason: 'heels', margin: 121 });
    expect(r.events.map((e) => e.t)).toEqual(['laid', 'cut', 'score']);
  });
});

describe('what plays itself', () => {
  it('is a go and a last card, nothing else', () => {
    const none = { ...table('KD QH', '9S 8S', '3H', 'AS 6D 7C 5H'), pile: p('TS JH 5C').map((c) => ({ c, by: 1 as Seat })) };
    expect(game.forced!(none, 0)).toEqual({ t: 'go' });
    const last = { ...table('4D', '9S 8S', '3H', 'AS 6D 7C 5H') };
    expect(game.forced!(last, 0)).toEqual({ t: 'play', card: one('4D') });
    const oneFits = { ...none, hand: [p('KD QH 4D'), p('9S')] as [CardId[], CardId[]] };
    expect(game.legalMoves(oneFits, 0)).toHaveLength(1);
    expect(game.forced!(oneFits, 0)).toBeNull();
    expect(game.forced!(oneFits, 1)).toBeNull();
    expect(game.forced!({ ...start(), owes: [true, true], show: { max: [0, 0] } as never }, 0)).toBeNull();
    expect(game.forced!(start(), 0)).toBeNull();
  });

  it('never hides that a move shows something', () => {
    for (const m of [{ t: 'crib', slots: [0, 1] }, { t: 'play', card: 3 }, { t: 'go' }, { t: 'count', found: 2 }] as CribMove[]) expect(game.reveals!(start(), m)).toBe(true);
  });
});

describe('Head Start', () => {
  it.each([[121, 15], [61, 8]] as const)('to %i starts on %i', (target, pts) => {
    const s = game.setup({ target, countIt: false }, { seed: 'x', n: 0 }, { firstSeat: 0, headStart: { optionId: 'fifteen', forSeat: 1 } });
    expect(s.scores).toEqual([0, pts]);
    expect(s.head).toEqual([0, pts]);
  });
});

describe('words', () => {
  it('explains what cannot be done', () => {
    const s = { ...table('KD 4D', '9S 8S', '3H', 'AS 6D 7C 5H'), pile: p('TS JH 4C').map((c) => ({ c, by: 1 as Seat })) };
    const why = (m: CribMove, seat: Seat = 0): string | null => game.explainIllegal!(s, m, seat);
    expect(why({ t: 'play', card: one('KD') })).toBe('That would make 34. The count stops at 31.');
    expect(why({ t: 'go' })).toBe("You've still got one that fits.");
    expect(why({ t: 'play', card: one('2C') })).toBe("That one isn't in your hand.");
    expect(why({ t: 'crib', slots: [0, 1] })).toBe('Not just yet.');
    expect(why({ t: 'play', card: one('9S') }, 1)).toBe('Not just yet.');
    expect(() => game.apply(s, { t: 'play', card: one('KD') }, 0)).toThrow('That would make 34');
    expect(game.explainIllegal!(start(), { t: 'crib', slots: [1, 1] }, 0)).toBe('Two cards for the crib.');
  });

  it('tells a deal in plain lines', () => {
    const { events } = run(table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD'), '7S 8S 9C 7D KD 6C 8H 2H');
    const said = events.map((e) => game.describe(e, NAMES));
    expect(said.slice(0, 9)).toEqual([
      'Sam lays 7♠. Count 7.', 'Robin lays 8♠. Count 15.', 'Fifteen for 2.', 'Sam lays 9♣. Count 24.', 'Run of three for 3.', 'Robin lays 7♦. Count 31.',
      'Thirty-one for 2.', 'Run of three for 3.', 'Count starts again.',
    ]);
    expect(said.slice(-7)).toEqual(["Sam's hand: 5.", 'Now on 8.', "Robin's hand: 7.", 'Now on 15.', "Robin's crib: 4.", 'Now on 19.', "Deal 2. Sam's crib."]);
    expect(possessive('Iris')).toBe("Iris'");
  });

  it('keeps a count quiet until it has been done', () => {
    const { s, events } = run(table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', [0, 0], { target: 121, countIt: true }), '7S 8S 9C 7D KD 6C 8H 2H');
    const heard = events.flatMap((e) => game.eventFor!(e, 0) ?? []).map((e) => game.describe(e, NAMES));
    expect(heard.slice(-5)).toEqual(['Last card for 1.', "Sam's hand is down.", "Robin's hand is down.", "Robin's crib is down.", "Deal 2. Sam's crib."]);
    expect(s.owes).toEqual([true, true]);
    expect(s.show!.before).toEqual([3, 8]);
    expect(game.viewFor!(s, 0).tally).toEqual(s.show!.tallyBefore);
    expect(game.describe({ t: 'show', seat: 1, kind: 'crib', pts: 0 }, NAMES)).toBe("Robin's crib: nothing.");
    expect(game.describe({ t: 'counted', seat: 0, found: 14, of: 16 }, NAMES)).toBe('Sam spotted 14 of 16.');
  });

  it('writes codes that name no hidden card, and reads only its own', () => {
    expect(game.encode!({ t: 'crib', slots: [0, 3] })).toBe('c:03');
    expect(game.encode!({ t: 'play', card: one('7H') })).toBe('p:7H');
    expect(game.decode!('n:14')).toEqual({ t: 'count', found: 14 });
    for (const bad of ['', 'c:33', 'c:51', 'p:1H', 'x', 'n:']) expect(() => game.decode!(bad)).toThrow();
    expect(cardCode(one('TS'))).toBe('TS');
  });
});
