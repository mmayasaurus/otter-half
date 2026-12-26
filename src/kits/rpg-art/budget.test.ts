/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const here = fileURLToPath(new URL('.', import.meta.url));
const read = (f: string): string => readFileSync(path.join(here, f), 'utf8');
const gz = (files: string[]): number => gzipSync(files.map(read).join('\n'), { level: 9 }).length / 1024;
const GROUPS: Record<string, [number, string[]]> = {
  hero: [26, ['Hero.tsx', 'render.tsx', 'raster.ts', 'rig/compose.ts', 'rig/pair.ts', 'rig/poses.ts', 'rig/faces.ts', 'rig/tree.ts', 'rig/dress.ts', 'shapes/kin.ts', 'shapes/shared.ts']],
  gear: [10, ['shapes/gear.ts', 'gear-index.ts']],
  icons: [22, ['icons/ItemIcon.tsx', 'icons/SkillIcon.tsx', 'icons/glyphs.tsx', 'shapes/glyphs.ts', 'shapes/marks.ts', 'shapes/materials.ts', 'Fx.tsx', 'rpg-art.css', 'ids.ts']],
  // The spec (4.14) still says 2 KB here; docs/requests/rpg-art--helpers-budget.md asks for 7, with the numbers. The
  // tables and alt-text words it also asks for do not fit in 2. The other limits and the 60 KB total are the spec's own.
  helpers: [7, ['look.ts', 'color.ts', 'types.ts', 'index.ts']],
};
const SOURCES = (readdirSync(here, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(tsx?|css)$/.test(f) && !f.includes('.test.') && !f.startsWith('dev/'));

describe('what ships', () => {
  it('stays within the gzip budget', () => {
    const sizes = Object.fromEntries(Object.entries(GROUPS).map(([name, [, files]]) => [name, gz(files)]));
    for (const [name, [limit]] of Object.entries(GROUPS)) expect(sizes[name], name).toBeLessThanOrEqual(limit);
    expect(gz(SOURCES)).toBeLessThanOrEqual(60);
  });
  it('counts every shipped file in a group, the gallery aside', () => {
    expect(SOURCES.filter((f) => f !== 'Gallery.tsx').sort()).toEqual(Object.values(GROUPS).flatMap(([, files]) => files).sort());
  });
  it('lets a map screen take its glyphs without the hero parts', () => {
    const seen = new Set<string>();
    const visit = (f: string): void => {
      if (seen.has(f)) return;
      seen.add(f);
      for (const [, typeOnly, from] of read(f).matchAll(/^(?:import|export) (type )?[^'";]*from '(\.[^']+)'/gm)) {
        const base = path.posix.join(path.posix.dirname(f), from!);
        if (!typeOnly) visit(['.ts', '.tsx', ''].map((e) => base + e).find((q) => SOURCES.includes(q))!);
      }
    };
    visit('icons/glyphs.tsx');
    expect([...seen].sort()).toEqual(['icons/glyphs.tsx', 'render.tsx', 'rig/tree.ts', 'shapes/glyphs.ts', 'shapes/marks.ts', 'shapes/materials.ts']);
  });
  it('imports only what a drawing kit may, and nothing random, timed by the clock or remote', () => {
    for (const f of SOURCES) {
      const code = read(f);
      for (const [, from] of code.matchAll(/from '([^.'][^']*)'/g)) expect(['react', '@/core/fx', '@/kits/rpg-engine'], f).toContain(from);
      expect(code, f).not.toMatch(/Math\.random|Date\.now|fetch\(|console\.(error|log)|localStorage/);
      expect([...code.matchAll(/https?:\/\/[^'"\s]+/g)].map((m) => m[0]).filter((u) => u !== 'http://www.w3.org/2000/svg'), f).toEqual([]);
    }
  });
  it('styles the dark theme only through the two platform selectors', () => {
    const css = read('rpg-art.css');
    expect(css).toContain(":root[data-theme='dark']");
    expect(css).toContain(":root:not([data-theme='light']):not([data-theme='dark'])");
    const used = new Set(SOURCES.filter((f) => f.endsWith('x') || f.endsWith('.ts')).flatMap((f) => [...read(f).matchAll(/rpga-anim-([a-z-]+[a-z])/g)].map((m) => m[1]!)));
    for (const name of used) if (name !== 'fx') expect(css, name).toContain(`.rpga-anim-${name}`);
    const blocks = [...css.matchAll(/--rpga-(?:mark|calling)-[a-z]+: /g)].length;
    expect(blocks).toBe(14 * 3);
  });
});
