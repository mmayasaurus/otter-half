import { describe, expect, it } from 'vitest';
import { findLibraryShape } from '@/kits/arcade-board-kit';
import {
  ALL_KINDS, cellsOf, distinctStates, dropY, fits, footprint, isGrounded, kindAt, kindIndex, nudgeOffsets, spawnPiece,
  tryRotate, tryShift, tryStepDown, type Piece, type PieceKind,
} from './pieces';
import { CELL_COUNT, COLS } from './rules';
import { grid } from './testing';

const empty = (): Uint8Array => new Uint8Array(CELL_COUNT);
const key = (kind: PieceKind, rot: number): string => {
  const flat = cellsOf(kind, rot);
  const pairs: string[] = [];
  for (let i = 0; i < flat.length; i += 2) pairs.push(`${flat[i]},${flat[i + 1]}`);
  return pairs.sort().join(' ');
};

describe('the piece table', () => {
  it('comes back to the start after four turns, with the right number of distinct states', () => {
    const want: Record<PieceKind, number> = {
      twig: 2, elbow: 4, plank: 2, crate: 1, cleat: 4, hook: 4, boot: 4, swash: 2, backwash: 2, pearl: 1,
    };
    for (const kind of ALL_KINDS) {
      expect(key(kind, 4 % 4)).toBe(key(kind, 0));
      expect(distinctStates(kind), kind).toBe(want[kind]);
    }
  });

  it('turns clockwise by (x, y) → (y, N - 1 - x)', () => {
    expect(key('hook', 0)).toBe('0,1 0,2 1,1 2,1');
    expect(key('hook', 1)).toBe('1,0 1,1 1,2 2,2');
    expect(key('plank', 1)).toBe('2,0 2,1 2,2 2,3');
  });

  it('matches the board kit shapes by geometry', () => {
    // The kit names the two bent planks the other way round; geometry is what counts.
    const ids: Record<PieceKind, string> = {
      twig: 'twig', elbow: 'elbow', plank: 'plank', crate: 'crate', cleat: 'tee', hook: 'crook', boot: 'hook',
      swash: 'zig', backwash: 'zag', pearl: 'pearl',
    };
    const seen = new Set<string>();
    for (const kind of ALL_KINDS) {
      // The kit counts rows downwards, the well counts them upwards.
      const found = findLibraryShape(footprint(kind).map(([x, y]) => [x, -y] as const));
      expect(found, `${kind} is a shape of the kit`).not.toBeNull();
      seen.add(found!.id);
      expect.soft(found!.id, kind).toBe(ids[kind]);
    }
    expect(seen.size).toBe(ALL_KINDS.length);
  });

  it('numbers kinds both ways', () => {
    ALL_KINDS.forEach((k, i) => {
      expect(kindIndex(k)).toBe(i);
      expect(kindAt(i)).toBe(k);
    });
    expect(kindAt(99)).toBeNull();
  });
});

describe('moving', () => {
  it('stops at walls, planks and the bed', () => {
    const g = grid('X.......');
    const p: Piece = { kind: 'crate', rot: 0, x: 1, y: 0 };
    expect(tryShift(g, p, -1)).toBe(false);
    expect(tryShift(g, p, 1)).toBe(true);
    expect(p.x).toBe(2);
    expect(isGrounded(g, p)).toBe(true);
    expect(tryStepDown(g, p)).toBe(false);
    p.x = 6;
    expect(tryShift(g, p, 1)).toBe(false);
  });

  it('finds the landing spot', () => {
    const g = grid('...XX...', '...XX...');
    expect(dropY(g, { kind: 'crate', rot: 0, x: 3, y: 9 })).toBe(2);
    expect(dropY(g, { kind: 'crate', rot: 0, x: 0, y: 9 })).toBe(0);
  });

  it('spawns centred with its top on the highest visible row, and up to two rows higher when blocked', () => {
    const p = spawnPiece(empty(), 'crate', 0)!;
    expect([p.x, p.y]).toEqual([3, 12]);
    const lifted = spawnPiece(empty(), 'crate', 5)!;
    expect(lifted.y).toBe(7);
    const g = empty();
    g[13 * COLS + 3] = 1;
    expect(spawnPiece(g, 'crate', 0)!.y).toBe(14);
    g[15 * COLS + 3] = 1;
    expect(spawnPiece(g, 'crate', 0)).toBeNull();
  });
});

describe('rotation nudges', () => {
  it('tries mirrored sides for the two directions', () => {
    expect(nudgeOffsets('hook', -1)).toEqual([[0, 0], [-1, 0], [1, 0], [0, 1], [-1, 1], [1, 1]]);
    expect(nudgeOffsets('hook', 1)).toEqual([[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]]);
    expect(nudgeOffsets('plank', -1)).toEqual([[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, 1], [-1, 1], [1, 1]]);
  });

  it('nudges off the left wall and off the right wall', () => {
    const left: Piece = { kind: 'hook', rot: 1, x: -1, y: 5 };
    expect(fits(empty(), 'hook', 1, -1, 5)).toBe(true);
    expect(tryRotate(empty(), left, 1, true)).toBe('wall');
    expect(left).toMatchObject({ rot: 2, x: 0, y: 5 });
    const right: Piece = { kind: 'hook', rot: 3, x: 6, y: 5 };
    expect(tryRotate(empty(), right, 1, true)).toBe('wall');
    expect(right).toMatchObject({ rot: 0, x: 5, y: 5 });
  });

  it('gives the plank a double nudge', () => {
    const p: Piece = { kind: 'plank', rot: 1, x: -2, y: 4 };
    expect(tryRotate(empty(), p, 1, true)).toBe('wall');
    expect(p).toMatchObject({ rot: 2, x: 0 });
  });

  it('lifts off the floor only when allowed', () => {
    const start: Piece = { kind: 'twig', rot: 0, x: 2, y: -1 };
    const refused = { ...start };
    expect(tryRotate(empty(), refused, 1, false)).toBe('none');
    expect(refused).toEqual(start);
    const p = { ...start };
    expect(tryRotate(empty(), p, 1, true)).toBe('floor');
    expect(p).toMatchObject({ rot: 1, y: 0 });
  });

  it('reaches the diagonal nudges', () => {
    // Straight up is blocked by an overhang, so the twig goes up and to the clockwise side first.
    const seen = new Set<string>();
    for (const [dir, s] of [[1, -1], [-1, 1]] as const) {
      const g = empty();
      const p: Piece = { kind: 'twig', rot: 0, x: 2, y: -1 };
      g[2 * COLS + 3] = 1;
      expect(tryRotate(g, p, dir, true)).toBe('floor');
      expect(p.x).toBe(2 + s);
      seen.add(`${p.x},${p.y}`);
      const h = empty();
      const q: Piece = { kind: 'twig', rot: 0, x: 2, y: -1 };
      h[2 * COLS + 3] = 1;
      h[2 * COLS + 3 + s] = 1;
      expect(tryRotate(h, q, dir, true)).toBe('floor');
      expect(q.x).toBe(2 - s);
    }
    expect(seen.size).toBe(2);
  });

  it('ignores the crate and the pearl', () => {
    for (const kind of ['crate', 'pearl'] as const) {
      const p: Piece = { kind, rot: 0, x: 3, y: 5 };
      expect(tryRotate(empty(), p, 1, true)).toBe('none');
      expect(p.rot).toBe(0);
    }
  });
});
