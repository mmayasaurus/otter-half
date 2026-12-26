import { describe, expect, it } from 'vitest';
import { generateExpedition } from '@/kits/rpg-engine';
import type { ChapterDef, ExpeditionMap, MapNode } from '@/kits/rpg-engine';
import { testContent } from '@/kits/rpg-save/testing';
import { loadIndex, manifest } from '@/kits/rpg-content';
import { assertDrawable, chartHeight, laneLabels, markerNode, readingOrder, revealedTo, ropePath, ropesOf, rowsOf, trailhead, visible } from './map';

const node = (id: string, row: number, lane: 0 | 1 | 2, kind: MapNode['kind'], next: string[]): MapNode => ({ id, row, lane, kind, next });
const five: ExpeditionMap = { genV: 1, start: ['r0'], finale: 'r4', nodes: [
  node('r0', 0, 1, 'scene', ['r1a', 'r1b']), node('r1a', 1, 0, 'untangle', ['r2']), node('r1b', 1, 2, 'cache', ['r2']),
  node('r2', 2, 1, 'camp', ['r3']), node('r3', 3, 1, 'untangle', ['r4']), node('r4', 4, 1, 'snarl', [])] };
const c = testContent();
const [ch] = c.all('chapter') as ChapterDef[];
const nine = generateExpedition({ seed: 'c-map', chapterId: ch!.id, index: 0, kind: 'story', rules: c.region(ch!.regionId).rules, chartLevel: 1 }, c);
const at = (map: ExpeditionMap, id: string | null, path: string[] = []) => ({ map, at: id, path, status: 'active' as const });

describe('geometry', () => {
  it('counts rows from the map and never assumes nine', () => {
    expect(rowsOf(five)).toBe(5);
    expect(rowsOf(nine)).toBe(9);
    expect(chartHeight(9)).toBe(9 * 96 + 80);
  });
  it('bends a rope half a row gap from each end', () => {
    expect(ropePath({ x: 23, up: 100 }, { x: 77, up: 200 }, 300)).toBe('M23 200C23 150 77 150 77 100');
  });
  it('tells traveled rope from the way on', () => {
    const looks = Object.fromEntries(ropesOf(at(five, 'r0', ['r0'])).map((r) => [r.key, r.look]));
    expect(looks).toMatchObject({ 'start>r0': 'traveled', 'r0>r1a': 'open', 'r0>r1b': 'open', 'r1a>r2': 'ahead' });
    expect(ropesOf(at(five, null)).filter((r) => r.look === 'open').map((r) => r.key)).toEqual(['start>r0']);
  });
  it('keeps the trailhead clear of the first stop', () => expect(trailhead(five).x).toBe(23));
});

describe('how far the chart reads', () => {
  const read = (id: string | null, map = nine, chartLevel = 1, buffs: string[] = [], seenTo = 0) => revealedTo(at(map, id), { chartLevel, buffs, seenTo });
  it('reads one row more per Chart Table level, and two more when scouted', () => {
    const [one, three] = [read(null), read(null, nine, 3)];
    expect(three).toBe(one + 2);
    expect(read(null, nine, 1, ['scouted'])).toBe(one + 2);
    expect(revealedTo(at(nine, null), { chartLevel: 1, buffs: [], conditionReveal: 1 })).toBe(one + 1);
  });
  it.each([1, 2, 3, 4, 5])('stops at the top row at level %i', (level) => {
    expect(read('r3', five, level, ['scouted'])).toBe(4);
  });
  it('never shrinks inside one expedition', () => expect(read(null, nine, 1, [], 6)).toBe(6));
  it('always shows the Kettle, the top and what was passed', () => {
    const e = at(five, 'r0', ['r0']);
    expect(five.nodes.filter((n) => visible(n, e, -1)).map((n) => n.id)).toEqual(['r0', 'r2', 'r4']);
    expect(five.nodes.filter((n) => visible(n, e, 1)).map((n) => n.id)).toEqual(['r0', 'r1a', 'r1b', 'r2', 'r4']);
  });
});

describe('what the chart takes for granted', () => {
  it('is true of generated maps in every chapter of the build', async () => {
    expect(assertDrawable(five)).toEqual([]);
    expect(assertDrawable(nine)).toEqual([]);
    const ids = manifest.chapters.filter((m) => m.available).map((m) => m.id);
    const index = await loadIndex(ids);
    for (const id of ids) {
      const chapter = index.chapter(id);
      for (const plan of chapter.expeditions) {
        for (const seed of ['one', 'two', 'three']) {
          const map = generateExpedition({ seed, chapterId: id, index: plan.index, kind: plan.kind, rules: index.region(chapter.regionId).rules, chartLevel: 1 }, index);
          expect(assertDrawable(map), `${id}/${plan.index}/${seed}`).toEqual([]);
          expect(rowsOf(map)).toBe(plan.rows);
        }
      }
    }
  }, 60_000); // imports every chapter of the build
  it('names what is wrong', () => {
    const bad: ExpeditionMap = { genV: 1, start: ['a', 'b'], finale: 'z', nodes: [
      node('a', 0, 0, 'scene', ['d']), node('b', 0, 1, 'scene', ['c']), node('c', 1, 0, 'cache', []), node('d', 1, 1, 'cache', ['gone'])] };
    const text = assertDrawable(bad).join('\n');
    for (const hit of ['no finale', 'a>d crosses b>c', 'c: a dead end', 'd: leads to gone']) expect(text).toContain(hit);
  });
});

describe('the marker', () => {
  it('goes back to the last Kettle after a regroup, or to the trailhead', () => {
    expect(markerNode(at(five, 'r3', ['r0', 'r1a', 'r2', 'r3']), false)).toBe('r3');
    expect(markerNode(at(five, 'r3', ['r0', 'r1a', 'r2', 'r3']), true)).toBe('r2');
    expect(markerNode(at(five, 'r1a', ['r0', 'r1a']), true)).toBeNull();
  });
  it('reads upward from here, then what was passed', () => {
    expect(readingOrder(five, 2).map((n) => n.id)).toEqual(['r2', 'r3', 'r4', 'r0', 'r1a', 'r1b']);
  });
});

describe('laneLabels', () => {
  const node = (id: string, lane: 0 | 1 | 2, tags?: string[]): MapNode => ({ id, row: 0, lane, kind: 'scene', next: [], ...(tags ? { tags } : {}) });
  const map = (nodes: MapNode[]): ExpeditionMap => ({ genV: 1, nodes, start: [nodes[0]!.id], finale: nodes[0]!.id });
  it('takes the region\'s word for a lane and leaves other tags alone', () => {
    expect(laneLabels(map([node('a', 0, ['together', 'then:scene:x', 'low-road']), node('b', 1, ['together']), node('c', 2, ['dune'])]))).toEqual(['low road', undefined, 'dune']);
  });
  it('is empty for a region without lane names', () => {
    expect(laneLabels(map([node('a', 1, ['together']), node('b', 2)]))).toEqual([]);
  });
});
