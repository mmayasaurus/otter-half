// @vitest-environment happy-dom
// Sprite cache behaviour, drawing contracts and components. The canvas is a recording stand-in: looks are
// judged by eye in the gallery, numbers are judged here.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOT_OTTER_COLORS, CalmEffectsRow, PackedBoardPreview, SEA_TOKENS, SeaTokenIcon, ShapeIcon, clearSpriteCache, drawArcadeOtter,
  drawBoardFrame, drawPlankCell, drawSandCell, drawToken, drawWater, fitBoard, packCells, setCalmEffects, shapeAt, tokenSet,
  useScorePops,
} from './index';
import { swatchColor } from './components/PackedBoardPreview';
import { FRAME_COLORS, GHOST_EDGES, PLANK_RIMS, PLANK_TONES, parseHex } from './palette';
import { getSprite, spriteCacheSize } from './sprites';

type Call = [string, ...unknown[]];
/** Every fill and stroke painted into a sprite, in order. */
const inked: Call[] = [];
function fakeContext(scale = 2, calls: Call[] = []) {
  const props: Record<string, unknown> = { globalAlpha: 1 };
  const ctx = new Proxy(props, {
    get(target, key: string) {
      if (key === 'calls') return calls;
      if (key in target) return target[key];
      if (key === 'getTransform') return () => ({ a: scale, b: 0 });
      if (key.startsWith('create')) return () => ({ addColorStop() {} });
      return (...args: unknown[]) => void calls.push([key, ...args, ...(key === 'fillRect' ? [target.fillStyle] : key === 'stroke' ? [target.strokeStyle] : [])]);
    },
    set(target, key: string, value) {
      target[key] = value;
      return true;
    },
  });
  return ctx as unknown as CanvasRenderingContext2D & { calls: Call[] };
}

let created = 0;
let host: HTMLDivElement;
let root: Root;
const contexts = new WeakMap<object, ReturnType<typeof fakeContext>>();

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubGlobal('OffscreenCanvas', class {
    constructor(public width: number, public height: number) { created++; }
    getContext() { return fakeContext(2, inked); }
  });
  vi.stubGlobal('Path2D', class {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    if (!contexts.has(this)) contexts.set(this, fakeContext(1));
    return contexts.get(this)! as never;
  });
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
beforeEach(() => {
  clearSpriteCache();
  created = 0;
  inked.length = 0;
  setCalmEffects(false);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

describe('sprites', () => {
  it('creates nothing new after the first of 300 identical frames', () => {
    const ctx = fakeContext();
    const frame = () => {
      for (let i = 0; i < 112; i++) drawPlankCell(ctx, i, 0, 41, PLANK_TONES[i % 7]!, { wet: i > 80 });
      for (let i = 0; i < 56; i++) drawToken(ctx, tokenSet(6)[i % 6]!, i, 0, 44);
      drawBoardFrame(ctx, fitBoard({ cols: 8, rows: 14 }, { w: 390, h: 600 }));
    };
    frame();
    const [first, size] = [created, spriteCacheSize()];
    for (let i = 1; i < 300; i++) frame();
    expect(created).toBe(first);
    expect(spriteCacheSize()).toBe(size);
  });

  it('never holds more than 200 sprites, frees what it evicts, and keeps what is in use', () => {
    const hot = getSprite('hot', 16, 16, () => undefined);
    const old = getSprite('old', 16, 16, () => undefined);
    for (let i = 0; i < 500; i++) {
      getSprite(`k${i}`, 16, 16, () => undefined);
      getSprite('hot', 16, 16, () => undefined);
      expect(spriteCacheSize()).toBeLessThanOrEqual(200);
    }
    expect([old.width, old.height]).toEqual([0, 0]);
    expect(hot.width).toBe(16);
  });

  it('keeps at most four board frames', () => {
    const ctx = fakeContext();
    for (let h = 300; h < 700; h += 20) drawBoardFrame(ctx, fitBoard({ cols: 8, rows: 14 }, { w: 390, h }));
    expect(spriteCacheSize()).toBe(4);
  });

  it('starts new sprites when the theme changes', () => {
    const ctx = fakeContext();
    drawSandCell(ctx, 0, 0, 40, 'covered');
    document.documentElement.dataset.theme = 'dark';
    drawSandCell(ctx, 0, 0, 40, 'covered');
    delete document.documentElement.dataset.theme;
    expect(created).toBe(2);
  });

  it('outlines a ghost plank in the solid edge colour of the theme, wet or dry', () => {
    const ctx = fakeContext();
    for (const [applied, theme] of [['light', 'day'], ['dark', 'night']] as const) {
      document.documentElement.dataset.theme = applied;
      for (const wet of [false, true]) {
        inked.length = 0;
        drawPlankCell(ctx, 0, 0, 40, 'pearl', { ghost: true, wet });
        expect(inked.filter((c) => c[0] === 'stroke')).toEqual([['stroke', GHOST_EDGES[theme].pearl]]);
      }
    }
    delete document.documentElement.dataset.theme;
  });

  it('rims the planks that match the board of the theme, and shares one sprite for the others', () => {
    const ctx = fakeContext();
    for (const [applied, theme] of [['light', 'day'], ['dark', 'night']] as const) {
      document.documentElement.dataset.theme = applied;
      for (const tone of ['pale', 'pearl', 'tar', 'russet'] as const) {
        inked.length = 0;
        drawPlankCell(ctx, 0, 0, 40, tone);
        const rims = Object.values({ ...PLANK_RIMS.day, ...PLANK_RIMS.night }) as unknown[];
        const drawn = inked.filter((c) => c[0] === 'stroke' && rims.includes(c[1])).map((c) => c[1]);
        expect(drawn, `${tone} by ${theme}`).toEqual(PLANK_RIMS[theme][tone] ? [PLANK_RIMS[theme][tone]] : []);
      }
      drawPlankCell(ctx, 0, 0, 40, 'honey');
    }
    delete document.documentElement.dataset.theme;
    expect(created).toBe(4 * 2 + 1);
  });

  it('restores the alpha it borrows', () => {
    const ctx = fakeContext();
    ctx.globalAlpha = 0.5;
    drawToken(ctx, 'teal', 0, 0, 40, { alpha: 0.4 });
    drawPlankCell(ctx, 0, 0, 40, 'tar', { alpha: 0 });
    expect(ctx.globalAlpha).toBe(0.5);
    expect(ctx.calls.filter((c) => c[0] === 'drawImage')).toHaveLength(1);
  });

  it('draws the otter centred, and flips and rotates at blit time without new sprites', () => {
    const ctx = fakeContext();
    drawArcadeOtter(ctx, 60, 300, 72, 'dive', BOT_OTTER_COLORS);
    expect(ctx.calls.at(-1)!.slice(2)).toEqual([24, 264, 72, 72]);
    drawArcadeOtter(ctx, 60, 300, 72, 'dive', BOT_OTTER_COLORS, { flip: true, rotation: 1, frame: 1, breath: 1 });
    expect(created).toBe(1);
    expect(ctx.calls.map((c) => c[0]).slice(1)).toEqual(['save', 'translate', 'rotate', 'scale', 'drawImage', 'restore']);
  });
});

describe('drawWater', () => {
  const frameAt = (time: number) => {
    const ctx = fakeContext();
    drawWater(ctx, { x: 0, y: 0, w: 200, h: 60 }, time);
    return JSON.stringify(ctx.calls);
  };
  it('moves, and holds still under calm effects', () => {
    expect(frameAt(0)).not.toBe(frameAt(900));
    const still = frameAt(0);
    setCalmEffects(true);
    expect([frameAt(0), frameAt(900), frameAt(123456)]).toEqual([still, still, still]);
  });
  it('makes one gradient per context and theme, however the water rises', () => {
    const ctx = fakeContext();
    const make = vi.fn(() => ({ addColorStop() {} }));
    (ctx as unknown as { createLinearGradient: unknown }).createLinearGradient = make;
    for (let i = 0; i < 60; i++) drawWater(ctx, { x: 0, y: 300 - i, w: 200, h: 40 + i }, i * 16);
    expect(make).toHaveBeenCalledTimes(1);
    document.documentElement.dataset.theme = 'dark';
    drawWater(ctx, { x: 0, y: 200, w: 200, h: 90 }, 0);
    drawWater(ctx, { x: 0, y: 190, w: 200, h: 99 }, 16);
    delete document.documentElement.dataset.theme;
    expect(make).toHaveBeenCalledTimes(2);
  });
});

describe('components', () => {
  it('SeaTokenIcon shows the canvas glyph with a label, or hides itself', () => {
    act(() => root.render(<><SeaTokenIcon id="teal" /><SeaTokenIcon id="sun" label="" style="flat" /></>));
    const [teal, sun] = host.querySelectorAll('svg');
    expect(teal!.getAttribute('role')).toBe('img');
    expect(teal!.getAttribute('aria-label')).toBe('Teal wave');
    expect(teal!.innerHTML).toContain(SEA_TOKENS.teal.glyphPath);
    expect(sun!.getAttribute('aria-hidden')).toBe('true');
    expect(sun!.hasAttribute('role')).toBe(false);
  });

  it('ShapeIcon draws one square per cell and dims', () => {
    act(() => root.render(<ShapeIcon shape={shapeAt('tee', 1)} cell={12} dim />));
    const svg = host.querySelector('svg')!;
    expect(svg.querySelectorAll('rect')).toHaveLength(4);
    expect([svg.getAttribute('width'), svg.getAttribute('height'), svg.getAttribute('aria-label')]).toEqual(['24', '36', 'Tee']);
    expect(svg.style.opacity).toBe('0.35');
  });

  it('PackedBoardPreview draws the board, and an empty one for a corrupt string', () => {
    const palette = [null, { plank: 'honey' }, { token: 'teal' }, '#888'] as const;
    const size = { cols: 7, rows: 9 };
    const cells = Array.from({ length: 63 }, (_, i) => (i < 5 ? i : 0)); // value 4 is beyond the palette
    act(() => root.render(<PackedBoardPreview packed={packCells(cells, 3)} bits={3} size={size} palette={palette} label="Deck" />));
    const canvas = host.querySelector('canvas')!;
    const rects = () => contexts.get(canvas)!.calls.filter((c) => c[0] === 'fillRect');
    expect(canvas.getAttribute('aria-label')).toBe('Deck');
    expect(canvas.style.height).toBe('117px');
    expect(rects().slice(1)).toEqual([
      ['fillRect', 15.5, 0.5, 12, 12, '#D9A441'], ['fillRect', 28.5, 0.5, 12, 12, '#0C9399'], ['fillRect', 41.5, 0.5, 12, 12, '#888'],
    ]);
    const before = rects().length;
    act(() => root.render(<PackedBoardPreview packed="?!" bits={3} size={size} palette={palette} label="Deck" />));
    expect(rects().length).toBe(before + 1); // only the background
  });

  it('gives every plank tone a preview colour that differs from the empty board', () => {
    for (const theme of ['day', 'night'] as const) {
      const empty = parseHex(FRAME_COLORS[theme].sand)!;
      for (const plank of PLANK_TONES) {
        const cell = parseHex(swatchColor({ plank }, theme)!)!;
        expect(Math.hypot(...cell.map((v, i) => v - empty[i]!)), `${plank} by ${theme}`).toBeGreaterThan(30);
      }
    }
  });

  it('useScorePops formats, caps, animates calmly and cleans up', () => {
    vi.useFakeTimers();
    const animate = vi.fn((_frames: Keyframe[], _options: KeyframeAnimationOptions) => ({ cancel() {} }));
    (HTMLElement.prototype as { animate?: unknown }).animate = animate;
    let api!: ReturnType<typeof useScorePops>;
    const Field = () => { api = useScorePops(2); return <div>{api.layer}</div>; };
    act(() => root.render(<Field />));
    act(() => { api.pop(1, 2, 1300, 3); api.pop(3, 4, 'Lash!'); api.pop(5, 6, 40); });
    const texts = () => [...host.querySelectorAll('[data-score-pop]')].map((el) => el.textContent);
    expect(texts()).toEqual(['Lash!', '+40']);
    act(() => { api.pop(0, 0, 1300, 3); });
    expect(texts()).toEqual(['+40', `+${(1300).toLocaleString()}\u00d73`]);
    expect(JSON.stringify(animate.mock.lastCall![0])).toContain('translateY(-36px)');
    act(() => { vi.advanceTimersByTime(700); });
    expect(texts()).toEqual([]);
    act(() => setCalmEffects(true));
    act(() => { api.pop(0, 0, 5, 6); });
    expect(JSON.stringify(animate.mock.lastCall![0])).not.toContain('transform');
    act(() => { vi.advanceTimersByTime(500); });
    expect(texts()).toEqual([]);
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it('CalmEffectsRow is a labelled switch bound to this phone', async () => {
    await act(async () => { root.render(<CalmEffectsRow />); await import('./components/CalmEffectsSwitch'); });
    const button = host.querySelector('[role="switch"]') as HTMLButtonElement;
    expect(button.textContent).toContain('Calm effects');
    expect(button.getAttribute('aria-checked')).toBe('false');
    act(() => button.click());
    expect(button.getAttribute('aria-checked')).toBe('true');
  });
});
