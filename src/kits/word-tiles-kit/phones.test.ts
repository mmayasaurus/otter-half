/// <reference types="node" />
// Two phones, one log. Each side holds only what the match document stores and must arrive at the same game.
// Everything here goes through the public entry, the way `word-raft-tiles` uses it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type Move, type Seat, type TileLexicon, type TileMode, type TileState, RULES_VERSION, applyMove, botMove,
  createTestLexicon, createTileLexicon,
  decodeMoves, encodeMove, finalScores, isSupported, newGame, replay, validateMove, visibleRacks,
} from './index';
import { mulberry32 } from './bag';
import { realDictionary } from './fixtures';

interface Stored {
  seed: number;
  mode: TileMode;
  rulesVersion: number;
  log: string[];
}
/** What actually crosses the wire. */
const sync = (doc: Stored): Stored => JSON.parse(JSON.stringify(doc)) as Stored;
const rebuild = (doc: Stored): TileState => replay(doc.seed, doc.mode, decodeMoves(doc.log));

/** The package's own list: it never changes, so with it a seed always plays the same game to the same ending. */
const fixedLexicon = (): TileLexicon =>
  createTestLexicon(readFileSync('node_modules/word-list/words.txt', 'utf8').split(/\r?\n/).filter((w) => w.length >= 2 && w.length <= 8));

interface Game {
  mode: TileMode;
  seed: number;
  /** How a game over the fixed list ends, with seat 0 ending it so that seat 1 gets a final turn; null: the real dictionary. */
  ending: 'rack-out' | 'stalled' | null;
}
const GAMES: Game[] = [
  { mode: 'versus', seed: 20, ending: null },
  { mode: 'coop', seed: 21, ending: null },
  { mode: 'versus', seed: 10, ending: 'rack-out' },
  { mode: 'coop', seed: 1, ending: 'rack-out' },
  { mode: 'versus', seed: 4, ending: 'stalled' },
  { mode: 'coop', seed: 8, ending: 'stalled' },
];

describe('two phones', () => {
  it.each(GAMES)('$mode, seed $seed, stays in step to the final score (ending: $ending)', { timeout: 60_000 }, ({ mode, seed, ending }) => {
    const lex = ending ? fixedLexicon() : createTileLexicon(realDictionary());
    const rng = mulberry32(seed);
    const docs: [Stored, Stored] = [
      { seed, mode, rulesVersion: RULES_VERSION, log: [] },
      { seed, mode, rulesVersion: RULES_VERSION, log: [] },
    ];
    expect(isSupported(docs[0].rulesVersion)).toBe(true);
    let states: [TileState, TileState] = [newGame(seed, mode), newGame(seed, mode)];
    const kinds = new Set<Move['kind']>();
    let finalTurns = 0;

    while (states[0].phase !== 'over') {
      const mover: Seat = states[0].turn;
      const other: Seat = mover === 0 ? 1 : 0;
      const mine = states[mover];
      if (mine.phase === 'final-turns') {
        finalTurns += 1;
        expect(mover).toBe(1);
      }
      const move: Move =
        docs[mover].log.length === 5 ? { kind: 'swap', letters: mine.racks[mover].slice(0, 3) } : botMove(mine, lex, 2, rng);
      kinds.add(move.kind);
      const verdict = validateMove(mine, move, lex);
      if (!verdict.ok) throw new Error(verdict.reason);

      docs[mover] = { ...docs[mover], log: [...docs[mover].log, encodeMove(verdict.scored.move)] };
      docs[other] = sync(docs[mover]);
      const next: [TileState, TileState] = [states[0], states[1]];
      next[mover] = applyMove(mine, verdict.scored);
      next[other] = rebuild(docs[other]);
      states = next;

      expect(states[0]).toEqual(states[1]);
      for (const seat of [0, 1] as const) {
        const view = visibleRacks(states[seat], seat);
        expect(view.mine).toEqual(states[seat].racks[seat]);
        const open = mode === 'coop' || states[seat].phase === 'over';
        expect(view.theirs).toEqual(open ? states[seat].racks[seat === 0 ? 1 : 0] : null);
      }
    }

    expect(docs[0].log.length).toBeGreaterThanOrEqual(20);
    expect(JSON.stringify(docs[0]).length).toBeLessThan(2048);
    expect(kinds).toContain('swap');
    expect(states[0].turnsTaken[0]).toBe(states[0].turnsTaken[1]);
    expect(finalScores(states[0])).toEqual(finalScores(states[1]));
    if (ending) expect([states[1].endReason, finalTurns]).toEqual([ending, 1]);
  });
});
