import { describe, expect, it } from 'vitest';
import { CATALOG, byId } from './fixtures';
import { NO_FILTER, cleanFilter, filterShelf, fitsTime, isFiltered, matchesFlavour, minutesText, sortShelf, visibleEntries } from './shelf';
import type { ShelfFilter } from './shelf';

const none = { mine: new Set<string>(), theirs: new Set<string>() };
const ids = (list: readonly { id: string }[]): string[] => list.map((e) => e.id.replace('table-', ''));
const only = (f: Partial<ShelfFilter>, favs = none): string[] => ids(filterShelf(CATALOG, { ...NO_FILTER, ...f }, favs));

describe('the shelf', () => {
  it('holds only installed games, in catalog order', () => {
    const shelf = visibleEntries(CATALOG, new Set(['table-yacht', 'table-reversi', 'us-lists', 'table-nook']));
    expect(ids(shelf)).toEqual(['reversi', 'yacht']);
  });

  it('10 minutes: the reference list', () => {
    expect(only({ time: 10 }).sort()).toEqual(
      ['code-breaker', 'deciders', 'dots-boxes', 'four-in-a-row', 'go-fish', 'gomoku', 'hex', 'liars-dice', 'mancala', 'shut-the-box', 'speed',
        'ultimate-ttt', 'yacht'],
    );
    expect(fitsTime(byId('reversi'), 10)).toBe(false);
    expect(fitsTime(byId('sea-battle'), 10)).toBe(false);
  });

  it('20 minutes: all but the long ones; 40: everything', () => {
    const long = ids(CATALOG).filter((id) => !only({ time: 20 }).includes(id));
    expect(long).toEqual(['chess', 'cribbage']);
    expect(only({ time: 40 })).toHaveLength(CATALOG.length);
  });

  it('flavours: a mixed game is both lucky and clever, and bluffs only when it hides something', () => {
    const backgammon = byId('backgammon'); // mix, open
    const cribbage = byId('cribbage'); // mix, hidden hands
    expect([matchesFlavour(backgammon, 'luck'), matchesFlavour(backgammon, 'skill'), matchesFlavour(backgammon, 'bluff')]).toEqual([true, true, false]);
    expect(matchesFlavour(cribbage, 'bluff')).toBe(true);
    expect(matchesFlavour(byId('liars-dice'), 'bluff')).toBe(true);
    expect(matchesFlavour(byId('liars-dice'), 'luck')).toBe(false);
    expect(matchesFlavour(byId('speed'), 'skill')).toBe(true);
    expect(matchesFlavour(byId('code-breaker'), 'bluff')).toBe(false); // hidden, but pure skill
  });

  it('good while apart leaves out side-by-side and real-time games', () => {
    const left = ids(CATALOG).filter((id) => !only({ apart: true }).includes(id));
    expect(left).toEqual(['cribbage', 'speed']);
  });

  it('favourites keeps what either of us hearted', () => {
    expect(only({ favs: true })).toEqual([]);
    expect(only({ favs: true }, { mine: new Set(['table-go']), theirs: new Set(['table-chess', 'table-go']) })).toEqual(['chess', 'go']);
  });

  it('all four together', () => {
    const favs = { mine: new Set(['table-liars-dice', 'table-golf']), theirs: new Set(['table-cribbage', 'table-go']) };
    expect(only({ time: 10, flavour: 'bluff', apart: true, favs: true }, favs)).toEqual(['liars-dice']);
    expect(only({ time: 20, flavour: 'bluff', apart: true, favs: true }, favs)).toEqual(['golf', 'liars-dice']);
  });

  it('sorts shared hearts first, then mine, then the rest as they come', () => {
    const favs = { mine: new Set(['table-go', 'table-yacht', 'table-chess']), theirs: new Set(['table-yacht', 'table-reversi']) };
    expect(ids(sortShelf(CATALOG, favs)).slice(0, 5)).toEqual(['yacht', 'chess', 'go', 'four-in-a-row', 'reversi']);
    expect(sortShelf(CATALOG, none)).toEqual([...CATALOG]);
  });

  it('repairs a stored filter', () => {
    expect(cleanFilter(null)).toEqual(NO_FILTER);
    expect(cleanFilter({ time: 15 as never, flavour: 'skill', favs: true })).toEqual({ time: null, flavour: 'skill', apart: false, favs: true });
    expect(isFiltered(NO_FILTER)).toBe(false);
    expect(isFiltered({ ...NO_FILTER, apart: true })).toBe(true);
  });

  it('writes minutes', () => {
    expect(minutesText([5, 10])).toBe('5–10 min');
    expect(minutesText([5, 5])).toBe('5 min');
  });
});
