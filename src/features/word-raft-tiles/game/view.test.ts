import { describe, expect, it } from 'vitest';
import { REASON_COPY, RAFT_RULES, checkStructure, createTestLexicon, validateMove } from '@/kits/word-tiles-kit';
import type { TileMode, TileState } from '@/kits/word-tiles-kit';
import { cellSize } from '../config';
import { copy } from '../data/copy';
import { replayCached } from './defs';
import { LEXICON_ONE, lay, position, twelveMoves, wholeGame } from './fixtures';
import {
  canLaunch, cellInfo, cellLabel, finalTurnText, marginBand, outcomeWord, playButton, praiseFor, resultModel, sortForLobby, stallText, stripModel,
  unknownText, unseenTiles, wordBox,
} from './view';
import type { Verdict } from './view';

const ME = { name: 'Sam', me: true };
const ROBIN = { name: 'Robin', me: false };
const NAMES = ['Sam', 'Robin'] as const;
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

describe("what's left", () => {
  it('always adds up to the tiles nobody has shown me', () => {
    for (const mode of ['versus', 'solo', 'coop'] as TileMode[]) {
      for (let n = 0; n <= 40; n += 5) {
        const state = replayCached({ ...wholeGame(mode), log: wholeGame().log.slice(0, n) });
        for (const seat of [0, 1] as const) {
          const u = unseenTiles(state, seat);
          const theirs = mode === 'coop' || state.phase === 'over' ? 0 : state.racks[seat === 0 ? 1 : 0].length;
          expect(sum(u.counts)).toBe(state.bagCount + theirs);
          expect(u.total).toBe(u.vowels + u.consonants + u.blanks);
          expect(Object.values(u.counts).every((c) => c >= 0)).toBe(true);
        }
      }
    }
  });
  it('counts a blank on the board as a blank, not as its letter', () => {
    const u = unseenTiles(position({ 5: '...tidE....' }, { racks: [[], []] }), 0);
    expect(u.counts['?']).toBe(RAFT_RULES.blanks - 1);
    expect(u.counts.e).toBe(RAFT_RULES.distribution.e);
  });
});

describe('the strip and the Play button', () => {
  const base = { finished: false, myTurn: true, last: null, verdict: null, liveCheck: true, longLoading: false };
  const state = position({ 5: '...tide....' }, { racks: [['x', 'o', 's', 'a', 'n', 'q', 'u'], []] });
  const judge = (...parts: (string | number)[]): Verdict => ({ checked: true, result: validateMove(state, lay(...parts), LEXICON_ONE) });

  it('puts the end of the game and the other turn first', () => {
    expect(stripModel({ ...base, finished: true })).toEqual({ kind: 'over' });
    expect(stripModel({ ...base, myTurn: false, verdict: judge('s', 5, 7) })).toEqual({ kind: 'banner', entry: null });
    expect(stripModel(base).kind).toBe('banner');
    expect(playButton(null, false)).toEqual({ enabled: false, score: null });
  });
  it('gives the reason of the kit for a shape that cannot stand', () => {
    const verdict = judge('x', 0, 0);
    expect(stripModel({ ...base, verdict })).toEqual({ kind: 'reason', text: REASON_COPY['not-connected'] });
    expect(playButton(verdict, false).enabled).toBe(false);
  });
  it('lists every word of a good play, main word first', () => {
    const verdict = judge('s', 5, 7);
    const m = stripModel({ ...base, verdict });
    expect(m).toMatchObject({ kind: 'words', unknown: false, wait: null, chips: [{ word: 'tides', unknown: false }] });
    expect(playButton(verdict, false)).toEqual({ enabled: true, score: m.kind === 'words' ? m.total : -1 });
  });
  it('marks unknown words while arranging, unless told not to, and still lets me press Play', () => {
    const verdict = judge('q', 5, 7);
    expect(stripModel({ ...base, verdict })).toMatchObject({ kind: 'words', unknown: true, chips: [{ word: 'tideq', unknown: true }] });
    expect(stripModel({ ...base, verdict, liveCheck: false })).toMatchObject({ unknown: false, chips: [{ unknown: false }] });
    expect(playButton(verdict, false).enabled).toBe(true);
  });
  it('waits for the dictionary with the words in view', () => {
    const verdict: Verdict = { checked: false, result: checkStructure(state, lay('s', 5, 7)) };
    expect(stripModel({ ...base, verdict })).toMatchObject({ kind: 'words', wait: 'dictionary' });
    expect(playButton(verdict, false).enabled).toBe(false);
  });
  it('waits for the long list when a word has nine letters', () => {
    const long = position({ 5: 'tidetide...' }, { racks: [['s'], []] });
    const verdict: Verdict = { checked: true, result: validateMove(long, lay('s', 5, 8), LEXICON_ONE) };
    expect(verdict.result).toMatchObject({ reason: 'unknown-word', beyondDictionary: true });
    expect(stripModel({ ...base, verdict, longLoading: true })).toMatchObject({ wait: 'long', chips: [{ unknown: false }] });
    expect(playButton(verdict, true).enabled).toBe(false);
    expect(playButton(verdict, false).enabled).toBe(true);
    if (!verdict.result.ok && verdict.result.reason === 'unknown-word') {
      expect(unknownText(verdict.result, 'Robin')).toBe('Our dictionary stops at eight letters. Ask Robin to vouch for TIDETIDES.');
    }
  });
  it('names one unknown word, or several', () => {
    const r = { ok: false, reason: 'unknown-word', word: 'kelpy', unknown: ['kelpy'], beyondDictionary: false } as Parameters<typeof unknownText>[0];
    expect(unknownText(r, null)).toBe("KELPY isn't in our dictionary.");
    expect(unknownText({ ...r, unknown: ['kelpy', 'zz'] }, null)).toBe("KELPY and 1 more aren't in our dictionary.");
  });
  it('shows the Full Haul bonus', () => {
    const full = position({}, { racks: [[...'baskets'], []] });
    const verdict: Verdict = {
      checked: true, result: validateMove(full, lay('b', 5, 2, 'a', 5, 3, 's', 5, 4, 'k', 5, 5, 'e', 5, 6, 't', 5, 7, 's', 5, 8), createTestLexicon(['baskets'])),
    };
    expect(stripModel({ ...base, verdict })).toMatchObject({ kind: 'words', bonus: RAFT_RULES.fullRackBonus });
  });
});

describe('turn texts', () => {
  const at = (scorelessStreak: number, over: Partial<TileState> = {}) => position({}, { scorelessStreak, ...over });
  it('warns about the stall by seat and count', () => {
    expect(stallText(at(3), 1, 'Robin')).toBe('This ends the game.');
    expect(stallText(at(3), 0, 'Robin')).toBe("This ends the game after Robin's final turn.");
    expect(stallText(at(2), 0, 'Robin')).toBe(copy.turn.stallTwo);
    expect(stallText(at(2), 1, 'Robin')).toBe(copy.turn.stallTwo);
    expect(stallText(at(1), 0, 'Robin')).toBeNull();
    expect(stallText(at(3, { phase: 'final-turns' }), 1, 'Robin')).toBeNull();
  });
  it('tells both sides about the final turn', () => {
    const final = at(0, { phase: 'final-turns', turn: 1, endReason: 'rack-out' });
    expect(finalTurnText(final, 1, 'Sam')).toBe('Final turn: Sam went out. One last turn for you.');
    expect(finalTurnText(final, 0, 'Robin')).toBe('Final turn: Robin gets one more.');
    expect(finalTurnText({ ...final, endReason: 'stalled' }, 1, 'Sam')).toBe(copy.turn.finalStalled);
    expect(finalTurnText(at(0), 0, 'Robin')).toBeNull();
  });
  it('praises from ten points on', () => {
    expect(praiseFor(9, 'x')).toBeNull();
    expect(copy.praise.at(-1)!.lines).toContain(praiseFor(10, 'x'));
    expect(copy.praise[0]!.lines).toContain(praiseFor(50, 'x'));
  });
});

describe('cells', () => {
  const state = position({ 5: '...tidE....' });
  it('reads out what is there', () => {
    expect(cellLabel(state, 58, NAMES)).toBe('row 6, column 4, letter T, worth 1, played by Sam');
    expect(cellLabel(state, 61, NAMES)).toBe('row 6, column 7, blank as E, worth 0, played by Sam');
    expect(cellLabel(position({}), 60, NAMES)).toBe('row 6, column 6, Mooring, Start here · Word ×2, empty');
    expect(cellInfo(state, 61, NAMES)).toBe('blank as E · 0 · Sam, turn 1');
    expect(cellInfo(position({}), 60, NAMES)).toMatch(/^Mooring · /);
    expect(cellInfo(position({}), RAFT_RULES.premiums.indexOf('none'), NAMES)).toBeNull();
  });
  it('boxes a word', () => {
    expect(wordBox([58, 59, 60])).toEqual({ row: 5, col: 3, rows: 1, cols: 3 });
    expect(wordBox([5, 16])).toEqual({ row: 0, col: 5, rows: 2, cols: 1 });
  });
  it('sizes to the reference phones', () => {
    expect(cellSize(360, 380, 11)).toBe(31);
    expect(cellSize(390, 600, 11)).toBe(33);
    expect(cellSize(430, 600, 11)).toBe(37);
    expect(cellSize(800, 900, 11)).toBe(37);
    expect(cellSize(360, 200, 11)).toBe(28);
  });
});

describe('the lobby', () => {
  it('puts my turns first, newest move on top', () => {
    const g = (id: string, myTurn: boolean, lastMoveAt: number | null, startedAt = 0) => ({ id, myTurn, lastMoveAt, startedAt });
    const { mine, waiting } = sortForLobby([g('a', true, 5), g('b', false, 9), g('c', true, null, 7), g('d', false, 10)]);
    expect(mine.map((x) => x.id)).toEqual(['c', 'a']);
    expect(waiting.map((x) => x.id)).toEqual(['d', 'b']);
  });
  it('holds three rafts', () => {
    expect([0, 2, 3, 4].map(canLaunch)).toEqual([true, true, false, false]);
  });
});

describe('the result', () => {
  const state = replayCached(wholeGame());
  it('bands the margin', () => {
    expect([1, 5, 6, 20, 21, 60, 61].map(marginBand)).toEqual(['whisker', 'whisker', 'close', 'close', 'clear', 'clear', 'big']);
  });
  it('shows the working and speaks to the reader', () => {
    const r = resultModel({ id: 'm', state, mySeat: 0, resignedBy: null }, [ME, ROBIN]);
    expect(r).toMatchObject({ outcome: 'win', margin: 11 });
    expect(r.headline).toMatch(/^You /);
    expect(r.working[1]!.text).toMatch(/^239 − 3 for .* left on the rack = 236$/);
    expect(r.working[0]!.text).toBe('247, and an empty rack');
    expect(resultModel({ id: 'm', state, mySeat: 1, resignedBy: null }, [ROBIN, ME])).toMatchObject({ outcome: 'loss', working: [{ seat: 1 }, { seat: 0 }] });
  });
  it('knows a draw and a resignation', () => {
    const level = position({}, { phase: 'over', endReason: 'stalled', scores: [40, 40], racks: [[], []] });
    expect(resultModel({ id: 'm', state: level, mySeat: 0, resignedBy: null }, [ME, ROBIN])).toMatchObject({ outcome: 'draw', margin: 0 });
    const gone = resultModel({ id: 'm', state: replayCached(twelveMoves()), mySeat: 0, resignedBy: 1 }, [ME, ROBIN]);
    expect(gone).toMatchObject({ outcome: 'win', working: [] });
    expect(gone.headline).toMatch(/^Robin /);
    expect(outcomeWord('win', 14, 'Robin', false)).toBe('You won by 14');
    expect(outcomeWord('loss', 14, 'Robin', false)).toBe('Robin won by 14');
    expect(outcomeWord('draw', 0, 'Robin', false)).toBe('Draw');
    expect(outcomeWord('win', 0, 'Robin', true)).toBe('You won');
  });
});
