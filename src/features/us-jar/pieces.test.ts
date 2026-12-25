import { describe, expect, it } from 'vitest';
import { canTurn, flat, inJar, justLanded, JUST_LANDED_MS, mineOf, placeOf, pourOffered, trayOf, yoursInJar } from './pieces';
import { ME, YOU, piece } from './testPiece';

const TODAY = '2026-12-27';
const held = (openDay: string, over = {}) => piece({ holdForJarDay: true, openDay, ...over });

describe('placeOf', () => {
  it('sorts a note by hold, open day and turning', () => {
    expect(placeOf(piece(), TODAY)).toBe('fresh');
    expect(placeOf(held('2026-12-26'), TODAY)).toBe('due');
    expect(placeOf(held('2026-12-27'), TODAY)).toBe('due');
    expect(placeOf(held('2026-12-28'), TODAY)).toBe('held');
    for (const t of [piece({ openedAt: 1 }), held('2026-12-28', { openedAt: 1 }), piece({ kind: 'stamp', openedAt: 1 })]) expect(placeOf(t, TODAY)).toBe('mosaic');
    expect(placeOf(piece({ kind: 'stamp' }), TODAY)).toBe('chip');
  });
});

describe('membership', () => {
  const fresh = piece({ at: 30 });
  const chip = piece({ at: 10, kind: 'stamp' });
  const due = held('2026-12-20', { at: 20 });
  const later = held('2027-01-03', { at: 40, sealed: true, text: undefined });
  const given = piece({ at: 5, from: ME, to: YOU });
  const givenHeld = held('2027-01-03', { at: 4, from: ME, to: YOU });
  const givenChip = piece({ at: 3, from: ME, to: YOU, kind: 'stamp' });
  const turned = piece({ at: 2, openedAt: 9 });
  const all = [fresh, chip, due, later, given, givenHeld, givenChip, turned];

  it('puts what is mine in the right places, oldest first', () => {
    const mine = mineOf(all, ME, TODAY);
    expect(mine).toEqual({ due: [due], fresh: [fresh], chips: [chip], held: [later] });
    expect(trayOf(mine)).toEqual([chip, fresh]);
  });
  it('draws every unturned piece in the jar, and lists only the notes I gave', () => {
    expect(inJar(all)).toEqual([givenChip, givenHeld, given, chip, due, fresh, later]);
    expect(yoursInJar(all, ME)).toEqual([givenHeld, given]);
  });
  it('offers a pour for due notes any day, and for anything of mine on jar day', () => {
    const only = (...t: typeof all) => mineOf(t, ME, TODAY);
    expect(pourOffered(only(due), TODAY, 3)).toBe(true);
    expect(pourOffered(only(fresh, chip), TODAY, 3)).toBe(false);
    expect(pourOffered(only(fresh), TODAY, 0)).toBe(true);
    expect(pourOffered(only(chip), TODAY, 0)).toBe(true);
    expect(pourOffered(only(later, given), TODAY, 0)).toBe(false);
  });
  it('lets only the reader turn a piece, and only once it may open', () => {
    expect(canTurn(fresh, ME, TODAY)).toBe(true);
    expect(canTurn(fresh, YOU, TODAY)).toBe(false);
    expect(canTurn(later, ME, TODAY)).toBe(false);
    expect(canTurn(turned, ME, TODAY)).toBe(false);
  });
  it('shows the last three turned over within a week', () => {
    const now = 10 * JUST_LANDED_MS;
    const at = (ago: number) => piece({ openedAt: now - ago });
    const [a, b, c, d] = [at(1), at(2), at(3), at(4)];
    expect(justLanded([d, b, a, c, at(JUST_LANDED_MS + 1), fresh], now)).toEqual([a, b, c]);
  });
});

describe('flat', () => {
  it('joins the filled parts, prefers the quick text, and gives nothing for a sealed note', () => {
    expect(flat({ text: 'tea' })).toBe('tea');
    expect(flat({ parts: { did: 'a', meant: 'c' } })).toBe('a\nc');
    expect(flat({})).toBe('');
  });
});
