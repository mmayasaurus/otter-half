import { describe, expect, it } from 'vitest';
import {
  BAIL_LINES, COPY, DUEL_LINES, HOW_TO, PIECE_NAMES, SAY, SPRINT_LINES, STAGES, WAITING_LINES, WASHED_LINES, chainCallout,
  clearCallouts, pick, stageName,
} from './content';
import { ALL_KINDS } from './pieces';

describe('content', () => {
  it('has the promised amounts, with no repeats', () => {
    expect(Object.keys(PIECE_NAMES).sort()).toEqual([...ALL_KINDS].sort());
    for (const [pool, n] of [[HOW_TO.map((h) => h.title), 5], [WASHED_LINES, 12], [SPRINT_LINES, 8], [BAIL_LINES, 6], [STAGES.map((s) => s.arrival), 10]] as const) {
      expect(pool).toHaveLength(n);
      expect(new Set(pool).size).toBe(n);
    }
    expect(WAITING_LINES).toHaveLength(6);
    for (const pool of Object.values(DUEL_LINES)) expect(pool).toHaveLength(6);
  });

  it('stays kind', () => {
    const everything = [
      ...WASHED_LINES, ...SPRINT_LINES, ...BAIL_LINES, ...STAGES.map((s) => s.arrival), ...WAITING_LINES.map((f) => f('Jo')),
      ...Object.values(DUEL_LINES).flat().map((f) => f('Jo', 'Mo')), JSON.stringify(COPY),
    ].join(' ');
    expect(everything).not.toMatch(/game over|\blos(e|er|t)\b|\bfail|streak|easy mode/i);
  });

  it('calls out a clear, biggest news first and never more than three lines', () => {
    expect(clearCallouts({ rows: 1, chain: 1, pearlRows: 0, lowTide: 0, cleanRaft: false })).toEqual([]);
    expect(clearCallouts({ rows: 4, chain: 6, pearlRows: 1, lowTide: 300, cleanRaft: true })).toEqual(['Clean raft!', 'Deck clear!', 'Pearl row']);
    expect([2, 3, 4, 5, 9].map(chainCallout)).toEqual(['Rolling', 'On a swell', 'Tide turner', 'Unsinkable ×5', 'Unsinkable ×9']);
    expect(SAY.clear(2, 3)).toBe('Two rows cleared. Tide 3.');
    expect(SAY.clear(1, 0)).toBe('One row cleared. Tide 0.');
  });

  it('picks the same line for the same seed and names stages from one', () => {
    expect(pick(WASHED_LINES, 5, 'over')).toBe(pick(WASHED_LINES, 5, 'over'));
    expect(stageName(1)).toBe('Harbour Mouth');
    expect(stageName(10)).toBe('Home Cove');
  });
});
