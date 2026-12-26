import { describe, expect, it } from 'vitest';
import type { Seat } from '@/kits/table-core-kit';
import { coach } from './coach';
import { COACH, DISCARD, FEATS, PAGES, ZERO_LINES } from './content';
import { endingLine, feats, luck, scoreLines } from './recap';
import { CLASSIC, game, type CribEvent, type CribRules, type CribState } from './rules';

const NAMES: [string, string] = ['Sam', 'Robin'];
interface Turn { by: string; events: CribEvent[] }

function golden(seed: string, rules: CribRules, headStart?: Seat): { final: CribState; turns: Turn[] } {
  let s = game.setup(rules, { seed, n: 0 }, { firstSeat: 0, ...(headStart === undefined ? {} : { headStart: { optionId: 'fifteen', forSeat: headStart } }) });
  const turns: Turn[] = [];
  while (!s.over) {
    const due = game.toMove(s);
    const seat: Seat = due === 'both' ? 0 : due!;
    const r = game.apply(s, game.legalMoves(s, seat)[0]!, seat);
    s = r.state;
    turns.push({ by: `m${seat}`, events: r.events });
  }
  return { final: s, turns };
}
const otter = golden('otter', CLASSIC);
const kelp = golden('kelp', CLASSIC);

const show = (seat: Seat, pts: number, kind: 'hand' | 'crib' = 'hand'): CribEvent => ({ t: 'show', seat, kind, pts });
const turn = (...events: CribEvent[]): Turn => ({ by: 'm0', events });
const won = (reason: string, scores: [number, number], rules: CribRules = CLASSIC): CribState =>
  ({ ...otter.final, rules, scores, over: { winner: 0, reason } } as CribState);

describe('score lines', () => {
  it('add up to the final score', () => {
    expect(scoreLines(otter.final)).toEqual([
      { label: 'Laying cards', values: [33, 21] }, { label: 'Hands', values: [68, 52] }, { label: 'Cribs', values: [20, 24] },
    ]);
    const { final } = golden('otter', { target: 61, countIt: false }, 1);
    const lines = scoreLines(final);
    expect(lines.at(-1)).toEqual({ label: 'Head start', values: [0, 8] });
    for (const k of [0, 1] as const) expect(lines.reduce((sum, l) => sum + Number(l.values[k]), 0)).toBe(final.scores[k]);
  });
});

describe('luck', () => {
  it('sums up a real match', () => {
    const r = luck(kelp.turns, kelp.final, NAMES)!;
    expect(r.lines.map((l) => l.label)).toEqual(['Average hand', 'Best hand', 'Average crib', 'Jacks on the cut']);
    const hands = kelp.turns.flatMap((t) => t.events).filter((e) => e.t === 'show' && e.kind === 'hand' && e.seat === 0) as { pts: number }[];
    expect(r.lines[0]!.values[0]).toBe((hands.reduce((sum, e) => sum + e.pts, 0) / hands.length).toFixed(1));
  });

  it('has a headline for every kind of evening', () => {
    const night = (a: number, b: number, winner: Seat): string =>
      luck([1, 2, 3].map(() => turn(show(0, a), show(1, b))), { ...otter.final, over: { winner, reason: 'hand' } }, NAMES)!.headline;
    expect(night(10, 7, 0)).toBe('The deck was fond of Sam tonight.');
    expect(night(7, 8, 1)).toBe("The cards leaned Robin's way, a little.");
    expect(night(8, 8, 1)).toBe('The deck played it straight down the middle.');
    expect(night(10, 7, 1)).toBe('Robin did more with less.');
    expect(luck([turn(show(0, 4))], otter.final, NAMES)).toBeNull();
  });
});

describe('feats', () => {
  const ids = (final: CribState, turns: Turn[]): string[] => feats(final, turns).map((f) => f.id);

  it('names the big moments, in order', () => {
    expect(ids(won('hand', [121, 119]), [turn(show(0, 29), show(1, 0))])).toEqual(['perfect-29', 'photo-finish', 'nineteen']);
    expect(feats(won('hand', [121, 90]), [turn(show(0, 12), show(1, 24, 'crib'))])).toEqual([{ id: 'big-hand', line: '24 counted in one go', feed: true, seat: 1 }]);
    expect(ids(won('heels', [121, 90]), [turn(show(0, 0, 'crib'))])).toEqual(['jack-home']);
    expect(ids(won('last', [121, 90]), [turn({ t: 'score', seat: 1, pts: 9, full: 12, why: 'pair', at: 90 })])).toEqual(['four-alike', 'peg-out']);
  });

  it('sees sharp eyes, but not the Tide\'s', () => {
    const rules = { target: 121, countIt: true } as const;
    const count = (seat: Seat, found: number, of: number, by = `m${seat}`): Turn => ({ by, events: [{ t: 'counted', seat, found, of }] });
    const final = won('hand', [121, 90], rules);
    const mine = [count(0, 8, 8), count(0, 0, 0), count(0, 4, 4)];
    expect(feats(final, mine)).toEqual([{ id: 'sharp-eyes', line: FEATS.sharp, feed: true, seat: 0 }]);
    expect(ids(final, mine.slice(1))).toEqual([]);
    expect(ids(final, [...mine, count(0, 3, 4)])).toEqual([]);
    expect(ids(final, [8, 8, 8].map((n) => count(1, n, n, 'tide')))).toEqual([]);
    expect(feats(final, [...mine, ...[8, 8, 8].map((n) => count(1, n, n))])[0]!.line).toBe(FEATS.sharpBoth);
  });

  it('holds on real matches', () => {
    for (const g of [otter, kelp]) for (const f of feats(g.final, g.turns)) expect(f.line).not.toMatch(/\{/);
  });
});

describe('endings', () => {
  it('has a sentence for each way home', () => {
    for (const reason of ['heels', 'play', 'go', 'last', 'hand', 'crib']) expect(endingLine(won(reason, [121, 100]), NAMES)).toMatch(/^[A-Z].*\.$/);
    expect(endingLine(otter.final, NAMES)).toBeTruthy();
    expect(endingLine({ ...otter.final, over: null }, NAMES)).toBe('');
  });

  it('names the classic heartbreak', () => {
    const p = { ...otter.final, over: { winner: 0, reason: 'hand' }, dealer: 1, scores: [121, 119], cut: 4, kept: [[], [5, 18, 9, 22]] } as unknown as CribState;
    p.show = { ...otter.final.show!, dealNo: p.dealNo, dealer: 1 };
    expect(endingLine(p, NAMES)).toBe('Sam counted first, and that was that.');
    expect(endingLine({ ...p, scores: [121, 60] }, NAMES)).toBe('Counted home.');
  });
});

describe('coach', () => {
  it('speaks at three moments and is quiet otherwise', () => {
    const s = game.setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 0 });
    expect(coach(s, 0)).toBe(COACH.myCrib);
    expect(coach(s, 1)).toBe(COACH.theirCrib);
    const a = game.apply(s, { t: 'crib', slots: [0, 1] }, 0).state;
    expect(coach(a, 0)).toBeNull();
    const b = game.apply(a, { t: 'crib', slots: [0, 1] }, 1).state;
    expect(coach(b, 1)).toBe(COACH.lead);
    expect(coach(b, 0)).toBeNull();
    expect(coach(otter.final, 0)).toBeNull();
  });
});

describe('content', () => {
  it('fits the rules sheet', () => {
    expect(PAGES).toHaveLength(5);
    for (const page of PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
    expect(new Set(ZERO_LINES).size).toBe(8);
    expect(DISCARD.mine).toBeTruthy();
  });
});
