// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { game, sess } from '../model/fixtures';
import { buildStack } from '../model/stack';
import { createSandbarStore } from '../store/core';
import { STACK } from '../strings';

const openLink = vi.hoisted(() => vi.fn());
vi.mock('../links', async (original) => ({ ...await original<typeof import('../links')>(), openLink }));
const { StackGrid } = await import('./StackGrid');
const { VirtualList } = await import('./VirtualList');

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let box: HTMLElement;
let root: Root;
const show = (node: ReactNode) => act(async () => { root.render(node); });
beforeEach(() => { box = document.body.appendChild(document.createElement('div')); root = createRoot(box); });
afterEach(async () => { await act(async () => { root.unmount(); }); box.remove(); openLink.mockClear(); });

const games = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x, i) => game(`party-${x}`, { title: `Game ${x.toUpperCase()}`, priority: i + 1 }));
const lists = { forMe: [], toReveal: [], canBank: true };

describe('the stack over a hand-filled store', () => {
  it('shows one bubble for each game, says how many wait, and opens the oldest round', async () => {
    const store = createSandbarStore();
    store.setSessions('party-a', { ...lists, forMe: [sess('new', 20), sess('old', 10)] });
    store.setSessions('party-b', { ...lists, forMe: [sess('one', 30)] });
    await show(<StackGrid stack={buildStack(Object.values(store.getSnapshot().feeds), games)} loading={false} />);
    expect(box.querySelector('[data-headline]')!.textContent).toBe('Three bubbles are waiting for you.');
    expect(box.querySelector('[aria-live="polite"]')!.textContent).toBe('Three bubbles are waiting for you.');
    const bubbles = [...box.querySelectorAll<HTMLButtonElement>('[data-bubble]')];
    expect(bubbles.map((b) => [b.dataset.bubble, b.querySelector('[data-badge]')?.textContent ?? null])).toEqual([['party-b', null], ['party-a', '2']]);
    expect(bubbles.map((b) => b.textContent)).toEqual([expect.stringContaining('1 to answer'), expect.stringContaining('2 to answer')]);
    await act(async () => { bubbles[1]!.click(); });
    expect(openLink).toHaveBeenCalledWith('/f/party-a/s/old');
  });
  it('never names the game of a quiet round', async () => {
    const store = createSandbarStore();
    store.setSessions('party-a', { ...lists, forMe: [sess('q', 5, { quiet: true })] });
    await show(<StackGrid stack={buildStack(Object.values(store.getSnapshot().feeds), games)} loading={false} />);
    expect(box.innerHTML).not.toContain('Game A');
    expect(box.innerHTML).not.toContain('party-a');
    expect(box.textContent).toContain(STACK.quietTitle);
  });
  it('folds everything past five bubbles away until asked', async () => {
    const store = createSandbarStore();
    games.forEach((g, i) => store.setSessions(g.id, { ...lists, toReveal: [sess(`s${i}`, i)] }));
    await show(<StackGrid stack={buildStack(Object.values(store.getSnapshot().feeds), games)} loading={false} />);
    expect(box.querySelectorAll('[data-bubble]')).toHaveLength(5);
    await act(async () => { box.querySelector<HTMLButtonElement>(`[aria-label="${STACK.moreA11y(2)}"]`)!.click(); });
    expect(box.querySelectorAll('[data-bubble]')).toHaveLength(7);
  });
  it('has one quiet line when nothing waits', async () => {
    await show(<StackGrid stack={buildStack([], games)} loading={false} />);
    expect(box.querySelector('[data-headline]')!.textContent).toBe("Nothing waiting. The tide's all yours.");
    expect(box.querySelectorAll('button')).toHaveLength(0);
  });
});

describe('VirtualList', () => {
  it('mounts a window of a long list and keeps its place and size', async () => {
    await show(<div style={{ overflowY: 'auto' }}><VirtualList label="Shelf" count={250} heightOf={() => 196} renderRow={(i) => <button type="button">row {i}</button>} /></div>);
    const rows = [...box.querySelectorAll('[role="listitem"]')];
    expect(rows.length).toBeGreaterThan(4);
    expect(rows.length).toBeLessThanOrEqual(20); // two tiles in each: at most 40
    expect(rows[0]!.getAttribute('aria-setsize')).toBe('250');
    expect(rows[0]!.getAttribute('aria-posinset')).toBe('1');
    expect((box.querySelector('[role="list"]') as HTMLElement).style.height).toBe(`${250 * 196}px`);
  });
});
