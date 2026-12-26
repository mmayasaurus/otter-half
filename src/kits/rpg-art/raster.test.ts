// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLook, withPalette } from './look';
import { shapeBoxes, union } from './dev/measure';
import { gearIds } from './gear-index';
import { KIN, withKin } from './look';
import { artKey, FIGURE_BOX, heroBitmap, heroSvgString, heroThumbUrl, Lru } from './raster';
import { composeHero } from './rig/compose';

const look = normalizeLook(null);
const custom = (i: number) => ({ ...look, palette: { ...look.palette, main: `#${(0x400000 + i).toString(16).toUpperCase()}` } });

describe('Lru', () => {
  it('drops the one not used for longest', () => {
    const lru = new Lru<number>(2);
    lru.set('a', 1); lru.set('b', 2);
    expect(lru.get('a')).toBe(1);
    lru.set('c', 3);
    expect([lru.get('b'), lru.get('a'), lru.get('c'), lru.size]).toEqual([undefined, 1, 3, 2]);
  });
});

describe('strings', () => {
  it('writes a standalone, well-formed, still picture', () => {
    for (const o of [{}, { crop: 'portrait' as const }, { pose: 'frazzled' as const, px: 200 }]) {
      const svg = heroSvgString(look, ['gear-oar-tarred', 'gear-scarf-coral'], o);
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(doc.querySelector('parsererror')).toBeNull();
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+"/);
      expect(svg).not.toMatch(/rpga-anim|class=|var\(--oh-(?!shadow-rgb, )/);
    }
  });
  it('leaves room for every figure, tall ears, hats and long tools included', () => {
    const [x, y, side] = FIGURE_BOX.split(' ').map(Number) as [number, number, number];
    const half = 0.7;   // half an outline
    expect(heroSvgString(look, [])).toContain(`viewBox="${FIGURE_BOX}"`);
    for (const kin of KIN.filter((k) => k.available)) for (const ears of kin.ears) for (const tail of kin.tails) for (const id of ['', ...gearIds()]) {
      const root = composeHero({ look: { ...withKin(look, kin.id), ears, tail }, gearArt: [id], uid: 'b', animate: false });
      const b = union(shapeBoxes(root).filter((s) => !String(s.node.attrs.fill).startsWith('url(')).map((s) => s.box));
      const spare = Math.min(b.x0 - x, b.y0 - y, x + side - b.x1, y + side - b.y1) - half;
      if (spare < 0) throw new Error(`${ears} ${tail} ${id} is cut off by ${-spare}`);
    }
  }, 60_000);
  it('keys on the whole look and the gear', () => {
    const keys = [artKey(look, []), artKey(look, ['gear-oar-plain']), artKey(withPalette(look, 'kelp'), []), artKey({ ...look, face: 'otter-soft' }, [])];
    expect(new Set(keys).size).toBe(4);
    expect(artKey({ ...look }, [])).toBe(keys[0]);
  });
  it('makes an image address once', () => {
    const url = heroThumbUrl(look, []);
    expect(url).toMatch(/^data:image\/svg\+xml;utf8,%3Csvg/);
    expect(heroThumbUrl({ ...look }, [])).toBe(url);
  });
});

describe('heroBitmap', () => {
  const decode = vi.fn<() => Promise<void>>();
  const close = vi.fn();
  beforeEach(() => {
    decode.mockReset().mockResolvedValue(undefined);
    close.mockReset();
    vi.stubGlobal('devicePixelRatio', 2);
    vi.stubGlobal('Image', class { src = ''; decode = decode; });
    vi.stubGlobal('OffscreenCanvas', class { constructor(public width: number, public height: number) {} getContext() { return { drawImage: vi.fn() }; } });
    vi.stubGlobal('createImageBitmap', (c: { width: number; height: number }) => Promise.resolve({ width: c.width, height: c.height, close }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders at the density of the screen, once per figure and size', async () => {
    const first = heroBitmap(custom(1), ['gear-oar-plain'], 40.3);
    expect(heroBitmap(custom(1), ['gear-oar-plain'], 40.3)).toBe(first);
    expect((await first).width).toBe(81);
    expect(decode).toHaveBeenCalledTimes(1);
    vi.stubGlobal('devicePixelRatio', 4);
    expect((await heroBitmap(custom(1), ['gear-oar-plain'], 40)).width).toBe(120);
  });
  it('forgets a picture that could not be decoded, so the next call tries again', async () => {
    decode.mockRejectedValueOnce(new Error('no'));
    await expect(heroBitmap(custom(2), [], 40)).rejects.toThrow('no');
    await expect(heroBitmap(custom(2), [], 40)).resolves.toMatchObject({ width: 80 });
  });
  it('forgets the oldest beyond 48, and never closes one a caller may still draw', async () => {
    const all = await Promise.all(Array.from({ length: 60 }, (_, i) => heroBitmap(custom(10 + i), [], 40)));
    expect(all.every((b) => b.width === 80)).toBe(true);
    expect(close).not.toHaveBeenCalled();
    expect(await heroBitmap(custom(69), [], 40)).toBe(all[59]);
    expect(await heroBitmap(custom(10), [], 40)).not.toBe(all[0]);
  });
});
