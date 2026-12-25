/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { STRINGS } from './strings';

const root = fileURLToPath(new URL('.', import.meta.url));
const source = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((f) => /\.tsx?$/.test(f) && !/\.test\.|strings\.ts$/.test(f))
  .map((f) => readFileSync(root + f, 'utf8'))
  .join('\n');

/** The beginnings of keys built from a template: str(`switch.${state}`) → 'switch.' */
const built = [...source.matchAll(/`([a-z][\w.]*\.)\$\{/gi)].map((m) => m[1]);

it('has no line that no screen shows', () => {
  const unused = Object.keys(STRINGS).filter((key) => {
    const base = key.replace(/\.solo$/, '');
    return ![key, base].some((k) => source.includes(`'${k}'`) || built.some((b) => k.startsWith(b)));
  });
  expect(unused).toEqual([]);
});
