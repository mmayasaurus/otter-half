// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '../destinations';
import { NEIGHBOURS } from '../neighbours';
import { DestinationArt } from './DestinationArt';
import { NeighbourArt } from './NeighbourArt';
import { DiscoveryGlyph, MoonGlyph, litPath } from './glyphs';
import { PORTRAITS } from './portraits';

// hundreds of drawings, on a machine that may be busy
vi.setConfig({ testTimeout: 30_000 });

const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('@/core/fx', async (original) => ({ ...(await original<typeof import('@/core/fx')>()), useReducedMotion: () => motion.reduced }));
afterEach(() => { motion.reduced = false; });

const sound = (html: string): void => { expect(html).not.toMatch(/NaN|undefined|Infinity/); };
const esc = (s: string): string => s.replaceAll('&', '&amp;').replaceAll("'", '&#x27;').replaceAll('"', '&quot;');

describe('DestinationArt', () => {
  it.each(DESTINATIONS.map((d) => [d.name, d] as const))('draws %s in every variant, tide and hour, with a name', (_, d) => {
    for (const variant of ['scene', 'postcard', 'thumb'] as const) {
      for (const timeOfDay of ['dawn', 'day', 'dusk', 'night'] as const) {
        const html = renderToStaticMarkup(<DestinationArt id={d.id} width={180} height={120} variant={variant} timeOfDay={timeOfDay} />);
        sound(html);
        expect(html).toContain('role="img"');
        expect(html).toContain(`aria-label="${esc(d.alt)}"`);
      }
    }
    const byTide = (['low', 'mid', 'high'] as const).map((tide) => renderToStaticMarkup(<DestinationArt id={d.id} width={360} height={240} tide={tide} />));
    byTide.forEach(sound);
    expect(new Set(byTide).size).toBe(3);
  });

  it('is the same picture every time, and hides an unknown place without naming it', () => {
    const once = (): string => renderToStaticMarkup(<DestinationArt id="glimmer-bight" width={360} height={240} />);
    expect(once()).toBe(once());
    const mist = renderToStaticMarkup(<DestinationArt id="hush-grotto" width={360} height={240} dimmed />);
    expect(mist).not.toContain(esc(DESTINATIONS.find((d) => d.id === 'hush-grotto')!.alt));
    expect(mist).toContain('data-still');
  });

  it('puts visitors in front of the water and under the edge shading', () => {
    const html = renderToStaticMarkup(<DestinationArt id="cove-edge" width={360} height={240} label="Maple at sea"><circle id="visitor" r="4" /></DestinationArt>);
    expect(html).toContain('aria-label="Maple at sea"');
    expect(html.indexOf('visitor')).toBeGreaterThan(html.lastIndexOf('pwk-drift'));
    expect(html.indexOf('visitor')).toBeLessThan(html.lastIndexOf('-edge)'));
  });

  it('holds still under reduced motion, when asked, and as a thumbnail', () => {
    const at = (p: object): string => renderToStaticMarkup(<DestinationArt id="tall-green" width={90} height={60} {...p} />);
    expect(at({})).not.toContain('data-still');
    expect(at({ animate: false })).toContain('data-still');
    expect(at({ variant: 'thumb' })).toContain('data-still');
    motion.reduced = true;
    expect(at({})).toContain('data-still');
  });
});

describe('NeighbourArt', () => {
  it('draws everybody in every pose, with a name', () => {
    expect(Object.keys(PORTRAITS).sort()).toEqual(NEIGHBOURS.map((n) => n.id).sort());
    for (const n of NEIGHBOURS) {
      const poses = (['idle', 'wave', 'gift'] as const).map((pose) => renderToStaticMarkup(<NeighbourArt id={n.id} pose={pose} />));
      poses.forEach(sound);
      for (const html of poses) expect(html).toContain(`aria-label="${esc(n.alt)}"`);
      expect(poses[1]).toContain('pwk-wave');
      expect(poses[2]).toContain('pwk-sparkle');
      expect(new Set(poses).size).toBe(3);
    }
    expect(() => renderToStaticMarkup(<NeighbourArt id="nobody" />)).toThrow(/nobody/);
  });

  it('waves with a raised limb when nothing may move', () => {
    motion.reduced = true;
    const html = renderToStaticMarkup(<NeighbourArt id="bramble" pose="wave" />);
    expect(html).toContain('data-still');
    expect(html).toContain('transform="rotate(-15)"');
    expect(html).toContain('transform-origin:80px 70px');
  });
});

describe('glyphs', () => {
  it('draws the moon the right way round', () => {
    const html = (f: number): string => renderToStaticMarkup(<MoonGlyph fraction={f} />);
    for (let i = 0; i <= 40; i++) sound(html(i / 40));
    expect(html(0.5)).toContain('aria-label="Full moon, fully lit"');
    sound(html(Number.NaN));
    // first quarter: right half lit; last quarter: left half
    expect(litPath(0.25, 10)).toMatch(/^M0 -10A10 10 0 0 1 0 10A0 10 /);
    expect(litPath(0.75, 10)).toMatch(/^M0 -10A10 10 0 0 0 0 10A0 10 /);
    // a thin waxing crescent comes back along the lit side, a gibbous one round the far side
    expect(litPath(0.1, 10)).toMatch(/0 0 0 0 -10Z$/);
    expect(litPath(0.4, 10)).toMatch(/0 0 1 0 -10Z$/);
  });

  it('draws every kind of discovery', () => {
    for (const kind of ['creature', 'object', 'place', 'weather', 'sound'] as const) {
      for (const d of DESTINATIONS) {
        const html = renderToStaticMarkup(<DiscoveryGlyph kind={kind} destinationId={d.id} fresh />);
        sound(html);
        expect(html).toContain('pwk-shimmer');
        expect(html).toContain(`at ${esc(d.inText)}"`);
      }
    }
    motion.reduced = true;
    expect(renderToStaticMarkup(<DiscoveryGlyph kind="sound" destinationId="old-pilings" fresh />)).not.toContain('pwk-shimmer');
  });
});
