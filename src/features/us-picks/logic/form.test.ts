import { describe, expect, it } from 'vitest';
import { decks } from '../content';
import type { SavedSet } from '../types';
import { ANA, decided, pickOf, T0 } from './fixtures';
import {
  addChips, addTyped, again, blank, countOn, freshHandful, fromDeck, fromHandoff, fromSet, settle, swapHandful, toggleChip, trimPool, withDraft, type DealWorld,
} from './form';

const world: DealWorld = { decks, hidden: new Set(), history: { bySrc: new Map(), byTitle: new Map() }, today: '2026-05-12', apart: false, favourites: true };
const many = (n: number): string[] => Array.from({ length: n }, (_, i) => `Thing ${i}`);
const setOf = (n: number, mode: SavedSet['mode'] = 'swipe'): SavedSet => ({
  id: 's1', v: 1, name: 'Fridays', emoji: '🎬', question: 'Film?', mode, by: ANA, createdAt: T0,
  options: Object.fromEntries(many(n).map((title, i) => [`k${i}`, { title, at: i }])),
});

describe('the pool', () => {
  it('switches on sixteen and keeps the rest', () => {
    const p = fromHandoff({ question: 'Which?', options: many(20) });
    expect(p.pool).toHaveLength(20);
    expect(countOn(p.pool)).toBe(16);
    expect(toggleChip(p.pool, 'thing 17')).toBeNull();
    expect(countOn(toggleChip(p.pool, 'thing 0')!)).toBe(15);
  });
  it('adds typed titles once, trims, and shuffles only the deck cards', () => {
    const pool = addChips([], [{ title: 'Soup', src: 'food-009' }]);
    expect(addTyped(pool, 'soup')).toMatchObject({ added: 0, repeats: 1 });
    const typed = addTyped(pool, 'mine, yours').pool;
    expect(countOn(trimPool(typed, 2))).toBe(2);
    const swapped = swapHandful(typed, decks[0]!.cards.slice(0, 3));
    expect(swapped.map((c) => c.title)).toEqual(['Dumplings', 'Something in broth', 'Breakfast for dinner', 'mine', 'yours']);
  });
});

describe('the ways in', () => {
  it('deals eight from a deck, five from the strike-out deck', () => {
    const dinner = fromDeck(decks[0]!, '/new/deck/food', 'seed', world);
    expect(countOn(dinner.pool)).toBe(8);
    expect(settle({ ...dinner }, true)).toMatchObject({ n: 8, mode: 'swipe' });
    const chores = fromDeck(decks[5]!, '/new/deck/chores', 'seed', world);
    expect(settle({ ...chores }, true)).toMatchObject({ n: 5, mode: 'strike' });
    expect(settle({ ...chores }, false).mode).toBe('tide');
  });
  it('takes a set whole when it fits and deals a handful when it does not', () => {
    expect(countOn(fromSet(setOf(12), '/x', 's', world).pool)).toBe(12);
    expect(countOn(fromSet(setOf(20), '/x', 's', world).pool)).toBe(8);
    expect(countOn(fromSet(setOf(9, 'strike'), '/x', 's', world).pool)).toBe(5);
    expect(countOn(fromSet(setOf(20, 'tide'), '/x', 's', world).pool)).toBe(12);
  });
  it('asks again without the old answer', () => {
    const p = again(decided({ winner: 'o02' }), '/new/again/pick-1');
    expect(p.pool.filter((c) => !c.on).map((c) => c.title)).toEqual(['Soup']);
    expect(p.after?.id).toBe('pick-1');
  });
  it('brings back an unsent form only to where it was written', () => {
    const draft = { question: 'Mine', pool: [{ title: 'A', on: true }], origin: '/new', mode: 'tide' as const };
    expect(withDraft(blank('/new'), draft)).toMatchObject({ question: 'Mine', mode: 'tide' });
    expect(withDraft(blank('/new/mode/tide', 'tide'), draft).question).toBe('');
  });
});

describe('a fresh handful', () => {
  it('never repeats what you both just passed on', () => {
    const hand = fromDeck(decks[0]!, '/x', 'seed', world).pool.map((c) => c.title);
    const old = pickOf({ stage: 'none', deckId: 'food', titles: hand });
    const next = freshHandful(old, [], 'again', world)!;
    expect(next).toHaveLength(8);
    expect(next.some((o) => hand.includes(o.title))).toBe(false);
    expect(next.every((o) => o.hint && o.src)).toBe(true);
  });
  it('is not offered when fewer than three are left', () => {
    expect(freshHandful(pickOf({ stage: 'none' }), [], 's', world)).toBeNull();
    expect(freshHandful(pickOf({ stage: 'none', setId: 's1', titles: many(8) }), [setOf(10)], 's', world)).toBeNull();
    expect(freshHandful(pickOf({ stage: 'none', setId: 's1', titles: many(8) }), [setOf(11)], 's', world)).toHaveLength(3);
  });
});
