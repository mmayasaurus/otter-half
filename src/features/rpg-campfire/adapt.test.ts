import { afterEach, describe, expect, it, vi } from 'vitest';
import { CORE_IDS, loadChapter, loadCore, manifest } from '@/kits/rpg-content';
import { adaptBanter, adaptCamp, readCamp } from './adapt';
import { FALLBACK_CAMP } from './content/lines';

afterEach(() => { vi.restoreAllMocks(); });

describe('one shape for every pack', () => {
  it('engine: vignettes with a lodger and conditions, exchanges as pairs', () => {
    expect(adaptCamp({ id: 'c', regionId: 'r', vignettes: [{ id: 'v', text: 'T {a}', if: [{ flag: 'damp', op: 'set' }], withGuest: 'npc' }] }, 'a'))
      .toEqual({ id: 'c', regionId: 'r', vignettes: [{ id: 'v', text: 'T {a}', if: [{ flag: 'damp', op: 'set' }], lodger: 'npc' }] });
    expect(adaptBanter({ id: 'set', exchanges: [{ a: 'wry', lines: [['a', 'One.'], ['b', 'Two.']] }] }, 'b'))
      .toEqual([{ id: 'set:x0', temps: { a: ['wry'] }, lines: [{ who: 'a', text: 'One.' }, { who: 'b', text: 'Two.' }] }]);
  });

  it('Shallows: p is whoever opened the stop, q the other', () => {
    const raw = { id: 's', exchanges: [{ id: 'e', lines: [{ who: 'p', text: "{q}, is that {p's} hat?", by: { wry: 'Nice hat, {q}.' } }, { who: 'q', text: 'No.' }] }] };
    expect(adaptBanter(raw, 'b')).toEqual([{ id: 's:e', temps: {}, lines: [{ who: 'b', text: "{a}, is that {b's} hat?", by: { wry: 'Nice hat, {a}.' } }, { who: 'a', text: 'No.' }] }]);
    expect(adaptCamp({ id: 'c', vignettes: [{ id: 'v', text: '{p} snores.' }] }, 'a')!.vignettes[0]!.text).toBe('{a} snores.');
  });

  it('Midwaters: a settle line, a line per lodger, slots with variants', () => {
    expect(adaptCamp({ id: 'c', regionId: 'r', settle: 'Down we sit.', lodgerLines: { crab: 'The crab sits too.' } }, 'a')!.vignettes)
      .toEqual([{ id: 's0', text: 'Down we sit.' }, { id: 'lodger-crab', text: 'The crab sits too.', lodger: 'crab' }]);
    expect(adaptBanter([{ lines: [{ slot: 'a', text: 'Hm.', variants: { bold: 'HM!' } }] }], 'a'))
      .toEqual([{ id: 'banter:x0', temps: {}, lines: [{ who: 'a', text: 'Hm.', by: { bold: 'HM!' } }] }]);
  });

  it('Deeps: a plain list of lines', () => {
    expect(adaptCamp({ id: 'c', regionId: 'r', settles: ['One.', 'Two.'] }, 'a')!.vignettes).toEqual([{ id: 's0', text: 'One.' }, { id: 's1', text: 'Two.' }]);
  });

  it('anything else is the plain camp and a quiet night', () => {
    const note = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const quiet = { id: 'banter-quiet-night', exchanges: [{ lines: [['a', 'Quiet tonight.']] }] };
    const source = { camp: (id: string) => (id === 'odd' ? { id: 'odd', vignettes: [{ nope: 1 }], banterSetId: 'odd-set' } : undefined), banter: (id: string) => (id === quiet.id ? quiet : { id, exchanges: [7] }) };
    for (const id of ['odd', 'gone']) {
      const camp = readCamp(source, id, 'a', FALLBACK_CAMP);
      expect(camp.vignettes).toBe(FALLBACK_CAMP.vignettes);
      expect(camp.id).toBe(id);
      expect(camp.banter[0]!.lines[0]!.text).toBe('Quiet tonight.');
    }
    expect(note).toHaveBeenCalledTimes(2);
  });

  it('reads the camp of every chapter in this build without falling back', async () => {
    const note = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const core = await loadCore();
    expect(core.banter.some((b) => b.id === 'banter-quiet-night')).toBe(true);
    expect(CORE_IDS).toBeDefined();
    let camps = 0;
    for (const { id } of manifest.chapters.filter((c) => c.available)) {
      const pack = await loadChapter(id);
      const source = { camp: (x: string) => pack.camps?.find((c) => c.id === x), banter: (x: string) => pack.banter?.find((b) => b.id === x) };
      for (const c of pack.camps ?? []) {
        const camp = readCamp(source, c.id, 'a', FALLBACK_CAMP);
        expect(camp.vignettes).toHaveLength(c.vignettes.length);
        expect(camp.banter.length).toBeGreaterThan(4);
        camps += 1;
      }
    }
    expect(camps).toBeGreaterThanOrEqual(10);
    expect(note).not.toHaveBeenCalled();
  }, 60_000);
});
