// @vitest-environment happy-dom
// The wiring a game copies: shown state, animator, swap and release, from one masked view to the next.
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SandboxTable } from './SandboxTable';
import { dealTable, moveTable, viewTable, type TableState } from './sandboxTable';
import { mount, unmountAll } from './testing-dom';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});
const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const table = (s: TableState) => <SandboxTable view={viewTable(s, 0)} me={0} tableKey="t" otherName="Robin" onMove={() => {}} onDeal={() => {}} />;
const count = (host: Element, selector: string): number => host.querySelectorAll(selector).length;

it('draws a card, then shows each card once', async () => {
  const s = dealTable('one', 0);
  const { host, render } = mount(table(s), {}, true);
  await wait(50);
  const next = moveTable(s, 0, { t: 'draw', from: 'stock' })!;
  render(table(next));
  await wait(20);
  expect(count(host, '[data-tc-clone]')).toBe(1);
  expect(count(host, '[data-hand-index]')).toBe(7);
  await wait(600);
  expect(count(host, '[data-tc-clone]')).toBe(0);
  for (const id of next.hands[0]) expect(count(host, `[data-tc-card="${id}"]`)).toBe(1);
});

it('clears the table for a new deal and flies in every card', async () => {
  const { host, render } = mount(table(dealTable('one', 0)));
  await wait(50);
  const next = dealTable('two', 1);
  render(table(next));
  await wait(900);
  expect(count(host, '[data-hand-index]')).toBe(0);
  expect(count(host, '[data-tc-clone]')).toBeGreaterThan(5);
  expect(count(host, '[data-tc-clone="back"]')).toBeGreaterThan(2); // the other hand arrives as backs
  await wait(2000);
  expect(count(host, '[data-tc-clone]')).toBe(0);
  expect(count(host, '[data-hand-index]')).toBe(7);
});
