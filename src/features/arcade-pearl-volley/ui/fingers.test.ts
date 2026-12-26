import { describe, expect, it } from 'vitest';
import { Fingers } from './fingers';

describe('two thumbs on one phone', () => {
  it('move their own otter, even across the middle', () => {
    const f = new Fingers('two');
    f.down(1, 100, 500);
    f.down(2, 200, 100);
    f.move(1, 120);
    f.move(2, 190);
    expect(f.take()).toEqual([25, -12.5]);
    f.move(1, 140); // now far over the midline: still seat 0's thumb
    expect(f.take()).toEqual([25, 0]);
    expect(f.take()).toEqual([0, 0]);
  });
  it('count one thumb per seat, and hand over without a jump', () => {
    const f = new Fingers('two');
    f.down(1, 100, 500);
    f.down(3, 300, 550);
    f.move(3, 320);
    expect(f.take()).toEqual([0, 0]);
    f.up(1);
    expect(f.take()).toEqual([0, 0]);
    f.move(3, 328);
    expect(f.take()).toEqual([10, 0]);
    f.up(3);
    f.move(3, 10);
    expect(f.take()).toEqual([0, 0]);
  });
  it('give me the whole court when only one end is mine', () => {
    const f = new Fingers(1);
    f.down(1, 100, 500);
    f.move(1, 108);
    expect(f.take()).toEqual([0, 10]);
    f.clear();
    f.move(1, 200);
    expect(f.take()).toEqual([0, 0]);
  });
});
