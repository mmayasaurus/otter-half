import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenTurn } from '@/core/match';
import type { Deck } from '@/kits/party-deck-kit';
import { game, sess } from '../model/fixtures';
import { createSandbarStore } from './core';
import { arrangeDecks } from './decks';
import { prefsOf, SHOWN_ROWS, TURN_HONOURED } from './notifyPrefs';
import { flushTold, tellSoon, undoTold, UNDO_MS } from './told';
import { turnGamesOf, turnRefsFrom } from './turns';

const turn = (over: Partial<OpenTurn>): OpenTurn => ({ gameId: 'party-yarn', feature: 'party-yarn', matchId: 'm1', at: 10, link: '/f/party-yarn/m/m1', ...over });

describe('turns', () => {
  it('asks only about games that are here, by the ids the Match kit knows them under', () => {
    expect(turnGamesOf([{ id: 'party-trivia' }, { id: 'party-yarn' }, { id: 'party-rather' }])).toEqual(['party-yarn', 'party-trivia.climb']);
    expect(turnGamesOf([])).toEqual([]);
  });
  it('files each match under its module, with the link the kit gave', () => {
    const climb = turn({ gameId: 'party-trivia.climb', feature: 'party-trivia', matchId: 'c', at: 3, link: '/f/party-trivia/climb/m/c' });
    expect(turnRefsFrom([climb, turn({}), turn({ matchId: 'm2', at: 12, link: '/f/party-yarn/m/m2' })], {})).toEqual({
      'party-trivia': [{ id: 'c', at: 3, link: '/f/party-trivia/climb/m/c' }],
      'party-yarn': [{ id: 'm1', at: 10, link: '/f/party-yarn/m/m1' }, { id: 'm2', at: 12, link: '/f/party-yarn/m/m2' }],
    });
  });
  it('counts a match once, also when it is in the stack as a session', () => {
    expect(turnRefsFrom([turn({}), turn({})], {})['party-yarn']).toHaveLength(1);
    expect(turnRefsFrom([turn({})], { 'party-yarn': ['m1'] })).toEqual({});
    expect(turnRefsFrom([turn({})], { 'party-yarn': ['m12'] })['party-yarn']).toHaveLength(1);
  });
});

describe('the store', () => {
  it('tells listeners about real changes only', () => {
    const store = createSandbarStore();
    const heard = vi.fn();
    store.subscribe(heard);
    const report = () => store.setSessions('party-a', { forMe: [sess('s', 1)], toReveal: [], canBank: true });
    report(); report();
    expect(heard).toHaveBeenCalledTimes(1);
    store.setTurns({}); store.setTurns({ 'party-a': [{ id: 't', at: 1, link: '/f/party-a' }] }); store.setTurns({ 'party-a': [{ id: 't', at: 1, link: '/f/party-a' }] });
    expect(heard).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().feeds['party-a']).toMatchObject({ forMe: [{ id: 's' }], turns: [{ id: 't' }] });
    store.setTurns({});
    expect(store.getSnapshot().feeds['party-a']!.turns).toEqual([]);
    const b = { deckId: 'd', moduleId: 'party-a', mineWaiting: 1, mineFound: 0, partnerWaiting: 0 };
    store.setBottles(b); store.setBottles({ ...b });
    expect(heard).toHaveBeenCalledTimes(4);
    store.dropFeed('party-a'); store.dropFeed('party-a');
    expect(heard).toHaveBeenCalledTimes(5);
  });
  it('notices a session that turned quiet or finished', () => {
    const store = createSandbarStore();
    store.setSessions('a', { forMe: [sess('s', 1)], toReveal: [], canBank: true });
    const before = store.getSnapshot();
    store.setSessions('a', { forMe: [sess('s', 1, { quiet: true })], toReveal: [], canBank: true });
    expect(store.getSnapshot()).not.toBe(before);
  });
});

describe('told, with a way back', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('records after four seconds, unless it was taken back', () => {
    const [a, b] = [vi.fn(), vi.fn()];
    tellSoon('a', a); tellSoon('b', b);
    vi.advanceTimersByTime(UNDO_MS - 1);
    expect(undoTold('b')).toBe(true);
    expect(a).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    expect(undoTold('a')).toBe(false);
  });
  it('records at once when the screen goes away, and only once', () => {
    const a = vi.fn();
    tellSoon('a', a);
    flushTold(); flushTold();
    vi.advanceTimersByTime(UNDO_MS * 2);
    expect(a).toHaveBeenCalledTimes(1);
  });
});

describe('preferences and decks', () => {
  it('falls back to the defaults', () => {
    expect(prefsOf(undefined)).toEqual({ turn: true, waiting: true, reveal: true, invite: true, vague: false });
    expect(prefsOf({ waiting: false, vague: true })).toMatchObject({ waiting: false, vague: true, turn: true });
  });
  it('shows no switch for turns while nothing obeys it', () => {
    expect(SHOWN_ROWS.map((r) => r.key)).toEqual([...(TURN_HONOURED ? ['turn'] : []), 'waiting', 'reveal', 'invite', 'vague']);
  });
  it('puts shared decks first and lists games without one', () => {
    const deck = (id: string, title: string) => ({ def: { id, title, packs: [] } }) as unknown as Deck<unknown>;
    const shared = [deck('party-deck-kit.wildcards', 'Wild')];
    const { known, elsewhere } = arrangeDecks(shared, [shared[0]!, deck('party-b.x', 'B'), deck('party-a.y', 'Z'), deck('party-a.x', 'A'), deck('party-gone.x', 'Gone')],
      [game('party-a', { priority: 1 }), game('party-b', { priority: 2 }), game('party-c')]);
    expect(known.map((k) => [k.deck.def.title, k.moduleId])).toEqual([['Wild', null], ['A', 'party-a'], ['Z', 'party-a'], ['B', 'party-b']]);
    expect(elsewhere.map((g) => g.id)).toEqual(['party-c']);
  });
});
