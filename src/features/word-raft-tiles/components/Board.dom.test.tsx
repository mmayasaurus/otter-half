// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PREMIUM_INFO, RAFT_RULES } from '@/kits/word-tiles-kit';
import type { TileRules, TileState } from '@/kits/word-tiles-kit';
import { emptyDraft } from '../game/draft';
import { position } from '../game/fixtures';
import { BoardBase, DraftLayer } from './Board';

vi.mock('@/kits/word-play-kit', () => ({
  LetterTile: ({ letter, value }: { letter: string; value?: number }) => <i data-letter={letter} data-value={value} />,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root | null = null;
const render = (ui: ReactNode): void => {
  root ??= createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root!.render(ui));
};
const cleanup = (): void => {
  act(() => root?.unmount());
  root = null;
  document.body.replaceChildren();
};
afterEach(cleanup);
const all = (role: string) => [...document.querySelectorAll<HTMLElement>(`[role="${role}"]`)];
const press = (el: Element, key: string) => act(() => void el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));

const base = { names: ['Sam', 'Robin'] as const, owners: ['a', 'b'] as const, marked: null, fresh: null, pulsing: null, showValues: true, premiumLabels: true, onCell: () => undefined };
const show = (state: TileState, over: Partial<Parameters<typeof BoardBase>[0]> = {}) => render(<BoardBase {...base} {...over} state={state} gridRef={{ current: null }} />);
const premiumsOnScreen = () => all('gridcell').map((el) => el.dataset.premium);

describe('the base board', () => {
  it('draws whatever rules the game was made with, not numbers of its own', () => {
    const state = position({ 5: '...tide....' });
    show(state);
    expect(premiumsOnScreen().filter((_, i) => !state.board[i])).toEqual(RAFT_RULES.premiums.filter((_, i) => !state.board[i]));
    expect(document.querySelector('[data-cell="58"] [data-letter]')?.getAttribute('data-value')).toBe(String(RAFT_RULES.values.t));
    cleanup();
    const rules: TileRules = { ...RAFT_RULES, premiums: RAFT_RULES.premiums.map((_, i) => (i === 7 ? 'surge' : 'none')), values: { ...RAFT_RULES.values, t: 42 } };
    show({ ...state, rules });
    expect(premiumsOnScreen().flatMap((p, i) => (p && p !== 'none' ? [`${i}:${p}`] : []))).toEqual(['7:surge']);
    expect(document.querySelector('[data-cell="7"]')?.textContent).toBe(`×${PREMIUM_INFO.surge.word}`);
    expect(document.querySelector('[data-cell="58"] [data-letter]')?.getAttribute('data-value')).toBe('42');
  });

  it('is a grid of 11 rows with one tab stop, and arrows move the focus', () => {
    show(position({}));
    expect(all('row')).toHaveLength(11);
    expect(document.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    const middle = document.querySelector<HTMLElement>('[data-cell="60"]')!;
    middle.focus();
    press(middle, 'ArrowRight');
    expect((document.activeElement as HTMLElement).dataset.cell).toBe('61');
    press(document.activeElement!, 'ArrowUp');
    expect((document.activeElement as HTMLElement).dataset.cell).toBe('50');
  });

  it('reports taps by cell and leaves a blank without a value', () => {
    const onCell = vi.fn();
    show(position({ 5: '...tidE....' }), { onCell });
    act(() => document.querySelector<HTMLElement>('[data-cell="61"] [data-letter]')!.click());
    expect(onCell).toHaveBeenCalledWith(61);
    expect(document.querySelector('[data-cell="61"] [data-letter]')?.hasAttribute('data-value')).toBe(false);
  });

  it('tells a screen reader about my unplayed tiles, and stops when they are lifted', () => {
    const state = position({});
    const gridRef = { current: null as HTMLDivElement | null };
    const view = (cells: number[]) => (
      <>
        <BoardBase {...base} state={state} gridRef={gridRef} />
        <DraftLayer
          state={state} names={base.names} showValues={false} wobble={false} gridRef={gridRef} targetRef={{ current: null }}
          draft={{ ...emptyDraft(7, 0), tiles: cells.map((cell, rackIndex) => ({ cell, rackIndex, letter: 'u', blank: true })) }}
        />
      </>
    );
    render(view([60]));
    const cell = () => document.querySelector<HTMLElement>('[data-cell="60"]')!;
    expect(cell().getAttribute('aria-label')).toBe('row 6, column 6, your tile blank as U, not played yet');
    expect(cell().dataset.own).toBe('true');
    render(view([]));
    expect(cell().getAttribute('aria-label')).toMatch(/empty$/);
    expect(cell().dataset.own).toBeUndefined();
  });
});
