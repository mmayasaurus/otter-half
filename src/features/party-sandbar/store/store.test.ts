import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Deck } from '@/kits/party-deck-kit';
import { game, sess } from '../model/fixtures';
import { createSandbarStore } from './core';
import { arrangeDecks } from './decks';
import { prefsOf } from './notifyPrefs';
import { flushTold, tellSoon, undoTold, UNDO_MS } from './told';
import { turnRefsFromInbox, type InboxLike } from './turns';

const notice = (over: Partial<InboxLike>): InboxLike => ({ id: 'i', kind: 'turn', feature: 'party-yarn', link: '/f/party-yarn/m/m1', key: 'turn:m1', at: 10, ...over });

describe('turnRefsFromInbox', () => {
  it('keeps my moves in party turn games only', () => {
    const refs = turnRefsFromInbox([
      notice({}), notice({ id: 'b', kind: 'gift', key: 'x', link: '/f/party-yarn/m/m2' }),
      notice({ id: 'c', feature: 'table-chess', key: 'y', link: '/f/table-chess/m/m3' }), notice({ id: 'd', key: 'z', link: null }),
    ], {});
    expect(refs).toEqual({ 'party-yarn': [{ id: 'm1', at: 10, link: '/f/party-yarn/m/m1' }] });
  });
  it('counts a match once, by key and by link, newest notice first', () => {
    const refs = turnRefsFromInbox([notice({ at: 1 }), notice({ id: 'b', at: 9 }), notice({ id: 'c', key: null, at: 5 })], {});
    expect(refs['party-yarn']).toEqual([{ id: 'm1', at: 9, link: '/f/party-yarn/m/m1' }]);
  });
  it('drops a notice about a session that is already in the stack', () => {
    const s = notice({ feature: 'party-fishy', key: 'k', link: '/f/party-fishy/s/s1' });
    expect(turnRefsFromInbox([s], { 'party-fishy': ['s1'] })).toEqual({});
    expect(turnRefsFromInbox([{ ...s, link: '/f/party-fishy/m/s12' }], { 'party-fishy': ['s1'] })['party-fishy']).toHaveLength(1);
  });
  it('lets a notice without a match stand for the game only when nothing else does', () => {
    const lobby = notice({ id: 'l', key: 'party:party-yarn:me', link: '/f/party-yarn', at: 20 });
    expect(turnRefsFromInbox([lobby], {})['party-yarn']).toEqual([{ id: 'party:party-yarn:me', at: 20, link: '/f/party-yarn' }]);
    expect(turnRefsFromInbox([lobby, notice({})], {})['party-yarn']!.map((t) => t.id)).toEqual(['m1']);
    expect(turnRefsFromInbox([lobby], { 'party-yarn': ['s'] })).toEqual({});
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
  it('puts shared decks first and lists games without one', () => {
    const deck = (id: string, title: string) => ({ def: { id, title, packs: [] } }) as unknown as Deck<unknown>;
    const shared = [deck('party-deck-kit.wildcards', 'Wild')];
    const { known, elsewhere } = arrangeDecks(shared, [shared[0]!, deck('party-b.x', 'B'), deck('party-a.y', 'Z'), deck('party-a.x', 'A'), deck('party-gone.x', 'Gone')],
      [game('party-a', { priority: 1 }), game('party-b', { priority: 2 }), game('party-c')]);
    expect(known.map((k) => [k.deck.def.title, k.moduleId])).toEqual([['Wild', null], ['A', 'party-a'], ['Z', 'party-a'], ['B', 'party-b']]);
    expect(elsewhere.map((g) => g.id)).toEqual(['party-c']);
  });
});
