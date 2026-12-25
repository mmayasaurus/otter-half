/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { LIBRARIES, TYPEFACES } from './credits';

it('credits every package the app ships, and nothing it does not', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };
  const credited = [...Object.values(TYPEFACES), ...Object.values(LIBRARIES)].flat();
  expect(credited.sort()).toEqual(Object.keys(pkg.dependencies).sort());
});
