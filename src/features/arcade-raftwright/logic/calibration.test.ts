// A loose balance check: a greedy bot (best immediate score, ties to the lowest spot) plays 100 Deck of 20 seeds.
// It is not a strong player, so it should still get most decks finished. The spread is what the par band is judged by.
import { expect, test } from 'vitest';
import { bundle } from './bundles';
import { DECK, canPlace, unpackBoard, wouldComplete } from './deck';
import { newRun, place, scorePlacement } from './rules';
import type { CoreState } from './types';

function botMove(core: CoreState): { slot: number; col: number; row: number } | null {
  const board = unpackBoard(core.board);
  let best: { slot: number; col: number; row: number } | null = null;
  let bestScore = -1;
  core.tray.forEach((held, slot) => {
    if (!held) return;
    const b = bundle(held.code);
    for (let row = DECK.rows - b.h; row >= 0; row--) {
      for (let col = 0; col <= DECK.cols - b.w; col++) {
        if (!canPlace(board, held.code, col, row)) continue;
        const { rows, cols } = wouldComplete(board, held.code, col, row);
        const score = scorePlacement({
          n: b.n, rows: rows.length, cols: cols.length, chain: core.chain + 1, clearSailing: false, fullOrder: false,
        }) * 10 + row;
        if (score > bestScore) {
          bestScore = score;
          best = { slot, col, row };
        }
      }
    }
  });
  return best;
}

test('a greedy bot stows all twenty on at least half of 100 seeds', () => {
  const scores: number[] = [];
  let complete = 0;
  for (let seed = 1; seed <= 100; seed++) {
    let core = newRun({ seed, recipe: 'standard', rotation: false, limit: 20 });
    for (let move = botMove(core); core.status === 'playing' && move; move = botMove(core)) {
      core = place(core, move.slot, move.col, move.row).core;
    }
    if (core.status === 'complete') complete += 1;
    scores.push(core.score);
  }
  scores.sort((a, b) => a - b);
  const at = (q: number) => scores[Math.floor(q * 99)]!;
  expect(complete, `complete ${complete}, score p10 ${at(0.1)}, median ${at(0.5)}, p90 ${at(0.9)}`).toBeGreaterThanOrEqual(50);
  expect(at(0.5), `score p10 ${at(0.1)}, median ${at(0.5)}, p90 ${at(0.9)}, complete ${complete}`).toBeGreaterThan(150);
}, 60_000);
