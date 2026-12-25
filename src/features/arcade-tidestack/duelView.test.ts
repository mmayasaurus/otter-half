import { describe, expect, it } from 'vitest';
import { decidedBy, pictureOf, viewOf, type DuelView } from './duelView';
import { createSim, receiveSwell, stepSim } from './sim';
import { IN } from './rules';

describe('duel messages', () => {
  it('carries a well across and back', () => {
    const s = createSim({ mode: 'duel', seed: 4, comfort: 'rolling' });
    for (let i = 0; i < 90; i++) stepSim(s, i % 20 === 10 ? [IN.DROP] : []);
    receiveSwell(s, 3);
    const view = JSON.parse(JSON.stringify(viewOf(s))) as DuelView;
    const pic = pictureOf(view);
    expect([...pic.cells]).toEqual([...s.cells]);
    expect(pic).toMatchObject({ tide: s.tide, score: s.score, queued: 3 });
    expect(pic.piece).toEqual(s.piece ? { kind: s.piece.kind, rot: s.piece.rot, x: s.piece.x, y: s.piece.y } : null);
    expect(JSON.stringify(view).length).toBeLessThan(200);
  });

  it('draws an empty well for anything unreadable', () => {
    for (const bad of [undefined, { c: 'nonsense', t: 1, s: 1, q: 0, p: null }, { c: 5 }]) {
      expect(pictureOf(bad as unknown as DuelView).cells.every((c) => c === 0)).toBe(true);
    }
    const s = createSim({ mode: 'duel', seed: 4, comfort: 'calm' });
    expect(pictureOf({ ...viewOf(s), t: 99, p: [77, 0, 0, 0] })).toMatchObject({ tide: 13, piece: null });
  });

  it('knows how a round was decided', () => {
    expect(decidedBy('a', false)).toBe('survived');
    expect(decidedBy('a', true)).toBe('points');
    expect(decidedBy('tie', true)).toBe('tie');
  });
});
