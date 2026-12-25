import { describe, expect, it } from 'vitest';
import type { Spot, Zone } from '../types';
import { checkSpot, firstFit, fittingSpots, nearestFit, snap, stepSpot, type Placed } from './fit';
import { ROOMS, hasZone, nooksOf } from './rooms';

const { west, east, commons } = ROOMS;
const shape = (zone: Zone, w = 1, h = 1) => ({ def: { zone, w, h } });
const placed = (id: string, zone: Zone, spot: Partial<Spot>, w = 1, h = 1): Placed => ({ id, def: { zone, w, h }, spot: { zone, ...spot } });
const why = (r: ReturnType<typeof checkSpot>) => (r.ok ? 'ok' : r.reason);

describe('rooms', () => {
  it('seats the first member to join in the west nook, whoever is asking', () => {
    expect(nooksOf([{ id: 'b', joinedAt: 2 }, { id: 'a', joinedAt: 5 }])).toEqual(['b', 'a']);
    expect(nooksOf([{ id: 'b', joinedAt: 2 }, { id: 'a', joinedAt: 2 }])).toEqual(['a', 'b']);
    expect(nooksOf([{ id: 'b', joinedAt: 2 }])).toEqual(['b', null]);
  });
  it('has the free wall cells the design counts on', () => {
    const free = (r: typeof west) => r.cols * r.rows - r.fixtures.reduce((n, f) => n + f.w * f.h, 0);
    expect(free(west)).toBe(29);
    expect(free(east)).toBe(29);
    expect((commons.lane[1] - commons.lane[0] + 1) * 6 - 4 - 4 - 6).toBe(40);
  });
  it('knows which rooms can take a zone at all', () => {
    expect(hasZone(west, 'water')).toBe(false);
    expect(hasZone(west, 'rack')).toBe(false);
    expect(hasZone(west, 'shelf')).toBe(true);
    expect((['floor', 'rug', 'wall', 'hang', 'water', 'shelf', 'rack'] as Zone[]).every((z) => hasZone(commons, z))).toBe(true);
  });
});

describe('checkSpot', () => {
  it.each([
    ['floor', { x: 4, depth: 0 }, 'ok'], ['floor', { x: 5, depth: 0 }, 'out-of-bounds'], ['floor', { x: -1, depth: 0 }, 'out-of-bounds'],
    ['rug', { x: 4 }, 'ok'], ['rug', { x: 5 }, 'out-of-bounds'],
    ['hang', { x: 0, depth: 1 }, 'ok'], ['hang', { x: 5, depth: 0 }, 'out-of-bounds'],
    ['wall', { x: 4, y: 0 }, 'ok'], ['wall', { x: 4, y: 6 }, 'out-of-bounds'], ['wall', { x: 5, y: 0 }, 'out-of-bounds'],
    ['water', { x: 0 }, 'zone-not-here'], ['rack', { slot: 'rack:0' }, 'zone-not-here'],
  ] as [Zone, Partial<Spot>, string][])('judges a two-wide %s at %o in a nook', (zone, spot, expected) => {
    expect(why(checkSpot(west, shape(zone, 2), { zone, ...spot }, []))).toBe(expected);
  });
  it('blocks fixtures, mirrored between the nooks', () => {
    const at = (room: typeof west, x: number, y: number) => why(checkSpot(room, shape('wall'), { zone: 'wall', x, y }, []));
    expect([at(west, 0, 1), at(west, 1, 2), at(west, 2, 1), at(west, 3, 2), at(west, 5, 2)]).toEqual(['fixture', 'fixture', 'ok', 'fixture', 'fixture']);
    expect([at(east, 4, 1), at(east, 5, 2), at(east, 3, 1), at(east, 0, 2), at(east, 2, 2)]).toEqual(['fixture', 'fixture', 'ok', 'fixture', 'fixture']);
  });
  it('keeps the chalk shelf’s cells free of pictures', () => {
    expect(why(checkSpot(commons, shape('wall'), { zone: 'wall', x: 5, y: 3 }, []))).toBe('fixture');
    expect(why(checkSpot(commons, shape('shelf'), { zone: 'shelf', slot: 'shelf-b:0' }, []))).toBe('zone-not-here');
  });
  it('leaves the Mouth to the water', () => {
    for (const zone of ['floor', 'rug', 'hang', 'wall'] as Zone[]) {
      expect(why(checkSpot(commons, shape(zone), { zone, x: 2, y: 0 }, []))).toBe('out-of-bounds');
    }
    expect(why(checkSpot(commons, shape('water', 3), { zone: 'water', x: 0 }, []))).toBe('ok');
    expect(why(checkSpot(commons, shape('water', 2), { zone: 'water', x: 2 }, []))).toBe('out-of-bounds');
  });
  it('compares floor pieces only at the same depth', () => {
    const chair = placed('chair', 'floor', { x: 1, depth: 0 }, 2, 2);
    expect(why(checkSpot(west, shape('floor', 2), { zone: 'floor', x: 2, depth: 0 }, [chair]))).toBe('occupied');
    expect(why(checkSpot(west, shape('floor', 2), { zone: 'floor', x: 2, depth: 1 }, [chair]))).toBe('ok');
    expect(why(checkSpot(west, shape('floor', 2), { zone: 'floor', x: 3, depth: 0 }, [chair]))).toBe('ok');
  });
  it('lets a rug lie under a chair and a chair stand before a picture', () => {
    const chair = placed('chair', 'floor', { x: 1, depth: 0 }, 2, 4);
    expect(why(checkSpot(west, shape('rug', 3), { zone: 'rug', x: 0 }, [chair]))).toBe('ok');
    expect(why(checkSpot(west, shape('wall'), { zone: 'wall', x: 2, y: 4 }, [chair]))).toBe('ok');
  });
  it('never collides a piece with itself', () => {
    const me = placed('me', 'rug', { x: 0 }, 3);
    expect(why(checkSpot(west, { id: 'me', def: me.def }, { zone: 'rug', x: 1 }, [me]))).toBe('ok');
  });
  it('gives a wide keepsake two neighbouring slots of one shelf', () => {
    const at = (slot: string, others: Placed[] = []) => why(checkSpot(commons, shape('shelf', 2), { zone: 'shelf', slot }, others));
    expect(at('shelf-a:2')).toBe('ok');
    expect(at('shelf-a:3')).toBe('out-of-bounds');
    expect(at('shelf-a:0', [placed('s', 'shelf', { slot: 'shelf-a:1' })])).toBe('slot-taken');
    expect(at('shelf-a:1', [placed('s', 'shelf', { slot: 'shelf-a:3' })])).toBe('ok');
  });
  it('keeps blankets on the rail and keepsakes off it', () => {
    expect(why(checkSpot(commons, shape('rack', 1, 2), { zone: 'rack', slot: 'shelf-a:0' }, []))).toBe('slot-kind');
    expect(why(checkSpot(commons, shape('shelf'), { zone: 'shelf', slot: 'rack:0' }, []))).toBe('slot-kind');
    expect(why(checkSpot(commons, shape('rack', 1, 2), { zone: 'rack', slot: 'rack:2' }, []))).toBe('ok');
  });
});

describe('firstFit and nearestFit', () => {
  it('starts at the centre of the first wall row under the ceiling', () => {
    // row 1 of the west nook: window on 0..1, so the most central free column is 2
    expect(firstFit(west, shape('wall'), [])).toEqual({ zone: 'wall', x: 2, y: 1 });
    expect(firstFit(west, shape('wall'), [placed('p', 'wall', { x: 2, y: 1 })])).toEqual({ zone: 'wall', x: 3, y: 1 });
  });
  it('fills a lane from the centre out, back before front', () => {
    const others: Placed[] = [];
    const order: string[] = [];
    for (let i = 0; i < 12; i++) {
      const spot = firstFit(west, shape('floor'), others)!;
      order.push(`${spot.x}/${spot.depth}`);
      others.push({ id: `p${i}`, def: { zone: 'floor', w: 1, h: 1 }, spot });
    }
    expect(order).toEqual(['2/0', '3/0', '1/0', '4/0', '0/0', '5/0', '2/1', '3/1', '1/1', '4/1', '0/1', '5/1']);
    expect(firstFit(west, shape('floor'), others)).toBeNull();
    expect(nearestFit(west, shape('floor'), { zone: 'floor', x: 0, depth: 0 }, others)).toBeNull();
  });
  it('takes the lowest free slot', () => {
    expect(firstFit(commons, shape('shelf'), [placed('s', 'shelf', { slot: 'shelf-a:0' })])).toEqual({ zone: 'shelf', slot: 'shelf-a:1' });
  });
  it('prefers the same depth at equal distance, then left', () => {
    const others = [placed('a', 'floor', { x: 2, depth: 0 }), placed('b', 'floor', { x: 2, depth: 1 })];
    expect(nearestFit(west, shape('floor'), { zone: 'floor', x: 2, depth: 1 }, others)).toEqual({ zone: 'floor', x: 1, depth: 1 });
  });
  it('breaks wall ties to the left, then up, and keeps the flip', () => {
    const others = [placed('a', 'wall', { x: 3, y: 4 })];
    expect(nearestFit(west, shape('wall'), { zone: 'wall', x: 3, y: 4, flip: true }, others)).toEqual({ zone: 'wall', x: 2, y: 4, flip: true });
    expect(nearestFit(west, shape('wall'), { zone: 'wall', x: 3, y: 4 }, [...others, placed('b', 'wall', { x: 2, y: 4 }), placed('c', 'wall', { x: 4, y: 4 })]))
      .toEqual({ zone: 'wall', x: 3, y: 3 });
  });
  it('lists every spot that fits, once', () => {
    expect(fittingSpots(west, shape('rug', 5), [])).toHaveLength(2);
    expect(fittingSpots(west, shape('wall'), [])).toHaveLength(29);
  });
});

describe('snap', () => {
  it('rounds at cell edges and clamps at both walls', () => {
    const x = (ref: number) => snap(west, shape('floor', 2, 2), { x: ref, y: 3 }, []).spot?.x;
    expect([x(2.4), x(2.5), x(3.49), x(-3), x(40)]).toEqual([1, 2, 2, 0, 4]);
  });
  it('ignores the finger’s height on a lane and follows it on the wall', () => {
    expect(snap(west, shape('rug', 2), { x: 3, y: -9 }, []).spot).toEqual({ zone: 'rug', x: 2 });
    expect(snap(west, shape('wall', 1, 1), { x: 2.5, y: 4.5 }, []).spot).toEqual({ zone: 'wall', x: 2, y: 4 });
    expect(snap(west, shape('wall', 1, 1), { x: 2.5, y: 44 }, []).spot).toEqual({ zone: 'wall', x: 2, y: 5 });
  });
  it('slips in front when the back is taken, and says so when both are', () => {
    const back = placed('a', 'floor', { x: 2, depth: 0 });
    const front = placed('b', 'floor', { x: 2, depth: 1 });
    expect(snap(west, shape('floor'), { x: 2.5, y: 6 }, [back])).toEqual({ spot: { zone: 'floor', x: 2, depth: 1 }, ok: true });
    expect(snap(west, shape('floor'), { x: 2.5, y: 6 }, [back, front])).toEqual({ spot: { zone: 'floor', x: 2, depth: 0 }, ok: false, reason: 'occupied' });
  });
  it('reaches for the nearest free slot within a cell and a half', () => {
    const taken = [placed('s', 'shelf', { slot: 'shelf-a:0' })];
    expect(snap(commons, shape('shelf'), { x: 4.5, y: 1.5 }, taken)).toEqual({ spot: { zone: 'shelf', slot: 'shelf-a:1' }, ok: true });
    expect(snap(commons, shape('shelf'), { x: 6, y: 5 }, taken)).toEqual({ spot: null, ok: false });
    expect(snap(commons, shape('shelf'), { x: 10.5, y: 2 }, taken)).toEqual({ spot: null, ok: false, reason: 'slot-kind' });
  });
  it('explains a zone the room does not have', () => {
    expect(snap(west, shape('water', 2), { x: 2, y: 5 }, [])).toEqual({ spot: null, ok: false, reason: 'zone-not-here' });
  });
});

describe('stepSpot', () => {
  it('hops over what is in the way and stops at the edge', () => {
    const chair = { id: 'c', ...shape('floor'), spot: { zone: 'floor', x: 1, depth: 0, flip: true } as Spot };
    const others = [placed('x', 'floor', { x: 2, depth: 0 })];
    expect(stepSpot(west, chair, 'right', others)).toEqual({ zone: 'floor', x: 3, depth: 0, flip: true });
    expect(stepSpot(west, chair, 'left', [...others, placed('y', 'floor', { x: 0, depth: 0 })])).toBeNull();
  });
  it('moves pictures up and down, and keepsakes along the shelf', () => {
    const picture = { id: 'p', ...shape('wall'), spot: { zone: 'wall', x: 3, y: 3 } as Spot };
    expect(stepSpot(west, picture, 'up', [])).toEqual({ zone: 'wall', x: 3, y: 1 });
    expect(stepSpot(west, picture, 'down', [])).toEqual({ zone: 'wall', x: 3, y: 4 });
    const shell = { id: 's', ...shape('shelf'), spot: { zone: 'shelf', slot: 'nook-shelf:0' } as Spot };
    expect(stepSpot(west, shell, 'right', [])).toEqual({ zone: 'shelf', slot: 'nook-shelf:1' });
  });
});
