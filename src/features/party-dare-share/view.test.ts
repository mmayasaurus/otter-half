import { describe, expect, it } from 'vitest';
import { newState, type DsState, type Seat, type TurnEntry } from './game';
import type { Draft, DsMatch, Extra, Row, Signal } from './model';
import { countLine, foundBottles, housekeepingPlan, isWrapped, lobbyLists, rewardTier, settlePlan, summaryLines, viewOf, MAX_DELETES } from './view';

const DAY = 86_400_000;
const NOW = 100 * DAY;
const entry = (n: number, seat: Seat, over: Partial<TurnEntry> = {}): TurnEntry =>
  ({ n, seat, at: n, kind: 'share', cardId: `dss-${n}`, bottle: false, setting: 'apart', how: 'aloud', ...over });
const state = (n: number, over: Partial<DsState> = {}): DsState => ({
  ...newState({ warm: false, cap: null }), n, next: (n % 2) as Seat,
  log: Array.from({ length: n }, (_, i) => entry(i + 1, (i % 2) as Seat)), ...over,
});
const match = (n: number, over: Partial<DsMatch> = {}, s: Partial<DsState> = {}): DsMatch => ({
  v: 1, game: 'party-dare-share', players: ['a', 'b'], state: state(n, s), turn: (n % 2) as Seat, moveCount: n, status: 'active',
  result: null, config: { warm: false, cap: null }, seed: 's', aiLevel: null, startedAt: 1, startedBy: 'a', updatedAt: NOW - n,
  finishedAt: null, lastMove: null, history: [], seriesId: 'x', seriesGame: 1, rematchId: null, ...over,
});
const draft = (turn: number, over: Partial<Draft> = {}): Draft =>
  ({ v: 1, turn, kind: 'share', cardId: 'dss-0009', bottle: false, setting: 'apart', ...over });
const row = (id: string, m: DsMatch, mySeat: Seat = 0): Row => ({ id, match: m, mySeat });

describe('viewOf', () => {
  it('knows a game that is gone', () => { expect(viewOf({ mySeat: 0 })).toEqual({ v: 'missing' }); });

  it('shows the summary once either of us wrapped, or the game drifted off', () => {
    expect(viewOf({ match: match(3), mySeat: 0, signal: { wrap: { at: 1 } }, draft: draft(4) })).toEqual({ v: 'summary', drifted: false });
    expect(viewOf({ match: match(4, { status: 'finished' }), mySeat: 0 })).toEqual({ v: 'summary', drifted: false });
    expect(viewOf({ match: match(4, { status: 'abandoned' }), mySeat: 0 })).toEqual({ v: 'summary', drifted: true });
    expect(isWrapped(match(3), { warmRest: true })).toBe(false);
  });

  it('asks me to choose on my turn, with their last card to look at', () => {
    expect(viewOf({ match: match(0), mySeat: 0 })).toEqual({ v: 'choose', suggest: false });
    expect(viewOf({ match: match(2), mySeat: 0 })).toMatchObject({ v: 'choose', review: { n: 2, seat: 1 }, suggest: false });
    expect(viewOf({ match: match(10), mySeat: 0 })).toMatchObject({ v: 'choose', suggest: true });
    expect(viewOf({ match: match(12), mySeat: 0 })).toMatchObject({ suggest: false });
  });

  it('shows the card in my hand, and drops one from another turn', () => {
    const held = draft(3);
    expect(viewOf({ match: match(2), mySeat: 0, draft: held })).toEqual({ v: 'card', draft: held, sending: false });
    const ready = draft(3, { ready: { t: 'done', kind: 'share', cardId: 'x', bottle: false, setting: 'apart', how: 'aloud' } });
    expect(viewOf({ match: match(2), mySeat: 0, draft: ready })).toMatchObject({ v: 'card', sending: true });
    expect(viewOf({ match: match(2), mySeat: 0, draft: draft(1) })).toMatchObject({ v: 'choose' });
  });

  it('gives a bottle its signature once, and only to the one who took it', () => {
    const log = [entry(1, 0, { bottle: true, cardId: 'btl_1', authorId: 'b' })];
    expect(viewOf({ match: match(1, {}, { log }), mySeat: 0, justSigned: 1 })).toEqual({ v: 'signed', entry: log[0] });
    expect(viewOf({ match: match(1, {}, { log }), mySeat: 0 })).toMatchObject({ v: 'waiting' });
    expect(viewOf({ match: match(1, {}, { log }), mySeat: 1, justSigned: 1 })).toMatchObject({ v: 'choose' });
    expect(viewOf({ match: match(1), mySeat: 0, justSigned: 1 })).toMatchObject({ v: 'waiting' });
  });

  it('waits when it is their turn', () => {
    expect(viewOf({ match: match(0), mySeat: 1 })).toEqual({ v: 'waiting', first: true });
    expect(viewOf({ match: match(3), mySeat: 0 })).toMatchObject({ v: 'waiting', first: false, mine: { n: 3 }, review: { n: 2 } });
  });
});

describe('words and tiers', () => {
  it.each([[0, 'none'], [1, 'none'], [2, 'quick'], [5, 'quick'], [6, 'standard'], [40, 'standard']] as const)('%i cards pay %s', (n, tier) => {
    expect(rewardTier(n)).toBe(tier);
  });
  it('counts together, in the singular where it should be, without empty parts', () => {
    expect(summaryLines({ n: 7, dares: [3, 1], bottles: [1, 1] })).toEqual(['7 cards: 4 dares, 3 shares.', '2 came by bottle.']);
    expect(summaryLines({ n: 2, dares: [1, 0], bottles: [0, 0] })).toEqual(['2 cards: 1 dare, 1 share.']);
    expect(countLine({ n: 1, dares: [0, 1], bottles: [0, 0] })).toBe('1 card: 1 dare.');
    expect(countLine({ n: 3, dares: [0, 0], bottles: [0, 0] })).toBe('3 cards: 3 shares.');
    expect(countLine({ n: 999, dares: [500, 1], bottles: [0, 0] }).length).toBeLessThanOrEqual(80);
  });
});

describe('lobbyLists', () => {
  it('sorts games into mine, theirs and past ones', () => {
    const rows = [
      row('mine', match(2)), row('theirs', match(1)), row('wrapped', match(3)),
      row('empty', match(0, { status: 'abandoned', finishedAt: 5 })), row('old', match(4, { status: 'finished', finishedAt: 50 })),
    ];
    const l = lobbyLists(rows, new Map<string, Signal>([['wrapped', { wrap: { at: 60 } }]]));
    expect(l.ready.map((r) => r.id)).toEqual(['mine']);
    expect(l.atSea.map((r) => r.id)).toEqual(['theirs']);
    expect(l.recent.map((r) => r.id)).toEqual(['wrapped', 'old']);
    expect(l).toMatchObject({ active: 2, full: false });
    expect(lobbyLists([...rows, row('third', match(5))], new Map([['wrapped', { wrap: { at: 60 } }]])).full).toBe(true);
  });
  it('finds completed bottles', () => {
    const log = [entry(1, 0, { bottle: true, cardId: 'btl_1' }), entry(2, 1)];
    expect([...foundBottles([row('m', match(2, {}, { log }))])]).toEqual(['btl_1']);
  });
});

describe('settlePlan', () => {
  const wrap = new Map<string, Signal>([['m', { wrap: { at: NOW - 5 } }]]);
  it('closes a wrapped game when it is my turn, and finishes it for me', () => {
    expect(settlePlan([row('m', match(2))], wrap, new Set(), NOW)).toEqual([{ do: 'close', id: 'm' }, { do: 'finish', id: 'm' }]);
    expect(settlePlan([row('m', match(2), 1)], wrap, new Set(), NOW)).toEqual([{ do: 'finish', id: 'm' }]);
    expect(settlePlan([row('m', match(2))], wrap, new Set(['m']), NOW)).toEqual([{ do: 'close', id: 'm' }]);
  });
  it('puts an empty game away and pays nothing for it', () => {
    expect(settlePlan([row('m', match(0))], wrap, new Set(), NOW)).toEqual([{ do: 'putAway', id: 'm' }]);
  });
  it('leaves running games and old ones alone, and pays for a game that drifted off', () => {
    expect(settlePlan([row('x', match(2))], wrap, new Set(), NOW)).toEqual([]);
    expect(settlePlan([row('x', match(2, { status: 'finished', finishedAt: NOW - 15 * DAY }))], wrap, new Set(), NOW)).toEqual([]);
    expect(settlePlan([row('x', match(2, { status: 'abandoned', finishedAt: NOW - DAY }))], wrap, new Set(), NOW)).toEqual([{ do: 'finish', id: 'x' }]);
  });
});

describe('housekeepingPlan', () => {
  const photo = (n: number) => match(1, { status: 'finished', finishedAt: n }, { log: [entry(1, 0, { kind: 'dare', how: 'photo', blobId: `b${n}` })] });
  const none = { signals: new Map<string, Signal>(), extras: new Map<string, Extra>(), drafts: new Map<string, Draft>(), me: 'a', now: NOW };
  it('lets go of photos after thirty days or thirty games, once', () => {
    expect(housekeepingPlan({ ...none, rows: [row('old', photo(NOW - 31 * DAY)), row('new', photo(NOW - DAY))] }))
      .toEqual([{ do: 'photo', id: 'old.1', blobId: `b${NOW - 31 * DAY}` }]);
    expect(housekeepingPlan({ ...none, rows: [row('old', photo(NOW - 31 * DAY))], extras: new Map([['old.1', { photoGone: true }]]) })).toEqual([]);
    const many = Array.from({ length: 31 }, (_, i) => row(`g${i}`, photo(NOW - i)));
    expect(housekeepingPlan({ ...none, rows: many })).toEqual([{ do: 'photo', id: 'g30.1', blobId: `b${NOW - 30}` }]);
  });
  it('removes orphans and stale drafts, never a new or a one-phone game', () => {
    const plan = housekeepingPlan({ ...none, rows: [row('m', match(2)), row('k', match(2))],
      signals: new Map([['gone', { wrap: { at: 1 } }], ['m', { warmRest: true as const }]]), extras: new Map<string, Extra>([['gone.3', {}], ['m.1', {}]]),
      drafts: new Map([['new.a', draft(1)], ['one.a', draft(1)], ['m.a', draft(3)], ['k.a', draft(1)], ['gone.a', draft(1)]]) });
    expect(plan).toEqual([{ do: 'signal', id: 'gone' }, { do: 'extra', id: 'gone.3' }, { do: 'draft', id: 'k.a' }, { do: 'draft', id: 'gone.a' }]);
  });
  it('does a little at a time', () => {
    const extras = new Map(Array.from({ length: 99 }, (_, i): [string, Extra] => [`gone.${i}`, {}]));
    expect(housekeepingPlan({ ...none, rows: [], extras })).toHaveLength(MAX_DELETES);
  });
});
