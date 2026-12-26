import { describe, expect, it } from 'vitest';
import { isIllegalMove } from '@/core/match/game';
import { testGame } from '@/core/match/testing';
import { scoreGuess, scoreSealed, sealWord } from '@/kits/word-kit';
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';
import { game } from './game';
import {
  MISS_SCORE, averageGuesses, boardFromGuesses, closeBoard, commonness, guessId, guessRun, hasDoubleLetter, hiddenWord, holdCourseBreak, letGoId,
  mayNudge, outcome, plate, seatBoard, setupState, verdictFor, whoIsOpen,
} from './rules';
import type { CloseFault, GuessDoc, KelpConfig, KelpMove, KelpState, Len, SeatIndex } from './rules';

const H = 3_600_000;
const FILLER = ['aback', 'abbey', 'abbot', 'abide', 'about', 'above', 'abuse', 'acorn', 'actor', 'acute', 'adapt'];

/** Ann (seat 0) hid `a`; Ben (seat 1) hid `b`. So Ann cracks `b`. */
function duel(a = 'coral', b = 'beach', holdCourse = false): KelpState {
  const hide = (word: string, salt: string) => ({ sealed: sealWord(word, salt), deep: false });
  const config: KelpConfig = {
    v: 1, length: a.length as Len, style: 'marks', holdCourse, inviteId: 'inv', challenger: 'ann',
    hid: { ben: hide(b, 's2'), ann: hide(a, 's1') },
  };
  return setupState(['ann', 'ben'], config);
}
const close = (s: KelpState, seat: SeatIndex, guesses: string[], letGo?: boolean) =>
  closeBoard(s, { t: 'close', guesses, ...(letGo ? { letGo } : {}) }, seat, 1000);

function faultOf(fn: () => unknown): string | null {
  try {
    fn();
    return null;
  } catch (err) {
    if (!isIllegalMove(err)) throw err;
    return err.message;
  }
}

describe('closeBoard', () => {
  const refusals: [CloseFault, () => unknown][] = [
    ['board-closed', () => close(close(duel(), 0, ['beach']), 0, ['beach'])],
    ['too-many', () => close(duel(), 0, FILLER)],
    ['bad-word', () => close(duel(), 0, ['bea', 'beach'])],
    ['repeat', () => close(duel(), 0, ['reach', 'reach', 'beach'])],
    ['early-crack', () => close(duel(), 0, ['beach', 'reach'])],
    ['hold-course', () => close(duel('coral', 'beach', true), 0, ['reach', 'coral', 'beach'])],
    ['not-finished', () => close(duel(), 0, ['reach'])],
  ];
  it.each(refusals)('refuses: %s', (reason, attempt) => expect(faultOf(attempt)).toBe(reason));

  it('refuses words with anything but a to z', () => {
    expect(faultOf(() => close(duel(), 0, ['BEACH']))).toBe('bad-word');
  });
  it('allows the same guesses when hold course is off', () => {
    expect(close(duel(), 0, ['reach', 'coral', 'beach']).seats[0].board.status).toBe('cracked');
  });
  it('closes as cracked, washed or let go, and leaves the input alone', () => {
    const start = duel();
    expect(close(start, 0, ['reach', 'beach']).seats[0].board).toEqual({ status: 'cracked', guesses: ['reach', 'beach'], closedAt: 1000 });
    expect(close(start, 0, FILLER.slice(0, 10)).seats[0].board.status).toBe('washed');
    expect(close(start, 0, [], true).seats[0].board).toMatchObject({ status: 'let-go', guesses: [] });
    expect(start).toEqual(duel());
  });
  it('counts a crack as a crack even with the let-go mark', () => {
    expect(close(duel(), 0, ['beach'], true).seats[0].board.status).toBe('cracked');
  });
});

describe('notices', () => {
  const state = duel();
  const notice = (event: 'start' | 'turn' | 'half' | 'over', reason?: string) => game.notice!({
    event, matchId: 'm', from: { id: 'ben', name: 'Iris' }, toSeat: 0, state,
    config: { ...state.cfg, inviteId: 'inv', challenger: 'ann', hid: {} },
    status: event === 'over' ? 'finished' : 'active', result: event === 'over' ? { winner: 1, reason } : null,
    standard: { title: 'Iris won Kelp Code', link: '/x' },
  });
  it('say that a word is ready, and that the reveal is, but never who won or who is done', () => {
    expect(notice('start')).toEqual({ title: "Iris' word is ready to crack", body: '5 letters, ten guesses, no rush.' });
    expect(notice('half')).toBeNull();
    expect(notice('over', 'fewer')).toEqual({ title: 'The reveal is ready', body: 'Both boards are in.' });
    expect(notice('over', 'resign')?.title).toBe('Iris won Kelp Code');
  });
});

describe('turn and outcome', () => {
  it('follows the open boards', () => {
    const s0 = duel();
    const s1 = close(s0, 0, ['beach']);
    expect([whoIsOpen(s0), whoIsOpen(s1), whoIsOpen(close(s0, 1, ['coral']))]).toEqual(['both', 1, 0]);
    expect(whoIsOpen(close(s1, 1, ['coral']))).toBeNull();
    expect([outcome(s0), outcome(s1)]).toEqual([null, null]);
  });
  it('gives it to the fewer guesses, and a crack always beats a miss', () => {
    expect(outcome(close(close(duel(), 0, ['reach', 'beach']), 1, ['coral']))).toEqual({ winner: 1, reason: 'fewer' });
    const late = close(duel(), 0, [...FILLER.slice(0, 9), 'beach']);
    expect(outcome(close(late, 1, [], true))).toEqual({ winner: 0, reason: 'fewer' });
  });
  it('is in sync, or both away', () => {
    expect(outcome(close(close(duel(), 0, ['beach']), 1, ['coral']))).toEqual({ winner: 'draw', reason: 'in-sync' });
    expect(outcome(close(close(duel(), 0, [], true), 1, FILLER.slice(0, 10)))).toEqual({ winner: 'draw', reason: 'both-away' });
  });
  it('survives random duels through the match engine', () => {
    const words = ['beach', 'coral', ...FILLER];
    const report = testGame(game, {
      randomPlayouts: 60,
      config: {
        v: 1, length: 5, style: 'marks', holdCourse: false, inviteId: 'inv', challenger: 'member-a',
        hid: { 'member-a': { sealed: sealWord('coral', 'x'), deep: false }, 'member-b': { sealed: sealWord('beach', 'y'), deep: true } },
      },
      sample: (_s, _seat, rng): KelpMove => ({ t: 'close', guesses: rng.shuffle([...words]).slice(0, 1 + rng.int(0, 9)), letGo: rng.chance(0.7) }),
    });
    expect(report.unfinished).toBe(0);
    expect(report.wins[0] + report.wins[1] + report.draws).toBe(60);
  });
});

describe('feedback', () => {
  const marks = (answer: string, guess: string) => boardFromGuesses(sealWord(answer, 'q'), [guess]).rows[0].marks;
  it('handles repeated letters', () => {
    expect(marks('otter', 'trout')).toEqual(['adrift', 'adrift', 'adrift', 'gone', 'adrift']);
    expect(marks('otter', 'tatty')).toEqual(['adrift', 'gone', 'anchored', 'gone', 'gone']);
  });
  it('is the same sealed and plain, 200 pairs per length', () => {
    const dict = loadTestDictionary('core');
    for (const n of [4, 5, 6]) {
      const words = dict.words(n);
      for (let i = 0; i < 200; i++) {
        const answer = words[(i * 7919 + 13) % words.length];
        const guess = words[(i * 104_729 + 71) % words.length];
        expect(scoreSealed(sealWord(answer, `salt${i}`), guess)).toEqual(scoreGuess(answer, guess));
      }
    }
  }, 30_000); // 1,200 slow hashes: a second alone, much more on a crowded machine
});

describe('holdCourseBreak', () => {
  const rows = (answer: string, ...words: string[]) => boardFromGuesses(sealWord(answer, 'q'), words).rows;
  it('names the lowest dropped anchor, across rows', () => {
    const board = rows('beach', 'reach'); // each anchored in 2 to 5
    expect(holdCourseBreak(board, 'teach')).toBeNull();
    expect(holdCourseBreak(board, 'beads')).toEqual({ pos: 3, letter: 'c' });
    expect(holdCourseBreak(rows('beach', 'bored', 'coach'), 'coral')).toEqual({ pos: 0, letter: 'b' });
  });
  it('does not bind adrift letters', () => {
    expect(holdCourseBreak(rows('otter', 'trout'), 'magma')).toBeNull();
    expect(holdCourseBreak([], 'coral')).toBeNull();
  });
});

describe('boards from stored guesses', () => {
  const sealed = sealWord('beach', 'q');
  it('knows open, cracked, washed and let go', () => {
    expect(boardFromGuesses(sealed, []).status).toBe('open');
    expect(boardFromGuesses(sealed, ['reach']).status).toBe('open');
    expect(boardFromGuesses(sealed, ['reach', 'beach'], { letGo: true }).status).toBe('cracked');
    expect(boardFromGuesses(sealed, FILLER).status).toBe('washed');
    expect(boardFromGuesses(sealed, ['reach'], { letGo: true }).status).toBe('let-go');
  });
  it('leaves out what two devices could have garbled, so the board can always be closed', () => {
    const board = boardFromGuesses(sealed, ['reach', 'reach', 'be', 'coral', 'beach', 'teach'], { holdCourse: true });
    expect(board.rows.map((r) => r.word)).toEqual(['reach', 'beach']);
    const closed = close(duel('coral', 'beach', true), 0, board.rows.map((r) => r.word));
    expect(closed.seats[0].board.status).toBe('cracked');
  });
  it('reads the unbroken run and ignores orphans', () => {
    const docs = new Map<string, GuessDoc>([
      [guessId('m', 0, 0), { w: 'reach' }], [guessId('m', 0, 2), { w: 'beach' }], [guessId('m', 1, 0), { w: 'coral' }],
      [letGoId('m', 1), { letGo: true }],
    ]);
    expect(guessRun(docs, 'm', 0)).toEqual({ words: ['reach'], next: 1, letGo: false });
    expect(guessRun(docs, 'm', 1)).toEqual({ words: ['coral'], next: 1, letGo: true });
  });
  it('prefers the closed copy in the match', () => {
    const state = close(duel(), 0, ['beach']);
    expect(seatBoard(state, 0, { words: [], letGo: false })).toMatchObject({ status: 'cracked', rows: [{ word: 'beach' }] });
    expect(seatBoard(state, 1, { words: ['beach'], letGo: false })).toMatchObject({ status: 'open', rows: [{ word: 'beach' }] });
  });
  it('averages cracked boards only', () => {
    const boards = [['beach'], ['reach', 'beach'], ['reach', 'teach', 'beach'], ['reach']].map((w) => boardFromGuesses(sealed, w));
    expect(averageGuesses(boards)).toBe(2);
    expect(averageGuesses([boards[3]])).toBeNull();
  });
});

describe('verdictFor', () => {
  const kinds = (s: KelpState, result = outcome(s)) => ([0, 1] as const).map((seat) => verdictFor(s, result!, seat).kind);
  const cracked = close(duel(), 0, ['beach']);
  it('covers all eight kinds from both seats', () => {
    expect(kinds(close(cracked, 1, ['coral']))).toEqual(['in-sync', 'in-sync']);
    expect(kinds(close(close(duel(), 0, [], true), 1, [], true))).toEqual(['both-away', 'both-away']);
    expect(kinds(close(cracked, 1, ['actor', 'coral']))).toEqual(['win', 'loss']);
    expect(kinds(close(cracked, 1, [], true))).toEqual(['only-me', 'only-them']);
    expect(kinds(duel(), { winner: 1, reason: 'resign' })).toEqual(['called-off-me', 'called-off-them']);
  });
  it('measures the gap', () => {
    const s = close(cracked, 1, ['actor', 'about', 'coral']);
    expect(verdictFor(s, outcome(s)!, 1)).toEqual({ kind: 'loss', mine: 3, diff: 2 });
    expect(MISS_SCORE).toBe(11);
  });
});

describe('hiddenWord', () => {
  it('needs neither phone: secret, cracking guess, then the seal', () => {
    const s = close(duel(), 0, ['reach', 'beach']);
    expect([hiddenWord(s, 1), hiddenWord(s, 0), hiddenWord(s, 0, { word: 'coral' })]).toEqual(['beach', 'coral', 'coral']);
  });
  it('admits when a seal is damaged', () => {
    const s = duel();
    s.seats[0].hid = { ...s.seats[0].hid, slots: [1, 2, 3, 4, 5] };
    expect(hiddenWord(s, 0)).toBeNull();
  });
});

describe('hiding', () => {
  it('has three tiers', () => {
    const dict = makeTestDictionary({ words: ['beach', 'zorse', 'coral'], common: ['beach'], familiar: ['beach', 'coral'], vouched: ['wubby'] });
    expect(['beach', 'coral', 'zorse', 'wubby'].map((w) => commonness(dict, w))).toEqual(['common', 'common', 'deep', 'raft']);
  });
  it('spots double letters', () => {
    expect([hasDoubleLetter('otter'), hasDoubleLetter('beach')]).toEqual([true, false]);
  });
});

describe('plate and nudges', () => {
  it('counts what I owe, not what I wait for', () => {
    const invites = [
      { from: 'ann', status: 'open' as const }, { from: 'ann', status: 'passed' as const }, { from: 'ben', status: 'open' as const },
    ];
    const boards = [
      { live: true, status: 'open' as const }, { live: true, status: 'cracked' as const }, { live: false, status: 'open' as const },
    ];
    expect(plate('ann', invites, boards)).toBe(2);
    expect(plate('cat', [], [])).toBe(0);
  });
  it('is gentle with nudges', () => {
    expect(mayNudge(0, undefined, H - 1)).toBe(false);
    expect(mayNudge(0, undefined, H)).toBe(true);
    expect(mayNudge(0, { nudgedAt: H, nudges: 1 }, 2 * H - 1)).toBe(false);
    expect(mayNudge(0, { nudgedAt: H, nudges: 1 }, 2 * H)).toBe(true);
    expect(mayNudge(0, { nudgedAt: H, nudges: 2 }, 9 * H)).toBe(false);
  });
});
