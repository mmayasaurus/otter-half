// Prints what a search costs. Only the step counts are asserted: milliseconds depend on who else is on the machine.
import { expect, it } from 'vitest';
import { realDictionary } from './fixtures';
import { createTileLexicon } from './lexicon';
import { SEARCH_NODE_BUDGET, searchMoves } from './search';
import { applyMove, newGame } from './state';

it('30 positions of greedy play fit the default budget', { timeout: 120_000 }, () => {
  const lex = createTileLexicon(realDictionary());
  const rows: { blanks: number; nodes: number; ms: number; plays: number; complete: boolean }[] = [];
  for (let seed = 1; rows.length < 30; seed++) {
    let state = newGame(seed, 'versus');
    for (let turn = 0; turn < 10 && rows.length < 30; turn++) {
      const from = performance.now();
      const { moves, nodes, complete } = searchMoves(state, lex);
      const blanks = state.racks[state.turn].filter((ch) => ch === '?').length;
      rows.push({ blanks, nodes, ms: Math.round((performance.now() - from) * 10) / 10, plays: moves.length, complete });
      if (!moves[0]) break;
      state = applyMove(state, moves[0]);
    }
  }
  console.log(rows.map((r) => `blanks ${r.blanks} · ${r.nodes} nodes · ${r.ms} ms · ${r.plays} plays${r.complete ? '' : ' (cut)'}`).join('\n'));
  const plain = rows.filter((r) => r.blanks === 0);
  expect(plain.length).toBeGreaterThan(15);
  expect(plain.every((r) => r.complete && r.nodes < SEARCH_NODE_BUDGET / 4)).toBe(true);
  expect(rows.filter((r) => r.blanks === 1).every((r) => r.complete)).toBe(true);
});
