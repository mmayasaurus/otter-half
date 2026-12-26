import { describe, expect, it } from 'vitest';
import type { RoundFacts, SheetDoc, Side } from '../types';
import { PAIR, ROBIN, ROBIN_NET, SAM, SAM_NET, appeal, mark, really, round, side } from './fixtures';
import { castSummary, firstUnjudged, glance, markControl, nextAction, roundPhase, urgency } from './phase';
import type { RoundPhase } from './phase';
import { scoreRound } from './score';

const see = (r: RoundFacts, over: { running?: boolean; reachable?: boolean } = {}): [RoundPhase, RoundPhase] => [
  roundPhase({ round: r, me: SAM, partner: ROBIN, style: 'clash', running: false, reachable: true, ...over }),
  roundPhase({ round: r, me: ROBIN, partner: SAM, style: 'clash', running: false, reachable: true }),
];
const NOT: Side = side(null);
const sam = (over: Partial<Side> = {}) => side(SAM_NET, over);
const robin = (over: Partial<Side> = {}) => side(ROBIN_NET, over);

describe('roundPhase', () => {
  it('before I have played', () => {
    expect(see(round(NOT, NOT), { reachable: false })[0]).toBe('locked');
    expect(see(round(NOT, NOT), { running: true })[0]).toBe('running');
    expect(see(round(NOT, NOT))).toEqual(['ready', 'ready']);
  });
  it('while nets are sealed', () => {
    expect(see(round(sam(), NOT))).toEqual(['sealed', 'ready']);
    expect(see(round(sam(), side(null, { played: true })))[0]).toBe('opening');
  });
  it('while we judge', () => {
    expect(see(round(sam(), robin()))).toEqual(['reveal', 'reveal']);
    expect(see(round(sam({ judged: true }), robin()))).toEqual(['awaiting-verdicts', 'reveal']);
  });
  it('while a Really? stands', () => {
    const challenged = robin({ judged: true, verdicts: really(4) });
    expect(see(round(sam({ judged: true }), challenged))).toEqual(['appeal', 'awaiting-appeal']);
    expect(see(round(sam({ judged: true, appeal: appeal(4) }), challenged))).toEqual(['final', 'final']);
    expect(see(round(sam({ judged: true, appeal: appeal(-1) }), challenged))).toEqual(['final', 'final']);
    expect(see(round(sam({ judged: true }), challenged, { marks: { 4: mark('same', ROBIN) } }))).toEqual(['final', 'final']);
    // Both challenged: each of us answers first, then waits.
    const both = round(sam({ judged: true, verdicts: really(1) }), challenged);
    expect(see(both)).toEqual(['appeal', 'appeal']);
    expect(see(round(sam({ judged: true, verdicts: really(1), appeal: appeal(4) }), challenged))).toEqual(['awaiting-appeal', 'appeal']);
  });
  it('is final for both or for neither', () => {
    expect(see(round(sam({ judged: true }), robin({ judged: true })))).toEqual(['final', 'final']);
  });
});

describe('nextAction', () => {
  const next = (phases: RoundPhase[]) => nextAction(phases, 'open', false);
  it('goes reveal, appeal, running, play, then waiting', () => {
    expect(next(['appeal', 'running', 'reveal'])).toEqual({ kind: 'reveal', n: 3 });
    expect(next(['appeal', 'running', 'locked'])).toEqual({ kind: 'appeal', n: 1 });
    expect(next(['sealed', 'running', 'locked'])).toEqual({ kind: 'running', n: 2 });
    expect(next(['sealed', 'ready', 'locked'])).toEqual({ kind: 'play', n: 2 });
    expect(next(['final', 'awaiting-verdicts', 'sealed'])).toEqual({ kind: 'wait', reason: 'judge', n: 2 });
    expect(next(['sealed', 'sealed', 'sealed'])).toEqual({ kind: 'wait', reason: 'play', n: 1 });
    expect(next(['final', 'awaiting-appeal', 'final'])).toEqual({ kind: 'wait', reason: 'appeal', n: 2 });
    expect(next(['opening', 'sealed', 'sealed'])).toEqual({ kind: 'wait', reason: 'opening', n: 1 });
    expect(next(['final', 'final', 'final'])).toEqual({ kind: 'wait', reason: 'wrap', n: 3 });
  });
  it('weighs once', () => {
    expect(nextAction(['final', 'final', 'final'], 'done', false)).toEqual({ kind: 'weigh' });
    expect(nextAction(['final', 'final', 'final'], 'done', true)).toEqual({ kind: 'none' });
    expect(nextAction(['ready', 'locked', 'locked'], 'dropped', false)).toEqual({ kind: 'none' });
  });
  it('orders the lobby', () => {
    expect(urgency({ kind: 'reveal', n: 1 })).toBeLessThan(urgency({ kind: 'play', n: 1 }));
    expect(urgency({ kind: 'weigh' })).toBeLessThan(urgency({ kind: 'wait', reason: 'play', n: 1 }));
  });
});

describe('marks and the stepper', () => {
  const views = (marks: RoundFacts['marks'] = {}) => scoreRound(round(sam(), robin(), { marks }), 'clash', PAIR).cats;
  it('offers one tap, then one undo to the other partner, then nothing', () => {
    expect(views().map((v) => markControl(v, SAM))).toEqual([null, 'mark-same', null, 'mark-split', 'mark-same', null]);
    const marked = views({ 1: mark('same', ROBIN), 3: mark('split', SAM) });
    expect([markControl(marked[1]!, SAM), markControl(marked[1]!, ROBIN)]).toEqual(['undo', null]);
    expect([markControl(marked[3]!, SAM), markControl(marked[3]!, ROBIN)]).toEqual([null, 'undo']);
    const spent = views({ 1: mark('same', ROBIN, SAM) });
    expect([markControl(spent[1]!, SAM), markControl(spent[1]!, ROBIN)]).toEqual([null, null]);
  });
  it('resumes at the first answer without a verdict', () => {
    const at = (verdicts: Side['verdicts']) => {
      const r = round(sam({ verdicts }), robin());
      return firstUnjudged(scoreRound(r, 'clash', PAIR), r, SAM, ROBIN);
    };
    expect(at({})).toBe(1);
    expect(at({ 1: 'ok' })).toBe(4);
    expect(at({ 1: 'ok', 4: 'really', 5: 'ok' })).toBe(6);
  });
  it('sums the rounds that are open', () => {
    const done = scoreRound(round(sam({ judged: true }), robin({ judged: true })), 'clash', PAIR);
    expect(castSummary([done, null, null], PAIR)).toMatchObject({ totals: { [SAM]: 7, [ROBIN]: 6 }, matches: 2, counted: 1, soFar: true });
    expect(castSummary([done, done, done], PAIR).soFar).toBe(false);
    expect(castSummary([null, null, null], PAIR).soFar).toBe(false);
  });
});

describe('glance', () => {
  const sheet = (over: Partial<SheetDoc>): SheetDoc => ({ v: 1, game: 'g', by: SAM, ...over });
  const open = { status: 'open' } as const;
  it('reads the state of a cast off the two sheets', () => {
    expect(glance(open, undefined, undefined)).toEqual({ kind: 'play' });
    expect(glance(open, sheet({ played: { 1: 1, 2: 1, 3: 1 } }), undefined)).toEqual({ kind: 'wait' });
    expect(glance(open, sheet({ played: { 1: 1, 2: 1 } }), sheet({ played: { 1: 1 }, judged: { 1: 1 } }))).toEqual({ kind: 'reveal', n: 1 });
    const theirs = sheet({ played: { 1: 1 }, judged: { 1: 1 }, verdicts: { 1: { 2: 'really' } } });
    expect(glance(open, sheet({ played: { 1: 1 }, judged: { 1: 1 } }), theirs)).toEqual({ kind: 'appeal' });
    expect(glance(open, sheet({ played: { 1: 1 }, judged: { 1: 1 }, appeals: { 1: { cat: -1, at: 1 } } }), theirs)).toEqual({ kind: 'play' });
    expect(glance({ status: 'done' }, sheet({}), undefined)).toEqual({ kind: 'weigh' });
    expect(glance({ status: 'done' }, sheet({ weighed: 1 }), undefined)).toBeNull();
    expect(glance({ status: 'dropped' }, undefined, undefined)).toBeNull();
  });
});
