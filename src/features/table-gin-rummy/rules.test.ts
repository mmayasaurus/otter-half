import { describe, expect, it } from 'vitest';
import { HIDDEN, IllegalMoveError, catalogEntry, fuzzSelfPlay, otherSeat, type Seat } from '@/kits/table-core-kit';
import { formatCards, parseCards } from '@/kits/table-cards-kit';
import { HEADLINES } from './content';
import { NAMES, VECTORS, play, position, readyToKnock } from './dev/positions';
import { CLASSIC, HEAD_START, MAX_DEALS, MAX_TURNS, decode, encode, game, headline, knockOptions, type GinEvent, type GinMove, type GinRules, type GinState } from './rules';
import { best } from './showdown';

const start = (seed = 'gin-1', rules: Partial<GinRules> = {}, firstSeat: Seat = 0, forSeat?: Seat): GinState =>
  game.setup({ ...CLASSIC, ...rules }, { seed, n: 0 }, forSeat === undefined ? { firstSeat } : { firstSeat, headStart: { forSeat, optionId: 'plus-20' } });
const legal = (s: GinState, seat: Seat = s.turn): string[] => game.legalMoves(s, seat).map(encode);
const card = (code: string): number => parseCards(code)[0]!;
const tryIt = (s: GinState, code: string): string => {
  try {
    game.apply(s, decode(code), s.turn);
  } catch (e) {
    if (e instanceof IllegalMoveError) return e.reason;
    throw e;
  }
  return 'fine';
};
const eventsOf = (s: GinState, code: string): GinEvent[] => game.apply(s, decode(code), s.turn).events;

/** 52 different cards in play, and every point accounted for. */
function sound(s: GinState): void {
  // plain throws: `expect` a few hundred thousand times is most of the running time
  if (!s.end && new Set([...s.hands[0], ...s.hands[1], ...s.stock, ...s.discard]).size !== 52) throw new Error('a card went missing');
  for (const seat of [0, 1] as const) if (s.lines.reduce((n, l) => n + (l.to === seat ? l.points : 0), 0) !== s.score[seat]) throw new Error('points went missing');
}

describe('the deal', () => {
  it('matches the golden deals', () => {
    const a = start('gin-1');
    expect(formatCards(a.hands[0])).toBe('QH JD 4S QS 6C 2H 7D 6S 7S 9C');
    expect(formatCards(a.hands[1])).toBe('TH KH 5S 3S 3C KD 7C 5H 2S 9H');
    expect(formatCards(a.discard)).toBe('JH');
    expect(formatCards(a.stock.slice(-4).reverse())).toBe('KS AH 4H QC');
    expect(a.stock).toHaveLength(31);
    expect(a.hands.map((h) => best(h).total)).toEqual([71, 64]);
    const b = start('gin-2');
    expect(formatCards(b.hands[0])).toBe('8D AD QD KS 4S 9H QC 6C 7S 7D');
    expect(formatCards(b.hands[1])).toBe('2D TS JD JS KD QH 6H QS KH 8S');
    expect([formatCards(b.discard), formatCards(b.stock.slice(-4).reverse())]).toEqual(['AS', '9C 9S 7H AH']);
    expect(b.hands.map((h) => best(h).total)).toEqual([72, 56]);
  });

  it('opens with the offer: take or pass, first one, then the other, then the stock', () => {
    const s = start();
    expect([s.turn, s.dealer, legal(s), legal(s, 1)]).toEqual([0, 1, ['t', 'p'], []]);
    const once = play(s, 'p');
    expect([once.turn, legal(once)]).toEqual([1, ['t', 'p']]);
    const twice = play(once, 'p');
    expect([twice.turn, twice.phase, legal(twice)]).toEqual([0, 'draw', ['d']]);
    expect(tryIt(twice, 't')).toBe('You both passed on that one. This draw is from the stock.');
    const drawn = play(twice, 'd');
    expect([drawn.hands[0].at(-1), drawn.stock.length]).toEqual([card('KS'), 30]);
  });

  it('may cover the passed card, and then it is an ordinary pile', () => {
    const s = play(start(), 'p', 'p', 'd', 'x:KS');
    expect([s.turn, s.phase, legal(s)]).toEqual([1, 'draw', ['d', 't']]);
  });

  it('gives the dealer the first card after one pass, and the next go to the other', () => {
    const s = play(start(), 'p', 't');
    expect([s.turn, s.phase, s.took]).toEqual([1, 'shed', card('JH')]);
    const next = play(s, 'x:KH');
    expect([next.turn, legal(next)]).toEqual([0, ['d', 't']]);
  });

  it('asks nobody to pass with "Straight in"', () => {
    const s = start('gin-1', { upcard: 'open' });
    expect([s.phase, legal(s)]).toEqual(['draw', ['d', 't']]);
    fuzzSelfPlay(game, { games: 3, rules: s.rules, seed: 'open', maxCommits: 150, invariant: (x) => expect(x.phase).not.toBe('offer') });
  });
});

describe('letting go and knocking', () => {
  it('never hands back the card just taken, but does let the drawn one go', () => {
    const s = play(start(), 't');
    expect(legal(s)).not.toContain('x:JH');
    expect(legal(s)).toHaveLength(10);
    expect(tryIt(s, 'x:JH')).toBe('You just picked that one up. Let a different one go.');
    expect(tryIt(s, 'k:JH')).toBe('You just picked that one up. Let a different one go.');
    expect(legal(play(start(), 'p', 'p', 'd'))).toContain('x:KS');
    expect(play(s, 'x:QH').picked[0]).toEqual([card('JH')]);
  });

  it('tells you why', () => {
    expect(tryIt(start(), 'x:QH')).toBe('Draw first, then let one go.');
    expect(tryIt(start(), 'd')).toBe('The first card is on offer. Take it or pass.');
    const drawn = play(start(), 'p', 'p', 'd');
    for (const code of ['d', 't', 'p']) expect(tryIt(drawn, code)).toBe("You've drawn already. Now let one go.");
    expect(tryIt(drawn, 'k:KS')).toBe('That leaves 71. Ten or less to knock.');
    expect(tryIt(drawn, 'x:TH')).toMatch(/isn't in this hand/);
    // the same words before a tap commits anything; core has its own for the wrong turn
    expect(game.explainIllegal!(game.viewFor!(drawn, 0), { t: 'draw' }, 0)).toBe("You've drawn already. Now let one go.");
    expect(game.explainIllegal!(drawn, { t: 'draw' }, 1)).toBeNull();
  });

  it('allows a knock at exactly ten, and never forces one', () => {
    const s = position({ hands: ['AS 2S 3S 7H 7D 7C TD JD QD KC 9C', VECTORS[0].d], phase: 'shed' });
    expect(legal(s)).toContain('k:9C');
    expect(tryIt(s, 'x:9C')).toBe('fine');
    const gin = readyToKnock('S5');
    expect(knockOptions(gin, 0)[0]).toEqual({ t: 'knock', card: card('JS') });
    expect(tryIt(gin, 'x:JS')).toBe('fine');
  });

  it('finds gin when all eleven cards are matched', () => {
    const s = position({ hands: ['AS 2S 3S 4S 7H 7D 7C TD JD QD KD', VECTORS[0].d.replace('KD', '6C')], phase: 'shed' });
    expect(best(s.hands[0]).total).toBe(0);
    const after = game.apply(s, knockOptions(s, 0)[0]!, 0).state;
    expect(after.last?.how).toBe('gin');
  });

  it('offers knocks from the lowest total, then the dearest card', () => {
    const s = position({ hands: ['AS 2S 3S 7H 7D 7C TD JD QD 4C 2H', VECTORS[0].d.replace('2H', '6C')], phase: 'shed' });
    expect(knockOptions(s, 0).map((k) => k.card)).toEqual(['4C', '2H', '3S', '2S'].map(card));
  });

  it('puts chosen groups on the table, and refuses crooked ones', () => {
    // 7H 7D 7C or 7D 8D 9D: both leave little enough
    const s = position({ hands: ['7H 7D 7C 8D 9D AS 2S 3S 4S AC KC', '8H 8S 8C KD KS QH 5D 2H 3H 5C'], phase: 'shed' });
    const chosen = decode('k:KC|7D8D9D|AS2S3S4S') as GinMove;
    expect(tryIt(s, encode(chosen))).toBe('That leaves 15. Ten or less to knock.');
    const fine = position({ hands: ['3H 3D 3C 4D 5D AS 2S TS JS QS KC', '8H 8S 8C KD KS QH 6D 2H 4H 5C'], phase: 'shed' });
    expect(game.apply(fine, decode('k:KC|3D4D5D|TSJSQS'), 0).state.last!.melds[0].map(formatCards)).toEqual(['3D 4D 5D', 'TS JS QS']);
    for (const bad of ['k:KC|3H3D3C|3D4D5D', 'k:KC|3H3D4D|TSJSQS', 'k:KC|3D4D5D|JSQSKC', 'k:KC|8H8S8C|TSJSQS']) expect(tryIt(fine, bad)).toMatch(/don't all match up/);
  });

  for (const v of VECTORS) {
    it(`${v.id} scores ${v.points} from either seat`, () => {
      const s = readyToKnock(v.id);
      const spare = s.hands[0].at(-1)!;
      const { state, events } = game.apply(s, { t: 'knock', card: spare }, 0);
      const to = v.how === 'undercut' ? 1 : 0;
      expect(state.score[to]).toBe(v.points);
      expect(state.last).toMatchObject({ how: v.how, by: 0, to, left: v.left, points: v.points, before: [0, 0] });
      expect(events.map((e) => e.t)).toEqual(['knock', 'show', 'score', 'deal']);
      expect(state.discard).not.toContain(spare === state.discard[0] ? -2 : spare); // a fresh pile
      const turned: GinState = { ...s, hands: [s.hands[1], s.hands[0]], turn: 1 };
      expect(game.apply(turned, { t: 'knock', card: spare }, 1).state.last).toMatchObject({ how: v.how, by: 1, to: otherSeat(to), left: [v.left[1], v.left[0]] });
    });
  }
});

describe('from hand to hand', () => {
  it('lets the scorer deal, also after a gin and an undercut', () => {
    expect(play(readyToKnock('S1'), 'k:KH')).toMatchObject({ no: 2, dealer: 0, turn: 1 });
    expect(play(readyToKnock('S5'), 'k:JS')).toMatchObject({ no: 2, dealer: 0, turn: 1 });
    expect(play(readyToKnock('S3'), 'k:KH')).toMatchObject({ no: 2, dealer: 1, turn: 0 });
  });

  it('deals hand n the same whatever happened before', () => {
    const a = play(readyToKnock('S1'), 'k:KH');
    const b = play(readyToKnock('S3'), 'k:KH');
    expect([a.stock, a.discard]).toEqual([b.stock, b.discard]);
    expect(a.hands[1]).toEqual(b.hands[0]); // the first cards go to whoever is not dealing
  });

  it('washes a hand out when two cards are left, and the dealer stays', () => {
    const s = position({ hands: ['AS 3S 5H 7D 9C JD KS 2H 4C 6D 8S', VECTORS[2].d], phase: 'shed', stock: 2, over: { dealer: 0, score: [12, 7], lines: [] } });
    const { state, events } = game.apply(s, decode('x:KS'), 0);
    expect(events.map((e) => e.t)).toEqual(['discard', 'void', 'deal']);
    expect(state).toMatchObject({ no: 2, dealer: 0, turn: 1, score: [12, 7], last: null, lines: [{ no: 1, how: 'void', to: null, points: 0 }] });
    expect(game.reveals!(s, decode('x:KS'))).toBe(true);
    expect(game.reveals!({ ...s, stock: s.stock.concat(99) }, decode('x:KS'))).toBe(false);
    // the same turn can still end in a knock
    const last = readyToKnock('S1', { over: {} });
    expect(play({ ...last, stock: last.stock.slice(0, 2) }, 'k:KH').last?.points).toBe(6);
  });

  it('washes a hand out after sixty discards', () => {
    const s = position({ hands: ['AS 3S 5H 7D 9C JD KS 2H 4C 6D 8S', VECTORS[2].d], phase: 'shed', over: { turns: MAX_TURNS - 1 } });
    expect(game.reveals!(s, decode('x:KS'))).toBe(true);
    expect(play(s, 'x:KS').lines[0]?.how).toBe('void');
    expect(play({ ...s, turns: MAX_TURNS - 2 }, 'x:KS').no).toBe(1);
  });

  it('ends at the target, for whoever scored', () => {
    const s = play(readyToKnock('S2', { rules: { target: 50 }, over: { score: [18, 49] } }), 'k:KH');
    expect(s).toMatchObject({ phase: 'over', end: { winner: 0, reason: 'target' }, score: [50, 49] });
    expect(game.outcome(s)).toEqual({ kind: 'win', winner: 0, reason: 'target', margin: 1 });
    expect([game.toMove(s), legal(s, 0), legal(s, 1)]).toEqual([null, [], []]);
    expect(play(readyToKnock('S3', { rules: { target: 1 } }), 'k:KH').end).toEqual({ winner: 1, reason: 'target' });
  });

  it('settles a match after 24 deals', () => {
    const at = (score: [number, number]): GinState => play(readyToKnock('S1', { over: { no: MAX_DEALS, score } }), 'k:KH');
    expect(at([0, 30]).end).toEqual({ winner: 1, reason: 'worn-deck' });
    expect(game.outcome(at([24, 30]))).toEqual({ kind: 'draw', reason: 'worn-deck' });
  });

  it('gives a Head Start once, and never in One hand', () => {
    for (const target of [50, 100, 150] as const) expect(start('h', { target }, 0, 1).score).toEqual([0, HEAD_START]);
    expect(start('h', { target: 1 }, 0, 1).score).toEqual([0, 0]);
    // 20 points alone never end it: only a hand that scores can
    const s = play(readyToKnock('S1', { rules: { target: 50 }, over: { score: [0, 60] } }), 'k:KH');
    expect(s.end).toBeNull();
  });

  it('follows the house bonuses', () => {
    expect(play(readyToKnock('S5', { rules: { ginBonus: 20 } }), 'k:JS').score).toEqual([41, 0]);
    expect(play(readyToKnock('S4', { rules: { undercut: 10 } }), 'k:KH').score).toEqual([0, 15]);
  });
});

describe('what each phone may know', () => {
  const states = [start(), play(start(), 't'), play(start(), 'p', 'p', 'd'), readyToKnock('S1'), play(readyToKnock('S1'), 'k:KH')];

  it('hides the other hand, the stock and the private tally', () => {
    for (const s of states) {
      for (const viewer of [0, 1, 'spectator'] as const) {
        const v = game.viewFor!(s, viewer);
        expect(game.viewFor!(v, viewer)).toEqual(v);
        expect(v.stock).toEqual(s.stock.map(() => HIDDEN));
        for (const seat of [0, 1] as const) {
          expect(v.hands[seat]).toEqual(seat === viewer ? s.hands[seat] : s.hands[seat].map(() => HIDDEN));
          expect(v.tally[seat]).toEqual(seat === viewer ? s.tally[seat] : { open: HIDDEN, deals: HIDDEN, draws: HIDDEN, helped: HIDDEN });
        }
        expect(game.scores!(v)).toEqual(game.scores!(s));
      }
    }
  });

  it('gives the same moves from the masked view', () => {
    for (const s of states) for (const seat of [0, 1] as const) expect(game.legalMoves(game.viewFor!(s, seat), seat)).toEqual(game.legalMoves(s, seat));
    expect(game.legalMoves(game.viewFor!(states[1]!, 'spectator'), 0)).toEqual([]);
  });

  it('shows everything once the match is over', () => {
    const s = play(readyToKnock('S3', { rules: { target: 1 } }), 'k:KH');
    expect(game.viewFor!(s, 1)).toEqual(s);
  });

  it('marks the draw as secret and says it without a card', () => {
    const [draw] = eventsOf(play(start(), 'p', 'p'), 'd');
    expect(draw).toEqual({ t: 'draw', seat: 0, left: 30, secret: { card: card('KS') } });
    const { secret: _gone, ...public_ } = draw!;
    expect(game.describe(public_ as GinEvent, NAMES)).toBe(game.describe(draw!, NAMES));
    expect(game.describe(draw!, NAMES)).toBe('Sam draws from the stock.');
    expect(encode({ t: 'draw' })).toBe('d');
  });

  it('is marked hidden in the catalog', () => {
    expect(catalogEntry('table-gin-rummy')?.hidden).toBe(game.viewFor !== undefined);
  });
});

describe('words and codes', () => {
  it('round-trips every kind of move', () => {
    const moves: GinMove[] = [
      { t: 'pass' }, { t: 'take' }, { t: 'draw' }, { t: 'discard', card: card('KC') }, { t: 'knock', card: card('TC') },
      { t: 'knock', card: card('KC'), melds: ['7D 8D 9D', '4S 4H 4C'].map(parseCards) },
    ];
    expect(moves.map(encode)).toEqual(['p', 't', 'd', 'x:KC', 'k:TC', 'k:KC|7D8D9D|4S4H4C']);
    for (const m of moves) expect(decode(encode(m))).toEqual(m);
    expect(() => decode('nonsense')).toThrow(SyntaxError);
  });

  it('asks before what cannot be taken back', () => {
    const s = readyToKnock('S1');
    for (const m of [{ t: 'draw' }, { t: 'take' }, { t: 'pass' }, { t: 'knock', card: 1 }] as GinMove[]) expect(game.reveals!(s, m)).toBe(true);
    expect(game.reveals!(s, { t: 'discard', card: 1 })).toBe(false);
  });

  it('has a line for every event', () => {
    const say = (s: GinState, code: string): string[] => eventsOf(s, code).map((e) => game.describe(e, NAMES));
    expect(say(start(), 'p')).toEqual(['Sam passes on it.']);
    expect(say(start(), 't')).toEqual(['Sam takes the J♥.']);
    expect(say(play(start(), 't'), 'x:QH')).toEqual(['Sam lets the Q♥ go.']);
    expect(say(position({ hands: [VECTORS[0].k, VECTORS[0].d], stock: 10 }), 'd')).toEqual(['Sam draws from the stock. 9 left.']);
    expect(say(readyToKnock('S3'), 'k:KH').slice(0, 3)).toEqual(['Sam knocks with 8.', 'Robin lays off 7♥ and 8♥.', 'Undercut! Robin scores 25.']);
    expect(say(readyToKnock('S5'), 'k:JS').slice(0, 3)).toEqual(["Sam knocks. That's gin!", 'Cards on the table.', 'Sam scores 46 for gin.']);
    expect(say(readyToKnock('S1'), 'k:KH')[3]).toMatch(/^Sam deals hand 2\. The \S+ is up\.$/);
    expect(say(readyToKnock('S2', { over: { score: [80, 81] } }), 'k:KH').at(-1)).toBe('Sam gets there first, 112 to 81.');
    expect(say(readyToKnock('S1', { over: { no: MAX_DEALS, score: [0, 30] } }), 'k:KH').at(-1)).toBe('The deck is worn out. Robin finishes ahead, 30 to 6.');
    expect(say(readyToKnock('S1', { over: { no: MAX_DEALS, score: [24, 30] } }), 'k:KH').at(-1)).toBe('The deck is worn out, level at 30.');
    expect(game.describe({ t: 'void', no: 2 }, NAMES)).toMatch(/washed out/);
  });

  it('tells both phones the same headline', () => {
    const s = start('gin-1');
    for (const how of ['knock', 'undercut', 'gin', 'void'] as const) {
      for (let no = 1; no < 9; no++) {
        const line = headline(game.viewFor!(s, 0), no, how, NAMES, how === 'void' ? null : 1);
        expect(line).toBe(headline(game.viewFor!(s, 1), no, how, NAMES, how === 'void' ? null : 1));
        expect(line).not.toMatch(/[{}]/);
      }
      expect(HEADLINES[how]).toHaveLength(6);
    }
  });
});

describe('random play', () => {
  it('keeps the table laws and always ends', () => {
    const classic = fuzzSelfPlay(game, { games: 6, rules: CLASSIC, seed: 'gin-fuzz', maxCommits: 3000, invariant: sound });
    expect(classic.finished).toBe(6);
    const short = fuzzSelfPlay(game, { games: 24, rules: { ...CLASSIC, target: 1, upcard: 'open' }, seed: 'gin-fuzz-1', maxCommits: 3000, invariant: sound });
    expect(short.finished).toBe(24);
  }, 240_000);
});
