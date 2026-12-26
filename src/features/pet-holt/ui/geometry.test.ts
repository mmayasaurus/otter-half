import { nudgeInto } from './useOnScreen';
import { describe, expect, it } from 'vitest';
import { snap } from '../logic/fit';
import { describeRoom, placeOf } from '../logic/describe';
import { piecesIn } from '../logic/pieces';
import { ROOMS } from '../logic/rooms';
import { den } from '../logic/testkit';
import { boxOf, heldBox, nearestBox, refPoint } from './geometry';

describe('geometry', () => {
  it('stands floor pieces on their line, front lower than back', () => {
    const chair = { zone: 'floor', w: 2, h: 3 } as const;
    expect(boxOf('west', chair, { zone: 'floor', x: 1, depth: 0 })).toEqual({ x: 1, y: 6.15 - 3, w: 2, h: 3 });
    expect(boxOf('west', chair, { zone: 'floor', x: 1, depth: 1 }).y).toBeCloseTo(3.6);
  });
  it('puts slot pieces in their slot', () => {
    expect(boxOf('commons', { zone: 'rack', w: 1, h: 2 }, { zone: 'rack', slot: 'rack:2' })).toEqual({ x: 11, y: 1, w: 1, h: 2 });
    expect(boxOf('commons', { zone: 'shelf', w: 2, h: 1 }, { zone: 'shelf', slot: 'shelf-a:1' })).toEqual({ x: 5, y: 1, w: 2, h: 1 });
  });
  it('snaps a held picture to the cell it is hovering over', () => {
    const def = { zone: 'wall', w: 1, h: 2 } as const;
    const held = heldBox(def, { x: 2.5, y: 5.6 });
    expect(held).toEqual({ x: 2, y: 3, w: 1, h: 2 });
    expect(snap(ROOMS.west, { def }, refPoint(def, held), []).spot).toEqual({ zone: 'wall', x: 2, y: 3 });
  });
  it('finds the nearest piece within reach', () => {
    const items = [{ id: 'a', box: { x: 0, y: 0, w: 1, h: 1 } }, { id: 'b', box: { x: 3, y: 0, w: 1, h: 1 } }];
    expect(nearestBox(items, { x: 1.3, y: 0.5 }, 0.5)?.id).toBe('a');
    expect(nearestBox(items, { x: 2, y: 0.5 }, 0.5)).toBeNull();
    expect(nearestBox(items, { x: 3.5, y: 0.5 }, 0.5)?.id).toBe('b');
  });
});

describe('the den in words', () => {
  const state = den([
    { id: 'Stool', at: 'west', spot: { x: 2, depth: 1 } }, { id: 'Charm', zone: 'wall', at: 'west', spot: { x: 3, y: 0 } },
    { id: 'Kelp', zone: 'wall', at: 'west', spot: { x: 4, y: 0 } }, { id: 'Shell', zone: 'shelf', at: 'west', spot: { slot: 'nook-shelf:1' } },
  ]);
  it('describes a room by zone', () => {
    expect(describeRoom(state, 'west', 'Your nook', ['Pebble is sitting comfortably.']))
      .toBe('Your nook. 4 pieces: on the wall, Charm and Kelp; on the floor, Stool; on the shelf, Shell. Pebble is sitting comfortably.');
    expect(describeRoom(state, 'commons', 'The commons')).toBe('The commons. Nothing on show yet.');
  });
  it('says where a piece is', () => {
    expect(piecesIn(state, 'west').map((p) => `${p.id}: ${placeOf(p)}`).sort()).toEqual([
      'Charm: on the wall, column 4 of 6, row 1', 'Kelp: on the wall, column 5 of 6, row 1',
      'Shell: on the shelf, spot 2 of 3', 'Stool: on the floor, column 3 of 6, in front',
    ]);
  });
});

describe('bubbles near the edge', () => {
  it('stay on the phone, and keep their start when they are too wide for it', () => {
    expect(nudgeInto(40, 200, 360)).toBe(0);
    expect(nudgeInto(-14, 180, 360)).toBe(22);
    expect(nudgeInto(200, 380, 360)).toBe(-28);
    expect(nudgeInto(20, 420, 360)).toBe(-12);
  });
});
