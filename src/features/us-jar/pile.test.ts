import { describe, expect, it } from 'vitest';
import { jarLabel, PILE_MAX, pileOf, slotAt } from './pile';
import { piece } from './testPiece';

describe('the pile', () => {
  it('fills from the bottom row up, inside the jar', () => {
    expect(PILE_MAX).toBe(32);
    const rows = Array.from({ length: PILE_MAX }, (_, i) => Math.round((204 - slotAt(i, 'x', 18).y + slotAt(0, 'x', 18).y - 204) / 21));
    expect(rows).toEqual([...Array(5).fill(0), ...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3), ...Array(5).fill(4), ...Array(4).fill(5)]);
    for (let i = 0; i < PILE_MAX; i++) {
      const s = slotAt(i, `piece-${i}`, 18);
      expect(Math.abs(s.x - 100)).toBeLessThanOrEqual(54);
      expect(s.y).toBeGreaterThanOrEqual(95);
      expect(s.y).toBeLessThanOrEqual(208);
      expect(Math.abs(s.rot)).toBeLessThanOrEqual(35);
    }
  });
  it('is the same for the same pieces in any order', () => {
    const some = [piece(), piece({ kind: 'stamp' }), piece()];
    expect(pileOf(some)).toEqual(pileOf([...some].reverse()));
    expect(pileOf(some).slots.map((s) => s.size)).toEqual([18, 10, 18]);
  });
  it('keeps the newest 32 and says it is brimming past that', () => {
    const many = Array.from({ length: 33 }, () => piece());
    expect(pileOf(many.slice(0, 32)).brimming).toBe(false);
    const full = pileOf(many);
    expect(full.brimming).toBe(true);
    expect(full.slots.map((s) => s.id)).toEqual(many.slice(1).map((t) => t.id));
  });
  it('is described without a number', () => {
    expect([jarLabel(0, false), jarLabel(3, false), jarLabel(40, true)]).toEqual(['The jar is empty', 'The jar has glass in it', 'The jar is brimming']);
  });
});
