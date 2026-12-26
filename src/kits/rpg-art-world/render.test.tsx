// @vitest-environment happy-dom
/// <reference types="node" />
// What the drawings promise: states, callbacks, names, fallbacks, colours and size. Looks are judged by eye in the gallery.
import { readFileSync } from 'node:fs';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLook } from '@/kits/rpg-art';
import type { MarkId } from '@/kits/rpg-engine';
import {
  AMBER, CampScene, FrayMascot, INK, LooseEnd, MAIN_LINES, MooringKnot, NpcPortrait, PAPER, RegionBackdrop, RopewalkScene, SnarlCenter, SnarlFigure,
  WORLD_ART_PLANNED, WorldMap, describeBackdrop, describeCamp, describeFray, describeLooseEnd, describeNpc, describeRopewalk, describeSnarl,
  describeWorldMap, starSlot,
} from '.';
import { CAMP } from './CampScene';
import { WorldArtGallery } from './Gallery';
import { REGION_IDS } from './geom';
import { HIT_R } from './rig';
import { CAST_IDS, FAMILY_IDS, FOLK_IDS, SNARL_IDS, STATION_IDS, WEATHER_IDS } from './ids';
import type { FrayMood, KnotView, LooseEndMood, NpcExpression, WorldMapIsland, WorldMapLine } from './types';

// Many tests here draw every id in every state; on a busy machine that takes longer than the default five seconds.
vi.setConfig({ testTimeout: 90_000 });

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/core/fx', async (load) => ({ ...(await load<object>()), useReducedMotion: () => motion.reduced }));

let host: HTMLDivElement;
let root: Root;
let noise: string[];
const loud = (...args: unknown[]): void => void noise.push(args.map(String).join(' '));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  motion.reduced = false;
  noise = [];
  vi.spyOn(console, 'error').mockImplementation(loud);
  vi.spyOn(console, 'warn').mockImplementation(loud);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const show = (node: ReactNode): SVGSVGElement => {
  act(() => root.render(node));
  return host.querySelector('svg') as SVGSVGElement;
};
const wait = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));
const all = (selector: string): Element[] => [...host.querySelectorAll(selector)];
/** Kit elements only: what `rpg-art` draws inside a nested svg has its own budget. */
const count = (el: Element): number => [...el.querySelectorAll('*')].filter((e) => !e.parentElement?.closest('svg svg')).length;

const MOODS: LooseEndMood[] = ['tangled', 'wary', 'winding-up', 'settling', 'settled'];
const FACES: NpcExpression[] = ['plain', 'pleased', 'huffy', 'moved'];
const TIERS = [1, 2, 3, 4] as const;
const MARKS: MarkId[] = ['soaked', 'warmed', 'snagged', 'dizzy', 'listening', 'lit'];
const PEOPLE = [...CAST_IDS.map((c) => `npc-${c}`), ...FOLK_IDS.flatMap((f) => TIERS.map((n) => `folk-${f}-${n}`)), 'npc-unknown-person'];
const LOOK_A = normalizeLook(null);
const LOOK_B = { ...LOOK_A, palette: { ...LOOK_A.palette, main: '#4A6FB0' } };

/** Every colour in use outside badges, with the figure's own variables filled in. */
function colors(svg: Element): Set<string> {
  const vars = new Map([...(svg.getAttribute('style') ?? '').matchAll(/(--rw-[a-z]+):\s*([^;]+)/g)].map((m) => [m[1]!, m[2]!.trim()]));
  const out = new Set<string>();
  for (const el of svg.querySelectorAll('*')) {
    if (el.closest('[data-overlay]')) continue;
    for (const name of ['fill', 'stroke']) {
      const v = el.getAttribute(name);
      if (!v || v === 'none' || v === 'transparent') continue;
      const ref = /^var\((--rw-[a-z]+)\)$/.exec(v);
      out.add((ref ? vars.get(ref[1]!) ?? v : v).toUpperCase());
    }
  }
  return out;
}

describe('LooseEnd', () => {
  it('keeps every family, tier and mood to five colours and 28 shapes', () => {
    for (const family of [...FAMILY_IDS, 'nothing-we-know']) {
      for (const tier of TIERS) {
        for (const mood of MOODS.filter((m) => m !== 'settling')) {
          const svg = show(<LooseEnd key={`${family}${tier}${mood}`} defId="x" family={family} tier={tier} mood={mood} />);
          expect(colors(svg).size, `${family} ${tier} ${mood}`).toBeLessThanOrEqual(5);
          expect(count(svg) - svg.querySelectorAll('g, title').length, `${family} ${tier} ${mood}`).toBeLessThanOrEqual(28);
          expect(colors(svg).has(AMBER)).toBe(mood === 'settled');
        }
      }
    }
  });

  it('loosens its knot as the Tangle goes', () => {
    const stage = (tangle: number): string | null => show(<LooseEnd defId="x" family="ravels" tier={1} mood={tangle ? 'tangled' : 'settled'} tangle={tangle} />).querySelector('[data-knot]')!.getAttribute('data-knot');
    expect([100, 50, 20, 0].map(stage)).toEqual(['3', '2', '1', '0']);
  });

  it('settles once, then holds the pose', () => {
    const done = vi.fn();
    const at = (mood: LooseEndMood): SVGSVGElement => show(<LooseEnd defId="x" family="squalls" tier={2} mood={mood} onSettled={done} />);
    at('tangled');
    at('settling');
    wait(1100);
    expect(done).not.toHaveBeenCalled();
    wait(200);
    expect(done).toHaveBeenCalledTimes(1);
    wait(5000);
    expect(done).toHaveBeenCalledTimes(1);
    const svg = at('settling');
    expect(svg.querySelector('[data-eyes]')!.getAttribute('data-eyes')).toBe('arc');
    expect(svg.getAttribute('aria-label')).toContain('settled and content');
    // A rematch starts clean, and may settle again.
    expect(at('tangled').querySelector('[data-eyes]')!.getAttribute('data-eyes')).toBe('dot');
    at('settling');
    wait(1300);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('settles in a short fade when motion is not wanted', () => {
    motion.reduced = true;
    const done = vi.fn();
    const svg = show(<LooseEnd defId="x" family="reruns" tier={1} mood="settling" onSettled={done} />);
    expect(svg.querySelector('.rw-fade')).not.toBeNull();
    expect(svg.querySelector('[data-eyes]')!.getAttribute('data-eyes')).toBe('arc');
    wait(260);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('calls nobody back after it is gone', () => {
    const done = vi.fn();
    show(<LooseEnd defId="x" family="reruns" tier={1} mood="settling" onSettled={done} />);
    show(null);
    wait(3000);
    expect(done).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('wobbles once per tug, never while at rest', () => {
    const at = (tug: number, mood: LooseEndMood = 'tangled'): Element | null => show(<LooseEnd defId="x" family="ravels" tier={1} mood={mood} tug={tug} />).querySelector('[class*="rw-tug"]');
    expect(at(3)).toBeNull();
    const first = at(4)!.getAttribute('class');
    expect(at(5)!.getAttribute('class')).not.toBe(first);
    expect(at(6, 'settled')).toBeNull();
  });

  it('shows three marks and counts the rest', () => {
    const svg = show(<LooseEnd defId="x" family="ravels" tier={1} mood="tangled" marks={MARKS} />);
    expect(svg.querySelectorAll('[data-mark]')).toHaveLength(3);
    expect(svg.querySelector('[data-overlay] text')!.textContent).toBe('+3');
  });

  it('is a plain shape in the codex before anyone has met it', () => {
    const svg = show(<LooseEnd defId="x" family="tin-things" tier={3} mood="tangled" marks={MARKS} silhouette />);
    expect(svg.querySelector('[data-eyes], [data-mark], [data-knot]')).toBeNull();
    expect([...colors(svg)]).toEqual([INK]);
    expect(svg.classList.contains('rw-live')).toBe(false);
  });
});

describe('SnarlFigure', () => {
  const knots: KnotView[] = [{ need: 'soaked', untied: false, by: 'a' }, { need: 'lit', untied: true, by: 'b' }, { need: 'any', untied: false, by: 'either' }];

  it('holds 12, 8 and 4 pieces, and lets the others drift off', () => {
    for (const id of [...SNARL_IDS, 'nothing']) {
      const at = (phase: number): SVGSVGElement => show(<SnarlFigure key={id} snarlId={id} phase={phase} knots={knots} windUpIn={3} />);
      const held = (svg: Element): number => svg.querySelectorAll('[data-outer="held"]').length;
      expect(held(at(0))).toBe(12);
      expect(count(at(0)) - host.querySelectorAll('g, title').length, id).toBeLessThanOrEqual(150);
      const next = at(1);
      expect([held(next), next.querySelectorAll('[data-outer="loosening"]').length]).toEqual([8, 4]);
      wait(700);
      expect(all('[data-outer]')).toHaveLength(8);
      at(2);
      wait(700);
      expect(all('[data-outer]')).toHaveLength(4);
      expect(held(at(7))).toBe(4);
      expect(all('[data-outer] [data-eyes]').length).toBe(3);
    }
  });

  it('puts the right thing in each Knot, and the right tab beside it', () => {
    const svg = show(<SnarlFigure snarlId="rumor" phase={0} knots={knots} />);
    const [a, b, c] = [...svg.querySelectorAll('[data-knot]')];
    expect(a!.getAttribute('data-knot')).toBe('tied');
    expect(a!.querySelector('[data-mark="soaked"]')).not.toBeNull();
    expect(a!.querySelector('[data-by="a"]')!.getAttribute('d')).toMatch(/^M-/);
    expect(a!.querySelector('[data-tip]')).toBeNull();
    expect(b!.getAttribute('data-knot')).toBe('untied');
    expect(b!.querySelector('[data-tip]')!.getAttribute('fill')).toBe(AMBER);
    expect(b!.querySelector('[data-by="b"]')!.getAttribute('d')).toMatch(/^M9/);
    expect(c!.querySelector('[data-any]')).not.toBeNull();
    expect(c!.querySelector('[data-by], [data-mark]')).toBeNull();
    const many = show(<SnarlFigure snarlId="rumor" phase={0} knots={[...knots, ...knots]} />);
    expect(many.querySelectorAll('[data-knot]')).toHaveLength(4);
    expect(many.querySelector('[data-more]')!.getAttribute('data-more')).toBe('2');
  });

  it('counts the rounds to a wind-up, then shows the ticks', () => {
    const at = (n?: number): SVGSVGElement => show(<SnarlFigure snarlId="overgrowth" phase={0} knots={[]} windUpIn={n} />);
    expect(at().querySelector('[data-bead], [data-ticks]')).toBeNull();
    expect(at(9).querySelectorAll('[data-bead]')).toHaveLength(3);
    expect(at(1).querySelectorAll('[data-bead]')).toHaveLength(1);
    expect(at(0).querySelector('[data-ticks]')).not.toBeNull();
  });

  it('leans when it is off balance, and rests when it is settled', () => {
    const done = vi.fn();
    expect(show(<SnarlFigure snarlId="rumor" phase={1} knots={[]} staggered />).querySelector('[data-tilt="6"]')).not.toBeNull();
    expect(all('[data-curl]')).toHaveLength(3);
    show(<SnarlFigure snarlId="rumor" phase={1} knots={knots} settled onSettled={done} />);
    wait(850);
    expect(done).not.toHaveBeenCalled();
    wait(100);
    expect(done).toHaveBeenCalledTimes(1);
    expect(all('[data-outer], [data-knot], [data-hollow]')).toHaveLength(0);
    expect(all('[data-center], [data-glint]')).toHaveLength(2);
  });
});

describe('NpcPortrait', () => {
  it('keeps everyone to five colours and 24 shapes, whatever their mood', () => {
    for (const npcId of PEOPLE) {
      for (const expression of FACES) {
        const svg = show(<NpcPortrait key={npcId + expression} npcId={npcId} expression={expression} />);
        expect(colors(svg).size, `${npcId} ${expression}`).toBeLessThanOrEqual(5);
        expect(count(svg) - svg.querySelectorAll('g, title').length, `${npcId} ${expression}`).toBeLessThanOrEqual(24);
        expect(svg.querySelector('[data-face]')!.getAttribute('data-face')).toBe(expression);
      }
    }
  });

  it('gives each local their own look, the same on both phones', () => {
    const html = (id: string): string => show(<NpcPortrait key={id} npcId={id} decorative />).outerHTML;
    const locals = FOLK_IDS.flatMap((f) => TIERS.map((n) => html(`folk-${f}-${n}`)));
    expect(new Set(locals).size).toBe(FOLK_IDS.length * 4);
    expect(html('npc-fennel-bowline')).toBe(html('npc-fennel-bowline'));
  });

  it('opens the shop awning in the colour of the place', () => {
    const at = (regionId?: string): boolean => colors(show(<NpcPortrait npcId="npc-barnaby-crank" regionId={regionId} />)).has('#F0E27A');
    expect([at(), at('the-mutterings'), at('nowhere')]).toEqual([false, true, false]);
  });
});

describe('RegionBackdrop', () => {
  it('draws all ten places in four variants within 60 shapes', () => {
    for (const regionId of REGION_IDS) {
      for (const variant of ['map', 'battle', 'scene', 'camp'] as const) {
        const svg = show(<RegionBackdrop regionId={regionId} variant={variant} weather="drizzle" />);
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(count(svg), `${regionId} ${variant}`).toBeLessThanOrEqual(60 + (variant === 'battle' ? 13 : 0));
        expect(svg.querySelectorAll('[data-weather]')).toHaveLength(variant === 'battle' ? 1 : 0);
      }
    }
  });
  it('keeps weather to a dozen shapes', () => {
    for (const w of WEATHER_IDS) expect(show(<RegionBackdrop regionId="greenhush" variant="battle" weather={`weather-${w}`} />).querySelectorAll('[data-weather] *').length, w).toBeLessThanOrEqual(12);
  });
});

const islands = (tied: number): WorldMapIsland[] => REGION_IDS.map((regionId, i) => ({ regionId, state: i < tied ? 'tied' : i === tied ? 'current' : i === tied + 1 ? 'reachable' : 'far', flag: true }));
const lines = (tied: number, lit: number[] = []): WorldMapLine[] => MAIN_LINES.map((l) => ({ from: l.from, to: l.to, tied: l.index < tied, justLit: lit.includes(l.index) }));
const stars = Array.from({ length: 10 }, (_, i) => ({ name: `A star with a long name ${i}`, ...starSlot(i) }));
const nowOf = (i: number): string | null => host.querySelector(`[data-line="${MAIN_LINES[i]!.from}>${MAIN_LINES[i]!.to}"]`)!.getAttribute('data-now');

describe('WorldMap', () => {
  it('fits its budget with everything on it', () => {
    const svg = show(<WorldMap islands={islands(10)} lines={lines(9)} stars={stars} lanterns={2} onIsland={() => undefined} />);
    expect(count(svg)).toBeLessThanOrEqual(220);
    expect(svg.querySelector('path[data-bead]')).not.toBeNull();
    expect(svg.querySelector('[data-star] text')!.textContent).toBe('A star with a lon\u2026');
  });

  it('has the travelling bead only when every line and the last island are tied', () => {
    show(<WorldMap islands={islands(9)} lines={lines(9)} stars={[]} />);
    expect(all('path[data-bead]')).toHaveLength(0);
    show(<WorldMap islands={islands(10)} lines={lines(8)} stars={[]} />);
    expect(all('path[data-bead]')).toHaveLength(0);
  });

  it('lights new lines one after another, each once', () => {
    const done = vi.fn();
    const map = (lit: number[]): ReactNode => <WorldMap islands={islands(2)} lines={lines(2, lit)} stars={[]} onLitDone={done} />;
    show(map([0, 1]));
    expect([nowOf(0), nowOf(1), nowOf(2)]).toEqual(['lighting', 'slack', 'slack']);
    wait(1550);
    expect(done).not.toHaveBeenCalled();
    wait(100);
    expect(done.mock.calls).toEqual([['pebble-harbor', 'greenhush']]);
    // The caller takes the first mark off while the second one is running.
    show(map([1]));
    expect([nowOf(0), nowOf(1)]).toEqual(['tied', 'lighting']);
    wait(1650);
    expect(done).toHaveBeenCalledTimes(2);
    expect(done).toHaveBeenLastCalledWith('greenhush', 'the-mutterings');
    // It stays lit, and stays quiet, even if the caller never clears the mark.
    wait(10_000);
    expect(nowOf(1)).toBe('tied');
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('joins a lighting that is already under way, and plays an old one in full', () => {
    const done = vi.fn();
    const map = (passed: number): ReactNode => <WorldMap key={passed} islands={islands(1)} lines={lines(1, [0])} stars={[]} litClock={{ at: 5000, now: 5000 + passed }} onLitDone={done} />;
    show(map(1000));
    wait(550);
    expect(done).not.toHaveBeenCalled();
    wait(100);
    expect(done).toHaveBeenCalledTimes(1);
    show(map(60_000));
    wait(1500);
    expect(done).toHaveBeenCalledTimes(1);
    wait(150);
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('fades instead when motion is not wanted', () => {
    motion.reduced = true;
    const done = vi.fn();
    show(<WorldMap islands={islands(1)} lines={lines(1, [0])} stars={[]} onLitDone={done} />);
    expect(all('.rw-fade-slow')).toHaveLength(1);
    wait(310);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('makes every island a real control, at least 44 units across', () => {
    const tap = vi.fn();
    show(<WorldMap islands={islands(1)} lines={[]} stars={[]} onIsland={tap} />);
    const buttons = all('[role="button"]');
    expect(buttons).toHaveLength(10);
    expect(buttons.map((b) => b.getAttribute('aria-label')).slice(0, 4)).toEqual([
      'Pebble Harbor, tied, flag up', 'Greenhush, you are here', 'The Mutterings, within reach', 'Tin Whistle Cliffs, far off',
    ]);
    for (const hit of all('[data-hit]')) expect(Number(hit.getAttribute('r'))).toBeGreaterThanOrEqual(HIT_R);
    act(() => void buttons[3]!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => void buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    act(() => void buttons[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })));
    act(() => void buttons[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })));
    expect(tap.mock.calls.flat()).toEqual(['tin-whistle-cliffs', 'pebble-harbor', 'greenhush']);
    // Without a handler it is one picture.
    expect(show(<WorldMap islands={islands(1)} lines={[]} stars={[]} />).getAttribute('role')).toBe('img');
    expect(all('[role="button"]')).toHaveLength(0);
  });

  it('skips what it cannot place', () => {
    show(<WorldMap islands={[...islands(1), { regionId: 'atlantis', state: 'tied' }, { regionId: 'greenhush', state: 'far' }]} lines={[{ from: 'atlantis', to: 'greenhush', tied: true }]} stars={[]} lanterns={2} />);
    expect(all('[data-island]')).toHaveLength(10);
    expect(all('[data-line]')).toHaveLength(0);
    expect(all('[data-boat="2"]')).toHaveLength(1);
  });
});

describe('CampScene', () => {
  const place = (sel: string): string | null | undefined => host.querySelector(sel)?.getAttribute('transform');
  it('never moves the fire, the kettle or the beds', () => {
    const seen = new Set(REGION_IDS.map((r) => {
      const svg = show(<CampScene regionId={r} a={LOOK_A} b={LOOK_B} kettle="whistling" guests={PEOPLE.slice(0, 5)} me="a" />);
      expect(count(svg), r).toBeLessThanOrEqual(110 + 3 * 24);
      expect(all('[data-visitor]')).toHaveLength(3);
      return [place('[data-kettle]'), place('[data-flame]'), ...all('[data-bedroll]').map((e) => e.getAttribute('transform'))].join('|');
    }));
    expect(seen.size).toBe(1);
    expect([...seen][0]).toContain(`translate(${CAMP.kettle.join(' ')})`);
  });

  it('keeps an absent hero\'s place warm', () => {
    for (const seat of ['a', 'b'] as const) {
      show(<CampScene regionId="greenhush" a={LOOK_A} b={LOOK_B} kettle="warming" frayHolds frayHoldsSeat={seat} />);
      expect(all('[data-hero]').map((e) => e.getAttribute('data-hero'))).toEqual([seat === 'a' ? 'b' : 'a']);
      expect(all('[data-fray="holding"], [data-mug]')).toHaveLength(2);
      const beds = all('[data-bedroll="open"]');
      expect(beds).toHaveLength(2);
      expect(beds[1]!.innerHTML).toContain('#4A6FB0');
    }
  });

  it('has a rolled-up bed and a bouncy Fray before there is a second hero', () => {
    show(<CampScene regionId="greenhush" a={LOOK_A} kettle="cold" frayHolds />);
    expect(all('[data-hero]')).toHaveLength(1);
    expect(all('[data-bedroll="rolled"], [data-fray="bouncy"]')).toHaveLength(2);
    expect(all('[data-tie], [data-mug]')).toHaveLength(0);
  });

  it('builds the fire up with the kettle', () => {
    const flames = (['cold', 'warming', 'whistling'] as const).map((kettle) => {
      show(<CampScene regionId="greenhush" a={LOOK_A} kettle={kettle} />);
      return [all('[data-flame]').length, all('[data-kettle] .rw-steam').length, all('.rw-lid').length];
    });
    expect(flames).toEqual([[1, 0, 0], [2, 2, 0], [3, 1, 1]]);
  });
});

describe('MooringKnot', () => {
  it('tightens each end on its own and lights once', () => {
    const done = vi.fn();
    const at = (a: number, b: number, lit = false): SVGSVGElement => show(<MooringKnot regionId="greenhush" ends={{ a, b }} lit={lit} onLit={done} />);
    expect(at(0, 100).querySelector('[data-sag]')!.getAttribute('data-sag')).toBe('22 2');
    expect(at(-50, 900).querySelector('[data-sag]')!.getAttribute('data-sag')).toBe('22 2');
    at(100, 100, true);
    wait(650);
    expect(done).not.toHaveBeenCalled();
    wait(100);
    at(100, 99, true);
    wait(5000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(all('[data-lit]')).toHaveLength(1);
  });
});

describe('RopewalkScene', () => {
  it('shows levels, pips and a mug for everyone', () => {
    const tap = vi.fn();
    const visit = vi.fn();
    const svg = show(<RopewalkScene stations={{ workbench: 2, galley: 99, hearth: -4, attic: 3 }} guests={['dabble', 'dabble', ...PEOPLE.slice(0, 6)]} onStation={tap} onGuest={visit} highlight="galley" />);
    expect(count(svg)).toBeLessThanOrEqual(260);
    const level = (id: string): string | null => svg.querySelector(`[data-station="${id}"]`)!.getAttribute('aria-label');
    expect(['workbench', 'galley', 'hearth', 'bunkroom'].map(level)).toEqual(['Workbench, level 2', 'Galley, level 5', 'Hearth, level 1', 'Bunkroom, level 1']);
    expect(all('[data-station]')).toHaveLength(6);
    expect(all('[data-visitor]')).toHaveLength(4);
    expect(all('[data-mugs="6"]')).toHaveLength(1);
    expect(all('[data-highlight]')).toHaveLength(1);
    act(() => void svg.querySelector('[data-station="hearth"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    act(() => void svg.querySelector('[data-visitor="dabble"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(tap.mock.calls).toEqual([['hearth']]);
    expect(visit.mock.calls).toEqual([['dabble']]);
  });
  it('stays inside its budget at every level', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const svg = show(<RopewalkScene stations={Object.fromEntries(STATION_IDS.map((s) => [s, n]))} guests={PEOPLE.slice(0, 4)} onStation={() => undefined} onGuest={() => undefined} />);
      expect(count(svg) - svg.querySelectorAll('g, title').length).toBeLessThanOrEqual(260);
    }
  });
});

describe('every component', () => {
  const everything = (still = false): ReactNode => (
    <>
      <LooseEnd defId="d" family="squalls" tier={2} mood="wary" marks={['lit']} name="Cold Snap" still={still} />
      <SnarlFigure snarlId="overgrowth" phase={1} knots={[{ need: 'any', untied: false }]} staggered still={still} />
      <SnarlCenter snarlId="center-true-words" still={still} />
      <NpcPortrait npcId="folk-gull-3" expression="moved" still={still} />
      <NpcPortrait npcId="fray" expression="huffy" still={still} />
      <RegionBackdrop regionId="greenhush" variant="battle" weather="fog" title={describeBackdrop({ regionId: 'greenhush', weather: 'fog' })} still={still} />
      <WorldMap islands={islands(4)} lines={lines(4)} stars={stars.slice(0, 4)} still={still} />
      <CampScene regionId="winterline" a={LOOK_A} b={LOOK_B} kettle="whistling" guests={['dabble']} aName="Wren" still={still} />
      <FrayMascot mood="proud" still={still} />
      <RopewalkScene stations={{ hearth: 2 }} guests={['dabble']} highlight="hearth" still={still} />
      <MooringKnot regionId="greenhush" ends={{ a: 10, b: 90 }} still={still} />
    </>
  );
  const roots = (): Element[] => all('svg.rw').filter((s) => !s.parentElement?.closest('svg'));

  it('says what its describe function says', () => {
    show(everything());
    const names = roots().map((s) => s.getAttribute('aria-label'));
    expect([names[0], names[1], names[3], names[4], names[5], names[6], names[7], names[8], names[9]]).toEqual([
      describeLooseEnd({ family: 'squalls', mood: 'wary', marks: ['lit'], name: 'Cold Snap' }),
      describeSnarl({ snarlId: 'overgrowth', knots: [{ need: 'any', untied: false }], staggered: true }),
      describeNpc({ npcId: 'folk-gull-3', expression: 'moved' }), describeNpc({ npcId: 'fray', expression: 'huffy' }),
      describeBackdrop({ regionId: 'greenhush', weather: 'fog' }), describeWorldMap({ islands: islands(4), lines: lines(4), stars: stars.slice(0, 4) }),
      describeCamp({ regionId: 'winterline', kettle: 'whistling', guests: ['dabble'], aName: 'Wren', hasB: true }), describeFray('proud'),
      describeRopewalk({ stations: { hearth: 2 }, guests: ['dabble'] }),
    ]);
    for (const s of roots()) {
      expect(s.getAttribute('role')).toBe('img');
      expect(s.querySelector('title')!.textContent).toBe(s.getAttribute('aria-label'));
    }
  });

  it('takes a title of its own, or steps back', () => {
    expect(show(<FrayMascot mood="proud" title="Hello" />).getAttribute('aria-label')).toBe('Hello');
    const quiet = show(<FrayMascot mood="proud" decorative title="Hello" />);
    expect([quiet.getAttribute('aria-hidden'), quiet.getAttribute('role'), quiet.querySelector('title')]).toEqual(['true', null, null]);
  });

  it('never repeats an element id, even twice on a page', () => {
    show(<>{everything()}{everything()}</>);
    const ids = all('[id]').map((e) => e.id);
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses flat shapes only', () => {
    show(everything());
    expect(all('filter, mask, linearGradient, radialGradient, image, foreignObject')).toHaveLength(0);
  });

  it('runs no loop when held still or when motion is not wanted', () => {
    show(everything(true));
    expect(all('.rw-live')).toHaveLength(0);
    motion.reduced = true;
    show(<div>{everything()}</div>);
    expect(all('.rw-live')).toHaveLength(0);
    motion.reduced = false;
    show(everything());
    expect(all('.rw-live').length).toBe(11);
    // That works because every animation in the stylesheet asks for .rw-live: see art.test.ts.
  });

  it('keeps a whole untangling light: under 400 elements and at most 24 loops', () => {
    const css = readFileSync('src/kits/rpg-art-world/world.css', 'utf8');
    const loops = [...css.matchAll(/^\.rw-live (\.[\w-]+) \{[^}]*infinite/gm)].map((m) => m[1]!);
    expect(loops.length).toBeGreaterThan(15);
    const cost = (weather: string, figures: ReactNode): [number, number] => {
      show(<div><RegionBackdrop regionId="greenhush" variant="battle" weather={weather} />{figures}</div>);
      return [roots().reduce((n, s) => n + count(s), 0), all(loops.join(',')).length];
    };
    const ends = (mood: LooseEndMood): ReactNode => ['ravels', 'squalls', 'dawdles', 'tin-things'].map((f) => <LooseEnd key={f + mood} defId={f} family={f} tier={2} mood={mood} marks={MARKS} />);
    for (const [name, figures] of [
      ['tangled', ends('tangled')], ['wary', ends('wary')], ['winding-up', ends('winding-up')], ['settled', ends('settled')],
      ...[...SNARL_IDS, 'nothing'].flatMap((id) => [0, 3].flatMap((windUpIn) => [false, true].map((staggered) =>
        [`${id} ${windUpIn} ${staggered}`, <SnarlFigure key={id} snarlId={id} phase={0} knots={[]} windUpIn={windUpIn} staggered={staggered} />] as const))),
    ] as const) {
      for (const weather of WEATHER_IDS) {
        const [elements, running] = cost(weather, figures);
        expect(elements, `${name}, ${weather}`).toBeLessThan(400);
        expect(running, `${name}, ${weather}`).toBeLessThanOrEqual(24);
      }
    }
  });

  it('tells every state apart without motion', () => {
    motion.reduced = true;
    const distinct = (nodes: ReactNode[]): number => new Set(nodes.map((n) => show(<div>{n}</div>).innerHTML.replace(/<title>.*?<\/title>/g, ''))).size;
    // 'settling' is left out: it fades straight to the settled pose.
    expect(distinct(MOODS.filter((m) => m !== 'settling').map((mood) => <LooseEnd key={mood} defId="d" family="murmurs" tier={1} mood={mood} />))).toBe(4);
    expect(distinct((['bouncy', 'holding', 'tangled', 'proud', 'asleep'] satisfies FrayMood[]).map((mood) => <FrayMascot key={mood} mood={mood} />))).toBe(5);
    expect(distinct(FACES.map((f) => <NpcPortrait key={f} npcId="dabble" expression={f} />))).toBe(4);
    expect(distinct((['cold', 'warming', 'whistling'] as const).map((k) => <CampScene key={k} regionId="greenhush" a={LOOK_A} kettle={k} />))).toBe(3);
    expect(distinct((['far', 'reachable', 'current', 'tied'] as const).map((state) => <WorldMap key={state} islands={[{ regionId: 'greenhush', state }]} lines={[]} stars={[]} />))).toBe(4);
  });

  it('draws a fallback for anything it does not know, and clamps the rest', () => {
    const odd = Number.NaN;
    show(
      <>
        <LooseEnd defId="q1" family="q1" art="le-q1" tier={odd as 1} mood={'dancing' as LooseEndMood} tangle={odd} size={odd} />
        <LooseEnd defId="q2" family="ravels" tier={9 as 1} mood="tangled" tangle={-3} size={2} />
        <SnarlFigure snarlId="q3" phase={odd} knots={[]} windUpIn={odd} />
        <SnarlCenter snarlId="center-q" />
        <NpcPortrait npcId="q4" expression={'odd' as NpcExpression} />
        <RegionBackdrop regionId="q5" variant="battle" weather="hail" />
        <WorldMap islands={[]} lines={[]} stars={[{ name: '', x: -90, y: 900 }]} />
        <CampScene regionId="q5" a={LOOK_A} kettle={'boiling' as 'cold'} guests={['q6']} />
        <FrayMascot mood={'odd' as FrayMood} />
        <RopewalkScene stations={{}} guests={[]} highlight="q7" />
        <MooringKnot regionId="q5" ends={{ a: odd, b: odd }} />
      </>,
    );
    expect(host.innerHTML).not.toMatch(/NaN|undefined/);
    expect(roots()).toHaveLength(11);
    expect(roots()[0]!.getAttribute('width')).toBe('16');
    // Each unknown id is mentioned once, to developers only.
    expect(noise.filter((n) => n.includes('[rpg-art-world]')).length).toBe(noise.length);
    expect(new Set(noise).size).toBe(noise.length);
    noise.length = 0;
    for (const id of WORLD_ART_PLANNED) show(<><NpcPortrait npcId={id} /><SnarlFigure snarlId={id} phase={0} knots={[]} /></>);
    expect(noise.filter((n) => !n.includes('[rpg-art-world]'))).toEqual([]);
  });
});

describe('WorldArtGallery', () => {
  const open = (state: object): void => {
    window.history.replaceState(null, '', `?state=${encodeURIComponent(JSON.stringify(state))}`);
    act(() => root.render(<div key={JSON.stringify(state)}><WorldArtGallery /></div>));
  };
  it('shows every id in every state without a word on the console', () => {
    for (const mood of MOODS) open({ view: 'Ends', mood });
    for (const [phase, staggered] of [[0, false], [1, true], [2, false]] as const) open({ view: 'Snarls', phase, staggered });
    open({ view: 'Snarls', settled: true });
    open({ view: 'Cast' });
    for (const face of FACES) open({ view: 'Locals', face });
    for (const variant of ['map', 'battle', 'scene', 'camp']) open({ view: 'Places', variant });
    for (const weather of WEATHER_IDS) open({ view: 'Places', weather });
    for (const tied of [0, 3, 10]) open({ view: 'Map', tied });
    for (const away of ['none', 'a', 'b']) open({ view: 'Camp', away });
    for (const level of [1, 2, 3, 4, 5]) open({ view: 'Ropewalk', level });
    for (const view of ['Mooring', 'Fray', 'Pair', 'Fields']) open({ view });
    expect(all('main')).toHaveLength(1);
    // The deliberate unknowns, a family, a Snarl and a person, are mentioned to developers.
    expect(noise.filter((n) => !/ravels-of-old|nobody/.test(n))).toEqual([]);
  });
});
