import { afterEach, beforeEach, expect, it } from 'vitest';
import { finishScene, openWay } from './dev/examples';
import EXAMPLES from './dev/examples?raw';
import * as kit from './index';
import { swapKit } from './instance';
import README from './README.md?raw';
import { createFakeServer, itemSeed, seedCampaign } from './testing';
import type { TestKit } from './testing';

let a: TestKit;
let back: () => void;
beforeEach(() => { ({ a } = seedCampaign(createFakeServer(), { expedition: true })); back = swapKit(a); });
afterEach(() => back());

it('shows the examples as they are', () => {
  const blocks = [...README.matchAll(/```tsx\n([\s\S]*?)\n```/g)].map((m) => m[1]!);
  expect(blocks).toHaveLength(5);
  for (const block of blocks) expect(EXAMPLES).toContain(block);
});

it('names every export', () => {
  const code = [...README.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]).join(' ');
  const missing = Object.keys(kit).filter((name) => !/^[A-Z_\d]+$/.test(name) && !new RegExp(`\\b${name}\\b`).test(code));
  expect(missing.filter((name) => name !== 'NewerThanMe')).toEqual([]);
  for (const name of Object.keys(a.rpg)) expect(code, name).toMatch(new RegExp(`\\b${name}\\b`));
  for (const name of Object.keys(a.rpgMoments)) expect(code, name).toMatch(new RegExp(`\\b${name}\\b`));
});

it('runs them', async () => {
  const e = a.read.expedition()!;
  const run = await openWay(e.id, a.read.reachable().nodes[0]!.id);
  expect(a.read.run(run)?.status).toBe('open');
  expect(await finishScene(run, { items: [itemSeed('fx-coat')] }, ['m-a'])).toMatch(/^\d+ XP$/);
  expect(await finishScene('nope', {}, [])).toBe(kit.rpgErrorLine('not-found'));
});
