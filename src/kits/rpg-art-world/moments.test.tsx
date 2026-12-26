// @vitest-environment happy-dom
// One-shots belong to the person watching: nothing plays or is reported while the page is hidden, and each reports once.
// Also here: ids from outside in every form, names of any script, tap areas, and room for badges and for what a Snarl holds.
import { StrictMode, act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLook } from '@/kits/rpg-art';
import {
  CampScene, FrayMascot, LooseEnd, MAIN_LINES, MooringKnot, NpcPortrait, RegionBackdrop, RopewalkScene, SnarlFigure, WorldMap, describeFray, describeLooseEnd,
  describeNpc, describeWorldMap, islandFill, starSlot,
} from '.';
import { FAMILY_ART } from './families';
import { REGION_IDS } from './geom';
import { FAMILY_IDS, SNARL_IDS } from './ids';
import { marksY } from './LooseEnd';
import { ANY_SNARL, SNARLS } from './snarls';
import { pullOf } from './SnarlFigure';
import { cut, textWidth } from './text';
import type { WorldMapIsland, WorldMapLine } from './types';

vi.setConfig({ testTimeout: 90_000 });
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/core/fx', async (load) => ({ ...(await load<object>()), useReducedMotion: () => motion.reduced }));

let host: HTMLDivElement;
let root: Root;
const setPage = (state: 'hidden' | 'visible'): void => act(() => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
});
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  motion.reduced = false;
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  setPage('visible');
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
const show = (node: ReactNode): SVGSVGElement => {
  act(() => root.render(node));
  return host.querySelector('svg') as SVGSVGElement;
};
const wait = (ms: number): void => { for (let t = 0; t < ms; t += 50) act(() => void vi.advanceTimersByTime(50)); };

const LOOK = normalizeLook(null);
const islands = (tied: number): WorldMapIsland[] => REGION_IDS.map((regionId, i) => ({ regionId, state: i < tied ? 'tied' : i === tied ? 'current' : 'far' }));
const lines = (...lit: number[]): WorldMapLine[] => MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: l.index <= Math.max(...lit), justLit: lit.includes(l.index) }));

/** Every picture with a one-shot, with the callback it reports to. */
const ONE_SHOTS: [string, (done: () => void, still?: boolean) => ReactNode][] = [
  ['LooseEnd', (done, still) => <LooseEnd defId="kink" family="ravels" tier={1} mood="settling" onSettled={done} still={still} />],
  ['SnarlFigure', (done, still) => <SnarlFigure snarlId="rumor" phase={0} knots={[]} settled onSettled={done} still={still} />],
  ['MooringKnot', (done, still) => <MooringKnot regionId="greenhush" ends={{ a: 1, b: 1 }} lit onLit={done} still={still} />],
  ['WorldMap', (done, still) => <WorldMap islands={islands(1)} lines={lines(0)} stars={[]} onLitDone={done} still={still} />],
];

describe('one-shots', () => {
  it.each(ONE_SHOTS)('%s waits for the page to be seen, then reports once', (_name, draw) => {
    for (const reduced of [false, true]) {
      motion.reduced = reduced;
      const done = vi.fn();
      setPage('hidden');
      show(draw(done));
      wait(5000);
      expect(done).not.toHaveBeenCalled();
      setPage('visible');
      wait(5000);
      expect(done).toHaveBeenCalledTimes(1);
      setPage('hidden');
      setPage('visible');
      wait(5000);
      expect(done).toHaveBeenCalledTimes(1);
      act(() => root.render(null));
    }
  });

  it.each(ONE_SHOTS)('%s starts over when the page is put away half-way', (_name, draw) => {
    const done = vi.fn();
    show(draw(done));
    wait(500);
    setPage('hidden');
    wait(5000);
    setPage('visible');
    wait(500);
    expect(done).not.toHaveBeenCalled();
    wait(3000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it.each(ONE_SHOTS)('%s reports once when motion is switched off, during and after', (_name, draw) => {
    for (const at of [200, 3000]) {
      const done = vi.fn();
      motion.reduced = false;
      show(draw(done));
      wait(at);
      motion.reduced = true;
      show(draw(done, true));
      wait(3000);
      motion.reduced = false;
      show(draw(done));
      wait(3000);
      expect(done, `${at} ms`).toHaveBeenCalledTimes(1);
      act(() => root.render(null));
    }
  });

  it.each(ONE_SHOTS)('%s reports once in strict mode', (_name, draw) => {
    const done = vi.fn();
    show(<StrictMode>{draw(done)}</StrictMode>);
    wait(5000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('keeps a line slack until somebody sees it, and then plays it from the start', () => {
    const done = vi.fn();
    const now = (): string | null => host.querySelector('[data-line="pebble-harbor>greenhush"]')!.getAttribute('data-now');
    setPage('hidden');
    show(<WorldMap islands={islands(1)} lines={lines(0)} stars={[]} litClock={{ at: 0, now: 1200 }} onLitDone={done} />);
    wait(3000);
    expect(now()).toBe('slack');
    setPage('visible');
    expect(now()).toBe('lighting');
    // The clock said 1200 ms had gone by, but nobody was watching: the whole 1600 ms play.
    wait(1000);
    expect(done).not.toHaveBeenCalled();
    wait(1000);
    expect(done.mock.calls).toEqual([['pebble-harbor', 'greenhush']]);
    expect(now()).toBe('tied');
  });

  it('holds every endless loop while the page is hidden', () => {
    const svg = show(<LooseEnd defId="kink" family="ravels" tier={1} mood="tangled" />);
    expect(svg.classList.contains('rw-asleep')).toBe(false);
    setPage('hidden');
    expect(svg.classList.contains('rw-asleep')).toBe(true);
  });

  it('tugs for as long as a tug takes, and gives the blink back', () => {
    const end = (tug: number, mood: 'tangled' | 'settled' = 'tangled'): ReactNode => <LooseEnd defId="kink" family="ravels" tier={1} mood={mood} tug={tug} />;
    const tugged = (): string | undefined => /rw-tug-\d/.exec(host.innerHTML)?.[0];
    show(end(0));
    expect(tugged()).toBeUndefined();
    show(end(1));
    const first = tugged();
    expect(first).toBeDefined();
    wait(100);
    show(end(2));
    expect(tugged()).toBeDefined();
    expect(tugged()).not.toBe(first);
    wait(350);
    expect(tugged()).toBeUndefined();
    show(end(2, 'settled'));
    show(end(2));
    expect(tugged()).toBeUndefined();
  });

  it('lets a piece of a Snarl leave in the shape it was held in', () => {
    const shapes = (which: string): string[] => [...host.querySelectorAll(`[data-outer${which}]`)].map((e) => `${e.getAttribute('transform')} ${e.querySelector('.rw-rim path')?.getAttribute('d')}`);
    const at = (phase: 0 | 1 | 2): ReactNode => <SnarlFigure snarlId="rumor" phase={phase} knots={[]} />;
    show(at(0));
    const before = shapes('');
    show(at(1));
    const leaving = shapes('="loosening"');
    expect(leaving).toHaveLength(4);
    for (const s of leaving) expect(before).toContain(s);
    wait(100);
    show(at(1));
    expect(shapes('="loosening"')).toEqual(leaving);
  });
});

describe('ids from outside', () => {
  const plain = (svg: Element): string => svg.outerHTML.replace(/region-/g, '').replace(/_r_\w*_|«[^»]*»|:r\w+:/g, 'ID');
  it('draw the same in the short and the long form, colours and all', () => {
    const views: ((r: string) => ReactNode)[] = [
      (r) => <CampScene regionId={r} a={LOOK} b={LOOK} kettle="whistling" guests={['dabble']} still title="x" />,
      (r) => <MooringKnot regionId={r} ends={{ a: 40, b: 60 }} lit still title="x" />,
      (r) => <NpcPortrait npcId="barnaby-crank" regionId={r} still title="x" />,
      (r) => <RegionBackdrop regionId={r} variant="battle" weather="fireflies" still title="x" />,
      (r) => <RegionBackdrop regionId={r} variant="map" still title="x" />,
      (r) => <WorldMap islands={[{ regionId: r, state: 'tied', flag: true }, { regionId: 'belowdecks', state: 'current' }]} lines={[{ from: r, to: 'belowdecks', tied: true }]} stars={[]} still title="x" />,
    ];
    for (const view of views) expect(plain(show(view('region-winterline')))).toBe(plain(show(view('winterline'))));
    expect(islandFill('region-winterline')).toBe(islandFill('winterline'));
    const map = (r: string): string => describeWorldMap({ islands: [{ regionId: r, state: 'tied' }, { regionId: 'belowdecks', state: 'current' }], lines: [{ from: r, to: 'belowdecks', tied: true }], stars: [] });
    expect(map('region-winterline')).toBe(map('winterline'));
  });

  it('come back in callbacks as they were given', () => {
    const [tap, lit] = [vi.fn(), vi.fn()];
    show(<WorldMap
      islands={[{ regionId: 'region-winterline', state: 'tied' }, { regionId: 'belowdecks', state: 'current' }]} stars={[]}
      lines={[{ from: 'region-winterline', to: 'belowdecks', tied: true, justLit: true }]} onIsland={tap} onLitDone={lit}
    />);
    act(() => void host.querySelector('[data-island="winterline"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    wait(2000);
    expect(tap.mock.calls).toEqual([['region-winterline']]);
    expect(lit.mock.calls).toEqual([['region-winterline', 'belowdecks']]);
  });

  it('never reach into the language itself', () => {
    for (const id of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      const odd = id as never;
      const views = [
        <CampScene regionId={id} a={LOOK} b={LOOK} kettle={odd} guests={[id]} />, <MooringKnot regionId={id} ends={{ a: 0, b: 0 }} />,
        <LooseEnd defId={id} family="left-behinds" tier={1} mood={odd} marks={[odd]} />, <LooseEnd defId={id} family={id} tier={1} mood="tangled" art={id} />,
        <NpcPortrait npcId="dabble" expression={odd} regionId={id} />, <NpcPortrait npcId={id} />, <FrayMascot mood={odd} />,
        <SnarlFigure snarlId={id} phase={0} knots={[{ need: odd, untied: false }]} />, <RegionBackdrop regionId={id} variant="battle" weather={id} />,
        <RopewalkScene stations={{ [id]: 2 }} guests={[id]} />, <WorldMap islands={[{ regionId: id, state: 'tied' }, { regionId: 'greenhush', state: odd }]} lines={[]} stars={[]} onIsland={() => undefined} />,
      ];
      views.forEach((v, i) => expect(show(<div key={i}>{v}</div>).outerHTML, `${id} ${i}`).not.toMatch(/NaN|undefined|function |native code/));
      for (const text of [describeLooseEnd({ family: 'ravels', mood: odd, marks: [odd] }), describeNpc({ npcId: 'dabble', expression: odd }), describeFray(odd)]) {
        expect(text, id).not.toMatch(/undefined|function|native/);
      }
    }
  });
});

describe('names on the map', () => {
  const otter = '\u{1F9A6}';
  const family = '\u{1F469}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}';
  it('are cut between letters, never inside one', () => {
    expect(cut('Biscuit', 18)).toBe('Biscuit');
    expect(cut('The Very Long Way Home', 18)).toBe('The Very Long Way\u2026');
    expect(cut(`Our Seaside Cafe ${otter.repeat(3)}`, 18)).toBe('Our Seaside Cafe\u2026');
    expect(cut(`Our Seaside Caf ${otter.repeat(3)}`, 18)).toBe(`Our Seaside Caf ${otter}\u2026`);
    expect(cut(`Family ${family.repeat(9)}`, 10)).toBe(`Family ${family.repeat(2)}\u2026`);
    expect(cut('', 18)).toBe('');
  });

  it('stay inside the picture and out of each other, however wide', () => {
    for (const name of ['W'.repeat(18), 'MMMMMMMMMMMMMMMMMMMMMM', otter.repeat(18), '\u6d77'.repeat(18), 'Biscuit', 'The Long Way Round']) {
      expect(textWidth(cut(name, 18, 112, 9), 9), name).toBeLessThanOrEqual(112);
    }
    show(<WorldMap islands={islands(9).map((i) => ({ ...i, name: 'W'.repeat(30) }))} lines={[]} stars={Array.from({ length: 10 }, (_, i) => ({ name: 'W'.repeat(18), ...starSlot(i) }))} still />);
    const texts = [...host.querySelectorAll('text')];
    expect(texts.length).toBeGreaterThanOrEqual(20);
    const boxes = texts.map((t) => {
      const [x, y, size] = ['x', 'y', 'font-size'].map((n) => Number(t.getAttribute(n))) as [number, number, number];
      const w = textWidth(t.textContent ?? '', size);
      const anchor = t.getAttribute('text-anchor');
      const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
      return { left, right: left + w, y, size, star: t.closest('[data-star]') !== null };
    });
    for (const b of boxes) {
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.right).toBeLessThanOrEqual(360);
    }
    const stars = boxes.filter((b) => b.star);
    stars.forEach((a, i) => stars.slice(i + 1).forEach((b) => expect(Math.abs(a.y - b.y) >= a.size || a.right <= b.left || b.right <= a.left, `${JSON.stringify(a)} ${JSON.stringify(b)}`).toBe(true)));
  });
});

describe('room', () => {
  it('leaves 44 px to tap on the narrowest phone', () => {
    // 360 px less the page's own margins.
    const px = 328 / 360;
    show(<WorldMap islands={islands(1)} lines={[]} stars={[]} onIsland={() => undefined} />);
    const hits = [...host.querySelectorAll('[data-hit]')];
    show(<RopewalkScene stations={{}} guests={['dabble', 'oona-tack', 'barnaby-crank', 'sorrel-quay']} onGuest={() => undefined} onStation={() => undefined} />);
    hits.push(...host.querySelectorAll('[data-hit]'));
    expect(hits).toHaveLength(14);
    for (const h of hits) expect(2 * Number(h.getAttribute('r')) * px).toBeGreaterThanOrEqual(44);
  });

  it('keeps the badges off the hat and the top-knot in every family', () => {
    for (const f of FAMILY_IDS) {
      const { knot, hat } = FAMILY_ART[f];
      for (const tier of [1, 2, 3, 4]) {
        // Badges are 14 units high, and their row is centred on y.
        const bottom = marksY(FAMILY_ART[f], tier) + 7;
        expect(bottom, `${f} ${tier}`).toBeLessThanOrEqual(knot[1] - 9);
        if (tier === 3) expect(bottom, f).toBeLessThanOrEqual(hat[1] - 7.5);
      }
    }
  });

  it('never closes a Snarl over what it holds', () => {
    for (const id of SNARL_IDS) {
      for (const tight of [0, 4, 8, 12]) {
        const art = SNARLS[id] ?? ANY_SNARL;
        expect(pullOf(art, 1, tight)).toBe(tight);
        expect(pullOf(art, 0, tight)).toBeLessThanOrEqual(tight);
        if (id === 'rumor' || id === 'overgrowth') expect(pullOf(art, 0, tight), id).toBeLessThanOrEqual(3);
      }
    }
  });
});
