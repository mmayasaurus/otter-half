import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import type { Seat } from '../types';
import {
  anchorId, borderPlaced, edgeId, hiddenByEdges, homeId, joinsSince, planFinish, readBoardDocs, resolveBoard,
} from './board';
import type { Anchor, Board, Link } from './board';
import { makeCut } from './cut';
import { makeTable, scatterOffsets } from './table';

const cut = makeCut({ cols: 3, rows: 4, ch: 100, seed: 1 });
const scatter = scatterOffsets(cut, makeTable(cut), 1);
const edge = (e: number, t: number, by: Seat = 0): Link => ({ id: edgeId(e), e, t, by });
const home = (h: number, t: number, by: Seat = 0): Link => ({ id: homeId(h), h, t, by });
const anchor = (p: number, ox: number, oy: number, n: number, t: number, by: Seat = 0): Anchor => ({ id: anchorId(p, by), p, ox, oy, n, t, by });
const board = (links: Link[], anchors: Anchor[] = []): Board => resolveBoard(cut, scatter, links, anchors);
// 3x4: horizontal edges 0..8 join p and p+3; vertical edges 9..16 join 0-1, 1-2, 3-4, 4-5, 6-7, 7-8, 9-10, 10-11.

describe('resolveBoard', () => {
  it('starts as twelve singles at the scatter', () => {
    const b = board([]);
    expect(b.groups).toHaveLength(12);
    expect(b.joined).toBe(0);
    expect(b.of[7]).toMatchObject({ id: 7, ox: scatter[14], oy: scatter[15], placed: false, t: 0 });
  });

  it('joins groups and sends the frame\'s set home', () => {
    const b = board([edge(9, 1), edge(0, 2, 1), home(3, 3)]);
    expect(b.of[0].pieces).toEqual([0, 1, 3]);
    expect(b.of[0]).toMatchObject({ placed: true, ox: 0, oy: 0 });
    expect(b.groups[0]).toBe(b.of[0]);
    expect(b.tally).toEqual([2, 1]);
  });

  it('gives a loose group without an anchor the scatter of its lowest piece', () => {
    expect(board([edge(12, 1)]).of[5]).toMatchObject({ id: 4, ox: scatter[8], oy: scatter[9] });
  });

  it('trusts the largest assembly first, then the latest word, then the lower piece and seat', () => {
    const links = [edge(9, 1), edge(10, 2)];
    const at = (anchors: Anchor[]): number => board(links, anchors).of[0].ox;
    expect(at([anchor(0, 10, 0, 3, 5), anchor(1, 20, 0, 1, 99)])).toBe(10);
    expect(at([anchor(0, 10, 0, 3, 5), anchor(1, 20, 0, 3, 6)])).toBe(20);
    expect(at([anchor(1, 20, 0, 3, 6), anchor(0, 10, 0, 3, 6)])).toBe(10);
    expect(at([anchor(0, 20, 0, 3, 6, 1), anchor(0, 10, 0, 3, 6, 0)])).toBe(10);
  });

  it('draws the frame first, then the longest untouched, then the latest', () => {
    const b = board([home(0, 1)], [anchor(5, 0, 0, 1, 50), anchor(2, 0, 0, 1, 90)]);
    expect(b.groups.map((g) => g.id)).toEqual([0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 5, 2]);
  });

  it('counts only joins that joined something', () => {
    // 0-1, 1-4, 3-4 and then 0-3, which closes a ring that is already whole.
    const b = board([edge(9, 1), edge(1, 2), edge(11, 3), edge(0, 4, 1)]);
    expect(b.tally).toEqual([3, 0]);
    expect(b.effective.map((l) => l.id)).toEqual(['e9', 'e1', 'e11']);
    // Same time: ids decide, so both phones credit the same person.
    expect(board([edge(0, 1, 1), edge(9, 1), edge(1, 1), edge(11, 1)]).tally).toEqual([2, 1]);
  });
});

/** A random tree-ish set of links plus anchors, as two phones might leave them. */
function randomDocs(seed: number): { links: Link[]; anchors: Anchor[] } {
  const r = rng(seed);
  const links = r.sample(Array.from({ length: cut.e }, (_, i) => i), r.int(0, 12)).map((e) => edge(e, r.int(1, 6), r.int(0, 1) as Seat));
  for (const h of r.sample([0, 2, 5, 9], r.int(0, 2))) links.push(home(h, r.int(1, 6), r.int(0, 1) as Seat));
  const anchors = r.sample(Array.from({ length: 12 }, (_, i) => i), 6)
    .flatMap((p) => [anchor(p, r.int(-200, 400), r.int(-50, 500), r.int(1, 4), r.int(1, 6), 0), anchor(p, r.int(-200, 400), r.int(-50, 500), r.int(1, 4), r.int(1, 6), 1)]);
  return { links, anchors };
}

describe('merging', () => {
  it('does not care about order or repeats', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { links, anchors } = randomDocs(seed);
      const want = board(links, anchors);
      const r = rng(`shuffle-${seed}`);
      expect(board(r.shuffle([...links, ...links]), r.shuffle([...anchors, ...anchors]))).toEqual(want);
    }
  });

  it('never tears a group apart when a link arrives', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { links, anchors } = randomDocs(seed);
      const before = board(links, anchors);
      const after = board([...links, edge(seed % cut.e, 9)], anchors);
      for (const g of before.groups) expect(new Set(g.pieces.map((p) => after.of[p])).size).toBe(1);
    }
  });
});

describe('completion', () => {
  const everything = Array.from({ length: cut.e }, (_, e) => edge(e, e + 1, (e % 2) as Seat));

  it('is complete exactly when one set holds every piece', () => {
    let first = -1;
    for (let k = 0; k <= everything.length; k++) {
      const b = board(everything.slice(0, k));
      expect(b.complete).toBe(b.groups.length === 1);
      expect(b.joined).toBe(12 - b.groups.length);
      if (b.complete && first < 0) first = k;
    }
    expect(first).toBeGreaterThan(0);
  });

  it('plans the way home only when the picture was finished outside the frame', () => {
    const loose = board(everything);
    const plan = planFinish(loose);
    expect(plan?.home?.id).toBe('h0');
    expect((plan?.tally[0] ?? 0) + (plan?.tally[1] ?? 0)).toBe(12);
    const framed = board([...everything, home(4, 0, 1)]);
    expect(framed.joined).toBe(12);
    expect(planFinish(framed)?.home).toBeUndefined();
    expect(planFinish(framed)?.tally).toEqual(framed.tally);
    expect(planFinish(board([]))).toBeUndefined();
    // Writing the planned link gives exactly the planned tally.
    expect(board([...everything, { id: 'h0', ...plan!.home!.doc }]).tally).toEqual(plan?.tally);
  });

  it('knows when the border is done', () => {
    const rim = [0, 1, 2, 3, 5, 6, 8, 9, 10, 11].map((p) => home(p, 1));
    expect(borderPlaced(board(rim), cut)).toBe(true);
    expect(borderPlaced(board(rim.slice(1)), cut)).toBe(false);
  });
});

describe('small print', () => {
  it('reads documents and skips anything malformed', () => {
    const { links, anchors } = readBoardDocs(cut, [
      { id: 'e3', data: { e: 3, by: 1, t: 5 } }, { id: 'e99', data: { e: 99, by: 1, t: 5 } },
      { id: 'h2', data: { h: 2, by: 0, t: 5 } }, { id: 'a4-1', data: { p: 4, ox: 1, oy: 2, n: 1, t: 5, by: 1 } },
      { id: 'a5-1', data: { p: 5, ox: null, oy: 2, n: 1, t: 5, by: 1 } }, { id: 'e4', data: null }, { id: 'e5', data: { e: 5, by: 7, t: 1 } },
    ]);
    expect(links.map((l) => l.id)).toEqual(['e3', 'h2']);
    expect(anchors.map((a) => a.id)).toEqual(['a4-1']);
  });

  it('counts what the partner joined since a visit', () => {
    const b = board([edge(9, 10, 1), edge(10, 20, 1), edge(16, 30, 0), home(6, 25, 1)]);
    const news = joinsSince(b, cut, 1, 10);
    expect(news.count).toBe(2);
    expect(news.groups.map((g) => g.id).sort()).toEqual([0, 6]);
  });

  it('hides exactly the loose interior singles', () => {
    // Interior pieces of 3x4 are 4 and 7.
    expect([...hiddenByEdges(board([]), new Set())]).toEqual([4, 7]);
    expect([...hiddenByEdges(board([]), new Set([7]))]).toEqual([4]);
    expect([...hiddenByEdges(board([edge(4, 1)]), new Set())]).toEqual([]);
  });
});
