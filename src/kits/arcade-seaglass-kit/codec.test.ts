import { describe, expect, it } from 'vitest';
import { botMove } from './bot';
import { deserializeState, serializeState, SgCodecError } from './codec';
import { SG_RULES_VERSION } from './constants';
import { packCells, unpackCells } from './deps';
import { applyMove, createState } from './engine';
import { freePlayLevel, generateLevel } from './levels/generate';
import { VOYAGE_LEVELS } from './levels/levels.generated';
import { sgRng } from './prng';
import { board, LONG } from './testkit';
import type { LevelDef, SgState } from './types';

function midGame(def: LevelDef, seed: number, n = 5): SgState {
  let state = createState(def, seed);
  const rng = sgRng(seed);
  for (let k = 0; k < n && state.status === 'playing'; k++) state = applyMove(state, botMove(state, rng, 0.7)).state;
  return state;
}
const reasonOf = (fn: () => unknown): string => {
  try { fn(); } catch (e) { if (e instanceof SgCodecError) return e.reason; throw e; }
  return 'no error';
};
const refOf = (packed: string): string => packed.split('.')[2];

describe('serializeState', () => {
  it('round-trips every bundled level mid-game by reference', LONG, () => {
    VOYAGE_LEVELS.forEach((def, i) => {
      for (const n of [0, 5, 99]) {
        const state = midGame(def, i, n);
        const packed = serializeState(state);
        expect(deserializeState(packed)).toEqual(state);
        expect(packed.length).toBeLessThan(200);
        expect(refOf(packed)).toBe(`v${i.toString(36)}`);
      }
    });
  });
  it('round-trips generated and free-play levels by reference', LONG, () => {
    for (let n = 0; n < 60; n++) {
      const gen = midGame(generateLevel(n * 3, n * 7919), n);
      expect(deserializeState(serializeState(gen))).toEqual(gen);
      expect(refOf(serializeState(gen))[0]).toBe('g');
      const free = midGame(freePlayLevel(n * 104729 * 40961, 15), n);
      expect(deserializeState(serializeState(free))).toEqual(free);
      expect(refOf(serializeState(free))[0]).toBe('f');
    }
  });
  it('inlines a level that differs from its reference, still under 1,000 characters', LONG, () => {
    for (let n = 0; n < 150; n++) {
      const def = generateLevel(n, n);
      const state = midGame({ ...def, moves: def.moves + 4 }, n);
      const packed = serializeState(state);
      expect(refOf(packed)[0]).toBe('x');
      expect(packed.length).toBeLessThan(1000);
      expect(packed).toMatch(/^[\x21-\x7e]+$/);
      expect(deserializeState(packed)).toEqual(state);
    }
  });
  it('plays on identically after a round trip', () => {
    const state = midGame(freePlayLevel(42, 15), 3);
    const move = botMove(state, sgRng(1), 1);
    expect(applyMove(deserializeState(serializeState(state)), move)).toEqual(applyMove(state, move));
  });
});

describe('deserializeState errors', () => {
  const good = serializeState(midGame(freePlayLevel(7, 15), 1));
  const patch = (at: number, value: string): string => good.split('.').map((p, i) => (i === at ? value : p)).join('.');
  it('names a rules version it does not speak', () => {
    expect(reasonOf(() => deserializeState(patch(1, (SG_RULES_VERSION + 1).toString(36))))).toBe('rules-version');
  });
  it.each(['', 'hello', 'sg1', 'sg2.1.x', `${'x'.repeat(50)}`])('calls %j a format error', (text) => {
    expect(reasonOf(() => deserializeState(text))).toBe('format');
  });
  it('checks each field', () => {
    expect(reasonOf(() => deserializeState(patch(3, 'AAAA')))).toBe('format');
    expect(reasonOf(() => deserializeState(patch(4, '-1')))).toBe('format');
    expect(reasonOf(() => deserializeState(patch(9, 'z')))).toBe('format');
    expect(reasonOf(() => deserializeState(patch(10, '1,2')))).toBe('format');
    expect(reasonOf(() => deserializeState(good.slice(0, 40)))).toBe('format');
  });
  it('refuses cells that no board of the level can hold', () => {
    const shaped = midGame(VOYAGE_LEVELS.find((l) => l.mask !== '')!, 3);
    const parts = serializeState(shaped).split('.');
    const bytes = unpackCells(parts[3], 8, 56);
    const hole = shaped.cells.findIndex((c) => c.hole);
    const piece = shaped.cells.findIndex((c) => c.tile && !c.sand);
    const withByte = (cell: number, value: number): string => {
      const changed = bytes.slice();
      changed[cell] = value;
      return parts.map((p, i) => (i === 3 ? packCells(changed, 8) : p)).join('.');
    };
    expect(deserializeState(withByte(piece, bytes[piece]))).toEqual(shaped);
    for (const [what, cell, value] of [
      ['an empty cell', piece, 0], ['an empty cell with sand', piece, 0x40], ['a hole the level does not have', piece, 0x20],
      ['glass in a hole', hole, 1], ['an empty hole', hole, 0], ['sand in a hole', hole, 0x60], ['a colour too many', piece, 6],
      ['a colourless piece of no kind', piece, 0x17], ['three layers of sand', piece, 0xc1],
    ] as const) expect(reasonOf(() => deserializeState(withByte(cell, value))), what).toBe('format');
  });
  it('refuses a countdown the current cannot have', () => {
    expect(reasonOf(() => deserializeState(patch(7, '9')))).toBe('format');
  });
  it('a drawn board with holes survives the trip', () => {
    const drawn = board({ '3,3': '#.', '3,4': '#.', '1,1': '2.', '5,5': 'M.', '2,6': 'ak' });
    expect(deserializeState(serializeState(drawn))).toEqual(drawn);
  });
  it('reports a level it cannot rebuild', () => {
    for (const ref of ['v99', 'q1', 'x', 'xAAAA', 'x!!', 'g1', 'f1-0', '']) {
      expect(reasonOf(() => deserializeState(patch(2, ref)))).toBe('level');
    }
  });
  it('uses a supplied level when it matches, and refuses another', () => {
    const def = freePlayLevel(7, 15);
    expect(deserializeState(good, def).level).toBe(def);
    expect(reasonOf(() => deserializeState(good, freePlayLevel(8, 15)))).toBe('level');
  });
});
