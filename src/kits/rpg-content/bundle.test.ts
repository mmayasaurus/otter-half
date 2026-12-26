/// <reference types="node" />
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { build } from 'vite';
import * as entry from './index';

const src = fileURLToPath(new URL('../../', import.meta.url));
interface Chunk { type: 'chunk' | 'asset'; isEntry?: boolean; code?: string }

/**
 * A production build of an app that uses these exports and nothing else. The engine, React and the packs stay outside: they have
 * their own budgets, and another module's half-written file must not fail this one. `ssr` only leaves out Vite's own preload code.
 */
async function ship(names: readonly string[]) {
  const id = '\0app';
  const code = `import { ${names.join(', ')} } from ${JSON.stringify(`${src}kits/rpg-content/index.ts`)}; globalThis.kit = [${names.join(', ')}];`;
  const made = await build({
    configFile: false, logLevel: 'error', publicDir: false, mode: 'production', root: src, resolve: { alias: { '@': src.replace(/\/$/, '') } },
    plugins: [{ name: 'app', resolveId: (s) => (s === 'virtual:app' ? id : undefined), load: (s) => (s === id ? code : undefined) }],
    build: { ssr: true, write: false, minify: true, target: 'es2022', rolldownOptions: { input: 'virtual:app', external: ['react', /rpg-engine/, /rpg-pack-/] } },
  });
  const chunks = ([made].flat()[0] as unknown as { output: Chunk[] }).output.filter((c) => c.type === 'chunk');
  return { eager: chunks.find((c) => c.isEntry)!.code!, lazy: chunks.filter((c) => !c.isEntry).map((c) => c.code!) };
}
const zipped = (code: string) => gzipSync(code).length;

describe('a production build', () => {
  const names = Object.keys(entry);
  let app: Awaited<ReturnType<typeof ship>>;
  let everything: typeof app;
  beforeAll(async () => {
    vi.stubEnv('NODE_ENV', 'production');                 // else Vite builds a development bundle, practice chapter included
    app = await ship(names.filter((n) => n !== 'CORE_IDS'));
    everything = await ship(names);
  }, 120_000);
  afterAll(() => { vi.unstubAllEnvs(); });

  it('starts with at most 4 KB, and 8 with the list of every core id', () => {
    console.info(`bundle: ${zipped(app.eager)} bytes eager, ${zipped(everything.eager)} with CORE_IDS, core ${app.lazy.map(zipped).join(' + ')}`);
    expect(zipped(app.eager)).toBeLessThanOrEqual(4_096);
    expect(zipped(everything.eager)).toBeLessThanOrEqual(8_192);
  });
  it('keeps the core in one lazy chunk of at most 40 KB', () => {
    expect(app.lazy).toHaveLength(1);
    expect(zipped(app.lazy[0]!)).toBeLessThanOrEqual(40_000);
    expect(app.lazy[0]).toContain('Shoulder the Swell');
    for (const words of ['Shoulder the Swell', 'bw-slosh', 'Steadies ', 'a knit jumper']) expect(app.eager).not.toContain(words);
  });
  it('carries neither the test tools nor the practice chapter', () => {
    for (const code of [everything.eager, ...everything.lazy]) expect(code).not.toMatch(/validateAll|balanceGate|fx0-|Practice Shoal/);
  });
});
