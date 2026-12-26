// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeLook, withPalette } from './look';
import { artKey, heroBitmap, heroSvgString, heroThumbUrl, Lru } from './raster';

const look = normalizeLook(null);
const custom = (i: number) => ({ ...look, palette: { ...look.palette, main: `#${(0x400000 + i).toString(16).toUpperCase()}` } });

describe('Lru', () => {
  it('drops the one not used for longest', () => {
    const gone: number[] = [];
    const lru = new Lru<number>(2, (v) => gone.push(v));
    lru.set('a', 1); lru.set('b', 2);
    expect(lru.get('a')).toBe(1);
    lru.set('c', 3);
    expect([gone, lru.get('b'), lru.get('a'), lru.size]).toEqual([[2], undefined, 1, 2]);
  });
});

describe('strings', () => {
  it('writes a standalone, well-formed, still picture', () => {
    for (const o of [{}, { crop: 'portrait' as const }, { pose: 'frazzled' as const, px: 200 }]) {
      const svg = heroSvgString(look, ['gear-lantern-pole-brass', 'gear-scarf-coral'], o);
      const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(doc.querySelector('parsererror')).toBeNull();
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="\d+" height="\d+"/);
      expect(svg).not.toMatch(/rpga-anim|class=|var\(--oh-(?!shadow-rgb, )/);
    }
  });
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
  it('frees the oldest bitmaps beyond 48', async () => {
    for (let i = 10; i < 70; i++) await heroBitmap(custom(i), [], 40);
    await Promise.resolve();
    expect(close.mock.calls.length).toBeGreaterThanOrEqual(12);
  });
});
