import { describe, expect, it } from 'vitest';
import {
  CLEARANCE, MAX_HEIGHT, MIN_HEIGHT, boardHeight, clampPos, clampWidth, cleanCaption, cleanNote, findSpot, giftTarget, itemHeight,
  nextTilt, noteFontSize, photoAspect, pinRefusal, tiltFor,
} from './layout';
import { doodle, note, photo } from './testkit';

describe('sizes', () => {
  it('clamps the width of every kind', () => {
    expect([clampWidth('note', 10), clampWidth('note', 9999)]).toEqual([220, 640]);
    expect([clampWidth('doodle', 10), clampWidth('doodle', 9999)]).toEqual([240, 800]);
    expect([clampWidth('photo', 10), clampWidth('photo', 9999)]).toEqual([240, 800]);
    expect([clampWidth('sticker', 10), clampWidth('sticker', 9999)]).toEqual([110, 420]);
  });
  it('derives the height from the kind', () => {
    expect(itemHeight({ kind: 'note', w: 340 })).toBe(340);
    expect(itemHeight({ kind: 'doodle', w: 400 })).toBe(500);
    expect(itemHeight({ kind: 'doodle', w: 400, caption: 'Boat' })).toBeCloseTo(556);
    expect(itemHeight({ kind: 'photo', w: 400, pw: 1000, ph: 1000 })).toBeCloseTo(20 + 360 + 80);
  });
  it('keeps photos between 4:5 and 5:4', () => {
    expect(photoAspect(4000, 1000)).toBe(1.25);
    expect(photoAspect(1000, 4000)).toBe(0.8);
    expect(photoAspect(1100, 1000)).toBeCloseTo(1.1);
    expect(photoAspect(0, 0)).toBe(1);
  });
  it('never lets a centre off the board', () => {
    expect(clampPos({ x: -500, y: -500 }, 2400)).toEqual({ x: 80, y: 80 });
    expect(clampPos({ x: 5000, y: 5000 }, 2400)).toEqual({ x: 920, y: 2320 });
  });
});

describe('boardHeight', () => {
  it('has a floor, grows with the lowest pin, and a ceiling', () => {
    expect(boardHeight([])).toBe(MIN_HEIGHT);
    expect(boardHeight([note('a', 'ari', 1, { y: 3000 })])).toBe(3000 + 170 + 600);
    expect(boardHeight([doodle('a', 'ari', 1, { y: 8900 })])).toBe(MAX_HEIGHT);
  });
});

describe('findSpot', () => {
  const target = { x: 500, y: 700 };
  it('is the same place for the same id', () => {
    expect(findSpot('abc', target, [], 2400)).toEqual(findSpot('abc', target, [], 2400));
    expect(findSpot('abc', target, [], 2400)).not.toEqual(findSpot('abd', target, [], 2400));
  });
  it('stays inside the clamps, wherever it aims', () => {
    for (let i = 0; i < 60; i++) {
      const p = findSpot(`id${i}`, { x: 500, y: i % 2 ? 0 : 9000 }, [], 2400);
      expect(p.x).toBeGreaterThanOrEqual(80);
      expect(p.x).toBeLessThanOrEqual(920);
      expect(p.y).toBeGreaterThanOrEqual(80);
      expect(p.y).toBeLessThanOrEqual(2320);
    }
  });
  it('keeps its distance while there is room', () => {
    const placed: { x: number; y: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const p = findSpot(`pin${i}`, target, placed, 2400);
      for (const o of placed) expect(Math.hypot(o.x - p.x, o.y - p.y)).toBeGreaterThanOrEqual(CLEARANCE);
      placed.push(p);
    }
  });
  it('prefers a place that hides nothing of what hangs there', () => {
    const there = note('n', 'a', 1, { x: 500, y: 700 });
    for (let i = 0; i < 40; i++) {
      const p = findSpot(`photo${i}`, target, [there], 2400, { w: 400, h: 400 });
      const x = Math.max(0, 370 - Math.abs(p.x - 500));
      const y = Math.max(0, 370 - Math.abs(p.y - 700));
      expect((x * y) / (340 * 340)).toBeLessThan(0.2);
      expect(Math.hypot(p.x - 500, p.y - 700)).toBeGreaterThanOrEqual(CLEARANCE);
    }
  });
  it('hangs the whole pin on the board', () => {
    for (let i = 0; i < 60; i++) {
      const h = 575;
      const others = [doodle('d', 'a', 1, { x: 500, y: 350 })];
      const p = findSpot(`gift${i}`, giftTarget(h), others, 2400, { w: 460, h });
      expect(p.x - 230).toBeGreaterThanOrEqual(0);
      expect(p.x + 230).toBeLessThanOrEqual(1000);
      expect(p.y - h / 2).toBeGreaterThanOrEqual(0);
    }
  });
  it('still answers when the area is packed', () => {
    const packed = Array.from({ length: 400 }, (_, i) => ({ x: 80 + (i % 20) * 44, y: 80 + Math.floor(i / 20) * 60 }));
    const p = findSpot('tight', target, packed, 2400);
    expect(p.y).toBeGreaterThan(80);
  });
  it('puts a doodle note in the top band', () => {
    const p = findSpot('gift', giftTarget(575), [], 6000);
    expect(p.y).toBeLessThanOrEqual(60 + 575 / 2 + 60);
  });
});

it('tilts by kind, whole degrees, the same on both phones', () => {
  for (let i = 0; i < 40; i++) {
    expect(Math.abs(tiltFor('note', `n${i}`))).toBeLessThanOrEqual(4);
    expect(Math.abs(tiltFor('sticker', `n${i}`))).toBeLessThanOrEqual(10);
    expect(Number.isInteger(tiltFor('photo', `n${i}`))).toBe(true);
  }
  expect(tiltFor('note', 'x')).toBe(tiltFor('note', 'x'));
  expect([0, 3, 6, -6, -3, 2].map(nextTilt)).toEqual([3, 6, -6, -3, 0, 0]);
});

describe('note text', () => {
  it('fits by length', () => {
    expect([0, 20, 21, 50, 51, 90, 91, 140].map(noteFontSize)).toEqual([0.17, 0.17, 0.12, 0.12, 0.095, 0.095, 0.078, 0.078]);
  });
  it('trims, keeps six line breaks and 140 characters', () => {
    expect(cleanNote('  hi \r\n there ')).toBe('hi\nthere');
    expect(cleanNote('a\nb\nc\nd\ne\nf\ng\nh\ni')).toBe('a\nb\nc\nd\ne\nf\ng h i');
    expect(cleanNote('x'.repeat(200))).toHaveLength(140);
    expect(cleanNote(' \n ')).toBe('');
  });
  it('keeps a caption on one line of 60', () => {
    expect(cleanCaption('  the \n pier ')).toBe('the pier');
    expect(cleanCaption('y'.repeat(99))).toHaveLength(60);
  });
});

it('refuses the 61st pin and the 21st photo, but not a doodle note', () => {
  const notes = Array.from({ length: 60 }, (_, i) => note(`n${i}`, 'ari', i));
  expect(pinRefusal(notes.slice(1), 'note')).toBeNull();
  expect(pinRefusal(notes, 'note')).toBe('full');
  expect(pinRefusal(notes, 'doodle', true)).toBeNull();
  expect(pinRefusal([...notes, ...notes.slice(0, 5)], 'doodle', true)).toBe('full');
  const photos = Array.from({ length: 20 }, (_, i) => photo(`p${i}`, 'ari', i));
  expect(pinRefusal(photos, 'photo')).toBe('photos');
  expect(pinRefusal(photos, 'note')).toBeNull();
});
