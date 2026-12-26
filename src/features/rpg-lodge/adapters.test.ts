import { describe, expect, it } from 'vitest';
import type { ErrandDef } from '@/kits/rpg-engine';
import { loadIndex, manifest } from '@/kits/rpg-content';
import { CHAPTER_ORDER, errandById, errandView, errandsOn, givesLine, looseEndOf, pickListFor, pickLists, regionOf, stationDefs } from './adapters';
import { LODGER_LINES } from './chatter';
import { ERRAND_DESC } from './strings';

const index = await loadIndex(CHAPTER_ORDER.slice(0, 7));
const core = await loadIndex([]);

describe('errands from content', () => {
  it('offers the six core errands, shortest first, each with a description', () => {
    const all = errandsOn(core);
    expect(all.map((e) => [e.hours, e.rolls, e.rollsWave])).toEqual([[2, 3, 4], [2, 3, 4], [4, 5, 6], [4, 5, 6], [8, 8, 9], [8, 8, 9]]);
    expect(all.map((e) => e.id).sort()).toEqual(Object.keys(ERRAND_DESC).sort());
    for (const e of all) expect([e.docket.length, e.sendOffLines.length]).toEqual([5, 3]);
  });
  it('leaves out one it cannot read, and survives one it does not know', () => {
    expect(errandView({ id: 'x', title: 'Old shape', dockets: [] } as unknown as ErrandDef)).toBeNull();
    expect(errandById(core, 'errand-nobody-wrote')).toBeUndefined();
    expect(errandById(null, 'errand-night-watch')).toBeUndefined();
  });
});

describe('stations from content', () => {
  it('has six, with four levels to build and five lines each', () => {
    const defs = stationDefs(core);
    expect(defs.map((d) => d.id).sort()).toEqual(['bunkroom', 'chart-table', 'galley', 'glasshouse', 'hearth', 'workbench']);
    for (const d of defs) {
      expect(d.levels).toHaveLength(4);
      for (const level of [1, 2, 3, 4, 5]) expect(givesLine(d, level).length).toBeGreaterThan(3);
    }
    expect(defs.reduce((n, d) => n + d.levels.reduce((m, l) => m + l.shells, 0), 0)).toBe(4920);
  });
  it('counts what the Chart Table shows instead of quoting it', () => {
    const chart = stationDefs(core).find((d) => d.id === 'chart-table')!;
    expect(givesLine(chart, 1)).toBe('See what is up to 2 rows ahead');
    expect(givesLine(chart, 5)).toBe('See what is up to 6 rows ahead');
  });
});

describe('who might move in', () => {
  it('finds a list of three for chapters 0 to 6', () => {
    const lists = pickLists(index, CHAPTER_ORDER.slice(0, 7));
    expect(lists.map((l) => l.chapterId)).toEqual(CHAPTER_ORDER.slice(0, 7));
    for (const l of lists) expect(l.options.map((o) => o.index)).toEqual([1, 2, 3]);
    expect(pickListFor(core, 'ch0')).toBeNull();
  });
  it('has lines for exactly the twelve of the first four chapters', () => {
    const ids = pickLists(index, CHAPTER_ORDER.slice(0, 4)).flatMap((l) => l.options.map((o) => o.id));
    expect(ids.sort()).toEqual(Object.keys(LODGER_LINES).sort());
  });
  it('draws people by their own portrait and settled things as what they were', () => {
    expect(pickListFor(index, 'ch0')!.options[0]!.art).toBe('folk-gull-3');
    expect(looseEndOf(index, 'odd-sock')?.name).toBe('Odd Sock');
    expect(looseEndOf(index, 'ch5-le-lukewarm-front')?.id).toBe('ch5-le-lukewarm-front');
    expect(looseEndOf(index, 'bramble-cleat')).toBeUndefined();
  });
  it('knows where each chapter is', () => {
    expect(regionOf('ch0')).toBe('pebble-harbor');
    expect(CHAPTER_ORDER).toHaveLength(manifest.chapters.length);
  });
});
