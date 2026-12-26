import { describe, expect, it } from 'vitest';
import { HIDDEN, SUITS, cardId, freshDeck, parseCards, rankOf } from '@/kits/table-cards-kit';
import type { Suit } from '@/kits/table-cards-kit';
import { IllegalMoveError, catalogEntry, fuzzSelfPlay, otherSeat, replay } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { TABLE_LINE, WHY } from './content';
import { coach, followLine } from './lines';
import { COACH } from './content';
import { CLASSIC, decode, encode, explainIllegal, fits, game, legalMoves, total, viewFor } from './rules';
import type { CrazyEvent, CrazyMove, CrazyRules, CrazyState } from './rules';

const SINGLE: CrazyRules = { ...CLASSIC, length: 'single' };
const NAMES: [string, string] = ['Sam', 'Robin'];
const cards = parseCards;
const start = (seed: string, rules: CrazyRules = CLASSIC, firstSeat: Seat = 0): CrazyState => game.setup(rules, { seed, n: 0 }, { firstSeat });
const codes = (s: CrazyState, seat: Seat = s.turn): string[] => legalMoves(s, seat).map(encode);

/** A hand-built position: seat 0 to move, nothing drawn yet. The top of the stock and pile is the last card given. */
function position(o: { h0: string; h1: string; pile: string; stock?: string; named?: Suit; by?: Seat; rules?: CrazyRules } & Partial<Omit<CrazyState, 'pile' | 'stock' | 'named' | 'rules'>>): CrazyState {
  const { h0, h1, pile, stock = '', named, by, rules = SINGLE, ...rest } = o;
  const p = cards(pile);
  const suits: Suit[] = [...SUITS];
  return {
    ...start('built', rules), hands: [cards(h0), cards(h1)], pile: p, stock: cards(stock), eights: [0, 0],
    suit: named ?? suits[Math.floor(p[p.length - 1]! / 13)]!, named: named !== undefined, namedBy: named === undefined ? null : (by ?? 1), ...rest,
  };
}
const run = (s: CrazyState, ...moves: string[]): { state: CrazyState; events: CrazyEvent[] } => {
  let state = s;
  let events: CrazyEvent[] = [];
  for (const m of moves) ({ state, events } = game.apply(state, decode(m), state.turn));
  return { state, events };
};

describe('the deal', () => {
  it.each([
    ['otter', 'TH 7C JC 5C 7H 9S TD', '5D 8D 7S 8S 2D KC 3H', 'JS', '4H 9C 6D KD AC'],
    ['cove', 'AD JH 8H 8D 8C TS 9S', '2H KC QS TD 3C 5H 4D', '4C', '3D 6C KD TH 9D'],
    ['tide', '5H 8C 9S 8S 5D 6H JC', '2C 2D KC KH 5S QC 6S', 'AD', '5C 8D QH KD JH'],
    ['shell44', 'KC 3H 8S 5S KH 2H 7C', '9D TH JD TC 8H 9C 4S', '7S', 'KS 2C 2D JS AS'],
  ])('from "%s" is the golden one', (seed, h0, h1, top, next) => {
    const s = start(seed);
    expect(s.hands).toEqual([cards(h0), cards(h1)]);
    expect(s.pile).toEqual(cards(top));
    expect(s.stock).toHaveLength(37);
    expect(s.stock.slice(-5).reverse()).toEqual(cards(next));
    expect(s.named).toBe(false);
    const swapped = start(seed, CLASSIC, 1);
    expect(swapped).toEqual({ ...s, hands: [s.hands[1], s.hands[0]], eights: [s.eights[1], s.eights[0]], starter: 1, turn: 1 });
  });
  it('leaves the cursor where the shuffle ended, and buries an eight in the middle', () => {
    expect(start('otter').cur).toEqual({ seed: 'otter/hand1', n: 51 });
    expect(start('otter').root).toEqual({ seed: 'otter', n: 0 });
    expect(start('shell44').stock[18]).toBe(cards('8D')[0]);
  });
  it('fills in rules it was not told about', () => {
    expect(game.setup({ length: '50' } as CrazyRules, { seed: 'x', n: 0 }, { firstSeat: 0 }).rules).toEqual({ ...CLASSIC, length: '50' });
  });
});

describe('whole hands', () => {
  const play = (seed: string, text: string): CrazyState => {
    const moves = text.split(', ').map((m) => ({ seat: Number(m[0]) as Seat, move: decode(m.slice(2)) }));
    return replay(game, SINGLE, seed, 0, moves);
  };
  it('otter: seat 1 goes out', () => {
    const s = play('otter',
      '0 p:JC, 1 p:KC, 0 p:7C, 1 p:7S, 0 p:7H, 1 p:3H, 0 p:TH, 1 p:8S>D, 0 p:TD, 1 p:5D, 0 p:5C, 1 p:8D>D, 0 d, 0 d, 0 d, 0 p:6D, 1 p:2D');
    expect(s.log).toEqual([
      { hand: 1, winner: 1, why: 'out', points: 22, last: cards('2D')[0], left: [cards('9S 4H 9C'), []], drew: [3, 0], reshuffles: 0 },
    ]);
    expect(s.scores).toEqual([0, 22]);
    expect(game.outcome(s)).toEqual({ kind: 'win', winner: 1, reason: 'went out first', margin: 22 });
  });
  it('cove: seat 0 goes out', () => {
    const s = play('cove',
      '0 p:8H>S, 1 p:QS, 0 p:TS, 1 p:TD, 0 p:AD, 1 p:4D, 0 p:8D>S, 1 d, 1 d, 1 d, 1 x, 0 p:9S, 1 d, 1 d, 1 p:9D, 0 p:8C>H, 1 p:TH, 0 p:JH');
    expect(s.hands[1]).toEqual(cards('2H KC 3C 5H 3D 6C KD'));
    expect(s.scores).toEqual([39, 0]);
  });
  it('tide: out on an eight, with no suit named', () => {
    const s = play('tide',
      '0 p:5D, 1 p:5S, 0 p:5H, 1 p:KH, 0 p:6H, 1 p:6S, 0 p:9S, 1 d, 1 d, 1 p:8D>C, 0 p:JC, 1 p:QC, 0 p:8S>S, 1 d, 1 d, 1 d, 1 x, 0 p:8C');
    expect(s.hands[1]).toEqual(cards('2C 2D KC 5C QH KD JH'));
    expect(s.scores).toEqual([49, 0]);
    expect(s.log[0]!.last).toBe(cards('8C')[0]);
    expect(s.named).toBe(false);
  });
});

describe('built positions', () => {
  it('P1: an empty stock is refilled from under the top card', () => {
    const s = position({ h0: '4S 9D', h1: 'KC 2C', pile: '3H 7C TC QC 5H' });
    expect(codes(s)).toEqual(['d']);
    const { state, events } = run(s, 'd');
    expect(events.map((e) => e.t)).toEqual(['reshuffle', 'draw']);
    expect(events[0]).toMatchObject({ count: 4, times: 1 });
    expect(state).toMatchObject({ reshuffles: 1, pile: cards('5H'), turn: 0, suit: 'hearts' });
    expect(state.stock).toHaveLength(3);
    expect(cards('3H 7C TC QC')).toContain(state.hands[0][2]);
  });
  it('P1b: a named suit survives the reshuffle', () => {
    const s = position({ h0: '4S 9D', h1: 'KC 2C', pile: '3H 7C TC QC 8H', named: 'diamonds' });
    expect(run(s, 'd').state).toMatchObject({ suit: 'diamonds', named: true, namedBy: 1, pile: cards('8H') });
  });
  it('P2: two dry passes stop the hand, and the lighter one takes the difference', () => {
    const s = position({ h0: '4S 9D', h1: 'KC 2C', pile: '5H' });
    expect(codes(s)).toEqual(['x']);
    const once = run(s, 'x').state;
    expect(once).toMatchObject({ turn: 1, dryPasses: 1, phase: 'play' });
    expect(codes(once)).toEqual(['x']);
    const { state, events } = run(once, 'x');
    expect(events.map((e) => e.t)).toEqual(['pass', 'hand']);
    expect(state.scores).toEqual([0, 1]);
    expect(state.log[0]).toMatchObject({ winner: 1, why: 'count', points: 1, last: null, left: [cards('4S 9D'), cards('KC 2C')] });
    expect(game.outcome(state)).toEqual({ kind: 'win', winner: 1, reason: 'had the lighter hand', margin: 1 });
  });
  it('P3: a tie scores nothing', () => {
    const { state } = run(position({ h0: '4S 9D', h1: 'KC 3S', pile: '5H' }), 'x', 'x');
    expect(state.scores).toEqual([0, 0]);
    expect(state.log[0]).toMatchObject({ winner: null, points: 0 });
    expect(game.outcome(state)).toEqual({ kind: 'draw', reason: 'level on points' });
  });
  it('P4: after two reshuffles, whoever can play must', () => {
    expect(codes(position({ h0: '4S 9H', h1: 'KC 2C', pile: '2S 3S 5H', reshuffles: 2 }))).toEqual(['p:9H']);
  });
  it('P5: after an eight only the named suit or another eight', () => {
    const s = position({ h0: '4S 8C', h1: 'KC 2C', pile: '3H 8H', named: 'diamonds', stock: 'AS' });
    expect(codes(s)).toEqual(['p:8C>S', 'p:8C>H', 'p:8C>D', 'p:8C>C', 'd']);
    expect(fits(s, cards('4H')[0]!)).toBe(false); // the eight's own suit counts for nothing
    expect(fits(s, cards('4D')[0]!)).toBe(true);
  });
  it('P6: a last eight names nothing and takes the other hand', () => {
    const s = position({ h0: '8C', h1: 'KC 8D 4S AS', pile: '3H', stock: '2S' });
    expect(codes(s)).toEqual(['p:8C', 'd']);
    const { state, events } = run(s, 'p:8C');
    expect(state.scores).toEqual([65, 0]);
    expect(events.map((e) => e.t)).toEqual(['play', 'hand']);
    expect(events[0]).toMatchObject({ suit: null, left: 0 });
  });
});

describe('a turn', () => {
  const stock = '2S 3S 4S 5S';
  it('offers three draws, then play or pass', () => {
    let s = position({ h0: '7H 9C 2D', h1: 'KC 2C', pile: '5H', stock });
    expect(codes(s)).toEqual(['p:7H', 'd']); // drawing is allowed while something fits
    s = run(s, 'd', 'd').state;
    expect(codes(s)).toEqual(['p:5S', 'p:7H', 'd']);
    s = run(s, 'd').state;
    expect(codes(s)).toEqual(['p:5S', 'p:7H', 'x']);
    expect(game.forced!(s, 0)).toBeNull();
    expect(run(s, 'x').state).toMatchObject({ turn: 1, drawn: 0, dryPasses: 0 });
  });
  it('forces a pass only when nothing else is left, and never a draw or a card', () => {
    const stuck = position({ h0: '9C 2D', h1: 'KC 2C', pile: '5H', stock: '2S 3S 4S' });
    expect(game.forced!(stuck, 0)).toBeNull();
    expect(game.forced!(run(stuck, 'd', 'd', 'd').state, 0)).toEqual({ t: 'pass' });
    expect(game.forced!(run(stuck, 'd', 'd', 'd').state, 1)).toBeNull();
    expect(game.forced!(position({ h0: '4S 9H', h1: 'KC 2C', pile: '2S 3S 5H', reshuffles: 2 }), 0)).toBeNull();
  });
  it('lets me pass after a draw that emptied the stock for good', () => {
    const s = position({ h0: '7H 9C', h1: 'KC 2C', pile: '3S 5H', stock: '2S', reshuffles: 2 });
    expect(codes(run(s, 'd').state)).toEqual(['p:7H', 'x']);
    expect(run(s, 'd', 'x').state.dryPasses).toBe(0);
  });
  it('starts the count of dry passes again after a play', () => {
    const s = position({ h0: '4S 9D', h1: 'KH 2C 3C', pile: '5H' });
    const after = run(s, 'x', 'p:KH').state;
    expect(after.dryPasses).toBe(0);
  });
  it('matches a number across suits', () => {
    const s = position({ h0: '5C 9C 2D', h1: 'KC 2C', pile: '5H', stock });
    expect(codes(s)).toEqual(['p:5C', 'd']);
    expect(run(s, 'p:5C').state).toMatchObject({ suit: 'clubs', named: false, turn: 1 });
  });
  it('remembers what a seat last drew on, until it can follow that suit', () => {
    const s = position({ h0: '9C 2D 8S 3C', h1: 'KC 2C 8D', pile: '5H', stock });
    const drew = run(s, 'd').state;
    expect(drew.wants).toEqual(['hearts', null]);
    expect(run(drew, 'p:8S>H').state.wants).toEqual([null, null]);
    expect(run(drew, 'p:8S>C').state.wants).toEqual(['hearts', null]);
  });
});

describe('ending the game', () => {
  const near = (length: CrazyRules['length'], scores: [number, number], o: Partial<Pick<CrazyState, 'wants' | 'drew' | 'eights' | 'handNo' | 'turn'>> = {}): CrazyState =>
    position({ h0: '7H', h1: 'KC 2C', pile: '5H', stock: 'AS', rules: { ...CLASSIC, length }, scores, ...o }); // going out takes 12
  it('stops exactly at the target, or past it', () => {
    for (const [length, before] of [['100', 88], ['100', 95], ['50', 38], ['50', 49]] as const) {
      const { state } = run(near(length, [before, 20]), 'p:7H');
      expect(state.phase).toBe('over');
      expect(game.toMove(state)).toBeNull();
      expect(game.outcome(state)).toEqual({ kind: 'win', winner: 0, reason: `first to ${length}`, margin: before + 12 - 20 });
    }
  });
  it('goes on below the target: whoever did not win deals and starts', () => {
    const { state } = run(near('100', [87, 60]), 'p:7H');
    expect(state).toMatchObject({ phase: 'between', turn: 1, handNo: 1 });
    expect(game.outcome(state)).toBeNull();
    expect(codes(state)).toEqual(['n']);
    expect(legalMoves(state, 0)).toEqual([]);
    const next = run(state, 'n');
    expect(next.state).toMatchObject({ phase: 'play', handNo: 2, starter: 1, turn: 1, drew: [0, 0], reshuffles: 0, wants: [null, null] });
    expect(next.state.cur.seed).toBe('built/hand2');
    expect(next.events).toEqual([{ t: 'deal', hand: 2, starter: 1, start: next.state.pile[0], buried: 0 }]);
  });
  it('after a tied hand the other seat starts', () => {
    for (const starter of [0, 1] as const) {
      const tied = run(position({ h0: '4S 9D', h1: 'KC 3S', pile: '5H', rules: CLASSIC, starter }), 'x', 'x').state;
      expect(tied).toMatchObject({ phase: 'between', turn: otherSeat(starter) });
    }
  });
  it('stops after twelve hands', () => {
    const last = { handNo: 12 };
    expect(game.outcome(run(near('100', [10, 60], last), 'p:7H').state)).toEqual({ kind: 'win', winner: 1, reason: 'ahead after twelve hands', margin: 38 });
    expect(game.outcome(run(near('100', [10, 22], last), 'p:7H').state)).toEqual({ kind: 'draw', reason: 'level on points' });
    expect(run(near('100', [10, 22], { handNo: 11 }), 'p:7H').state.phase).toBe('between');
  });
  it('counts eights as fifty and pictures as ten', () => expect(total(cards('8S KD 3C AS TH'))).toBe(74));
});

describe('hidden cards', () => {
  it('masks the other hand and the stock, and nothing else', () => {
    const s = start('otter');
    const v = viewFor(s, 0);
    expect(v).toEqual({ ...s, hands: [s.hands[0], Array(7).fill(HIDDEN)], stock: Array(37).fill(HIDDEN), eights: [s.eights[0], -1] });
    expect(viewFor(v, 0)).toEqual(v);
    expect(viewFor(s, 'spectator')).toMatchObject({ hands: [Array(7).fill(HIDDEN), Array(7).fill(HIDDEN)], eights: [-1, -1] });
  });
  it('shows everything once it is over', () => {
    const s = run(position({ h0: '7H', h1: 'KC 2C', pile: '5H', stock: 'AS' }), 'p:7H').state;
    expect(viewFor(s, 1)).toEqual(s);
  });
  it('keeps the cards left between hands public, but not the stock', () => {
    const s = run(position({ h0: '7H', h1: 'KC 2C', pile: '5H', stock: 'AS', rules: CLASSIC }), 'p:7H').state;
    expect(viewFor(s, 0).log[0]!.left).toEqual([[], cards('KC 2C')]);
    expect(viewFor(s, 0).stock).toEqual([HIDDEN]);
  });
  it('is known to the catalog as a hidden game', () => {
    expect(catalogEntry('table-crazy-eights')?.hidden).toBe(true);
    expect(game.viewFor).toBeTypeOf('function');
  });
});

describe('events', () => {
  it('keep a drawn card secret', () => {
    const { events } = run(start('otter'), 'd');
    expect(events).toEqual([{ t: 'draw', seat: 0, nth: 1, stock: 36, secret: { card: cards('4H')[0] } }]);
  });
  it('tell a play, then the last card or the end of the hand', () => {
    const s = position({ h0: '7H 8C', h1: 'KC 2C', pile: '5H', stock: 'AS' });
    expect(run(s, 'p:7H').events).toEqual([{ t: 'play', seat: 0, card: cards('7H')[0], suit: null, left: 1 }, { t: 'last', seat: 0 }]);
    expect(run(s, 'p:8C>S').events[0]).toMatchObject({ suit: 'spades' });
  });
  it('read as sentences', () => {
    const say = (e: CrazyEvent): string => game.describe(e, NAMES);
    const c = (x: string): number => cards(x)[0]!;
    expect(say({ t: 'play', seat: 0, card: c('7H'), suit: null, left: 3 })).toBe('Sam plays the seven of hearts.');
    expect(say({ t: 'play', seat: 0, card: c('8S'), suit: 'diamonds', left: 3 })).toBe('Sam plays the eight of spades and names diamonds.');
    expect(say({ t: 'last', seat: 0 })).toBe('Sam is down to one card.');
    expect(say({ t: 'draw', seat: 1, nth: 1, stock: 4 })).toBe('Robin draws a card.');
    expect(say({ t: 'draw', seat: 1, nth: 1, stock: 4, secret: { card: c('4H') } })).toBe('Robin draws the four of hearts.');
    expect(say({ t: 'reshuffle', count: 4, times: 1 })).toBe('The pile is shuffled into a fresh stock.');
    expect(say({ t: 'pass', seat: 1, dry: false })).toBe('Robin passes.');
    expect(say({ t: 'pass', seat: 1, dry: true })).toBe('Nothing to draw, so Robin passes.');
    const hand = { t: 'hand', hand: 1, left: [[], []], scores: [0, 0] } as const;
    const e = (o: object): CrazyEvent => ({ ...hand, ...o }) as unknown as CrazyEvent;
    expect(say(e({ winner: 0, why: 'out', points: 63 }))).toBe('Sam goes out and takes 63 points.');
    expect(say(e({ winner: 0, why: 'count', points: 7 }))).toBe("Neither of you can move. Sam's hand is lighter by 7.");
    expect(say(e({ winner: null, why: 'count', points: 0 }))).toBe("Neither of you can move, and it's a tie. No points this time.");
    expect(say({ t: 'deal', hand: 4, starter: 1, start: c('JS'), buried: 0 })).toBe('Hand 4. Robin starts on the jack of spades.');
    expect(say({ t: 'deal', hand: 4, starter: 1, start: c('JS'), buried: 1 })).toBe(
      'Hand 4. Robin starts on the jack of spades. An eight came up first and went back into the stock.');
    expect(say({ t: 'deal', hand: 4, starter: 1, start: c('JS'), buried: 2 })).toContain('Two eights came up first');
  });
});

describe('what a move shows', () => {
  it('only an ordinary play can be taken back', () => {
    const s = position({ h0: '7H 8C', h1: 'KC 2C', pile: '5H', stock: 'AS' });
    expect(game.reveals!(s, decode('p:7H'))).toBe(false);
    expect(game.reveals!(s, decode('p:8C>S'))).toBe(false);
    for (const m of ['d', 'x', 'n']) expect(game.reveals!(s, decode(m))).toBe(true);
    expect(game.reveals!(position({ h0: '7H', h1: 'KC 2C', pile: '5H' }), decode('p:7H'))).toBe(true);
  });
});

describe('move codes', () => {
  it('survive the round trip', () => {
    const all: CrazyMove[] = [
      ...freshDeck().map((card): CrazyMove => ({ t: 'play', card })),
      ...SUITS.flatMap((of) => SUITS.map((suit): CrazyMove => ({ t: 'play', card: cardId(of, 8), suit }))),
      { t: 'draw' }, { t: 'pass' }, { t: 'next' },
    ];
    for (const m of all) {
      expect(decode(encode(m))).toEqual(m);
      expect(encode(m).length).toBeLessThanOrEqual(6);
    }
    expect(encode({ t: 'play', card: cardId('spades', 8), suit: 'hearts' })).toBe('p:8S>H');
    expect(() => decode('p:1H')).toThrow(SyntaxError);
  });
});

describe('refusals', () => {
  const s = position({ h0: '2C 8D 7S', h1: 'KC 2C', pile: '7H', stock: '2S 3S 4S 5S' });
  const why = (at: CrazyState, m: string | object, names?: [string, string]): string => explainIllegal(at, typeof m === 'string' ? decode(m) : m, at.turn, names);
  it('say why, kindly', () => {
    expect(why(s, 'p:2C')).toBe("That's a club. We're on hearts, or any seven.");
    expect(why(s, 'p:8D')).toBe(WHY.nameSuit);
    expect(why(s, 'x')).toBe('You can still draw a card.');
    const three = { ...s, drawn: 3 };
    expect(why(three, 'd')).toBe("That's three cards this turn. Play one or pass.");
    const dry = { ...s, stock: [] };
    expect(why(dry, 'd')).toBe('The stock has run dry for this hand.');
    expect(why(dry, 'x')).toBe('One of your cards fits, so that one has to go.');
    for (const odd of [{}, 7, null, { t: 'jump' }, { t: 'next' }, { t: 'play', card: 51 }]) expect(why(s, odd as object)).toBe("That one's not on just now.");
  });
  it('say who asked for the suit', () => {
    const named = position({ h0: '2C 8D 7S', h1: 'KC 2C', pile: '7H 8C', named: 'spades', stock: '2S' });
    expect(why(named, 'p:2C', NAMES)).toBe('Robin asked for spades. A spade or an eight will do.'); // a club, on the eight of clubs
    expect(why(named, 'p:2C')).toBe('The eight asks for spades. A spade or an eight will do.');
    expect(why({ ...named, namedBy: 0 }, 'p:2C', NAMES)).toBe('You asked for spades. A spade or an eight will do.');
  });
  it('are thrown by apply', () => {
    for (const m of ['p:2C', 'p:8D', 'x', 'n', 'p:KD']) expect(() => game.apply(s, decode(m), 0)).toThrow(IllegalMoveError);
    expect(() => game.apply(s, decode('d'), 1)).toThrow(IllegalMoveError);
    expect(() => game.apply(s, { t: 'play', card: cards('7S')[0]!, suit: 'spades' }, 0)).toThrow(IllegalMoveError);
  });
});

describe('the line under the pile', () => {
  const at = (o: Parameters<typeof position>[0], me: Seat = 0): string => followLine(viewFor(position(o), me), me, NAMES);
  const base = { h0: '2H 9C', h1: 'KC 2C', pile: '7H', stock: '2S' };
  it('covers every situation', () => {
    expect(at(base)).toBe('Follow hearts, or play any seven.');
    expect(at({ ...base, h0: '2S 9C', pile: '8H', named: 'spades' })).toBe('Robin named spades. Spades or an eight.');
    expect(at({ ...base, h0: '2S 9C', pile: '8H', named: 'spades', by: 0 })).toBe('You named spades. Spades or an eight.');
    expect(at({ ...base, pile: '8H', named: 'spades', by: 0, turn: 1 })).toBe('You named spades.');
    expect(at({ ...base, h0: '9C' })).toBe('Nothing fits. Draw a card.');
    expect(at({ ...base, drawn: 3 })).toBe('Play it, or pass.');
    expect(at({ ...base, stock: '' })).toBe('No cards left to draw. Play what you have.');
    expect(at({ ...base, turn: 1 })).toBe('Robin is following hearts.');
    expect(at({ ...base, h0: '9C', drawn: 3 })).toBe(TABLE_LINE.passAfterDraws);
    expect(at({ ...base, h0: '9C', stock: '' })).toBe(TABLE_LINE.pass);
    expect(at({ ...base, phase: 'between' })).toBe('');
  });
});

describe('the coach', () => {
  const at = (o: Partial<Parameters<typeof position>[0]>): string | null =>
    coach(position({ h0: '2H 9C', h1: 'KC 2C 3C 4C', pile: '7H', stock: '2S', ...o }), 0);
  it('picks one line per position', () => {
    expect(at({ h0: '2H 8C' })).toBe(COACH.keepEight);
    expect(at({ h0: '2C 8C', h1: 'KC 2C 3C' })).toBe(COACH.costly);
    expect(at({})).toBe(COACH.nameMost);
    expect(at({ pile: '3H 7H' })).toBe(COACH.raised);
    expect(at({ phase: 'between' })).toBeNull();
  });
});

describe('random play', () => {
  let commits = 0;
  const invariant = (s: CrazyState): void => {
    commits += 1;
    const all = [...s.hands[0], ...s.hands[1], ...s.stock, ...s.pile];
    if (all.length !== 52 || new Set(all).size !== 52) throw new Error('52 cards, each once');
    if (s.named && rankOf(s.pile[s.pile.length - 1]!) !== 8) throw new Error('named without an eight');
    if (s.named !== (s.namedBy !== null)) throw new Error('named by nobody');
    if (s.drawn > 3 || s.reshuffles > 2) throw new Error('too many draws or reshuffles');
    for (const seat of [0, 1] as const) {
      const v = viewFor(s, seat);
      if (JSON.stringify(legalMoves(v, seat)) !== JSON.stringify(legalMoves(s, seat))) throw new Error('the view plays differently');
      const hidden = s.phase === 'over' ? [] : [...v.hands[otherSeat(seat)], ...v.stock];
      if (hidden.some((c) => c !== HIDDEN)) throw new Error('a hidden card shows');
    }
    if (s.phase !== 'over' && legalMoves(s, s.turn).length === 0) throw new Error('stuck');
  };
  it('finishes 300 single hands', () => {
    const r = fuzzSelfPlay(game, { games: 300, rules: SINGLE, seed: 'ce-single', maxCommits: 7000, invariant });
    expect(r.finished).toBe(300);
    expect(r.longest).toBeLessThanOrEqual(570);
  }, 300_000);
  it('finishes 40 games to 100', () => {
    const r = fuzzSelfPlay(game, { games: 40, rules: CLASSIC, seed: 'ce-classic', maxCommits: 7000, invariant });
    expect(r.finished).toBe(40);
    expect(commits).toBeGreaterThan(10_000);
  }, 600_000);
});
