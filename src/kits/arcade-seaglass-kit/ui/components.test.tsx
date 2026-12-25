// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serializeState } from '../codec';
import { applyMove, createState, legalMoves } from '../engine';
import { freePlayLevel } from '../levels/generate';
import { board } from '../testkit';
import { CurrentMarker } from './CurrentMarker';
import { MovesPill } from './MovesPill';
import { ObjectiveBar } from './ObjectiveBar';
import { SwapBoard } from './SwapBoard';
import { type SwapGame, type SwapGameOptions, useSwapGame } from './useSwapGame';

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const show = (node: React.ReactNode) => act(async () => root.render(node));

const level = freePlayLevel(11, 15);
let game: SwapGame;
function Host({ options, onDone }: { options?: SwapGameOptions; onDone?: () => void }) {
  game = useSwapGame(level, 4, options);
  const done = game.boardProps.onStepsDone;
  return <SwapBoard {...game.boardProps} onStepsDone={() => { done?.(); onDone?.(); }} />;
}

describe('useSwapGame', () => {
  it('plays, keeps totals and the replay log, and restarts', async () => {
    const onResolved = vi.fn();
    await show(<Host options={{ onResolved }} />);
    const start = game.state;
    const [m1] = legalMoves(start);
    const expected = applyMove(start, m1);
    await act(async () => { expect(game.play(m1)).toEqual(expected.tally); });
    expect(game.state).toEqual(expected.state);
    expect(game.moves).toEqual([m1]);
    expect(game.totals.tiles).toBe(expected.tally.cleared.length);
    expect(onResolved).toHaveBeenCalledTimes(1);
    await act(async () => game.restart());
    expect(game.state).toEqual(start);
    expect(game.moves).toEqual([]);
    expect(game.totals.tiles).toBe(0);
  });
  it('two moves in one tick both count', async () => {
    await show(<Host />);
    await act(async () => {
      const first = legalMoves(game.state)[0];
      game.play(first);
      game.play(legalMoves(applyMove(game.state, first).state)[0]);
    });
    expect(game.state.movesMade).toBe(2);
    expect(game.moves).toHaveLength(2);
  });
  it('an invalid move changes nothing but is still shown', async () => {
    await show(<Host />);
    const before = game.state;
    const key = game.boardProps.stepsKey;
    await act(async () => { expect(game.play({ a: 0, b: 30 }).valid).toBe(false); });
    expect(game.state).toBe(before);
    expect(game.moves).toEqual([]);
    expect(game.boardProps.stepsKey).not.toBe(key);
    expect(host.querySelector('[data-testid="sg-live"]')?.textContent).toContain('Nothing spent.');
  });
  it('starts from, and loads, a packed board', async () => {
    const other = applyMove(createState(level, 9), legalMoves(createState(level, 9))[0]).state;
    await show(<Host options={{ initial: serializeState(other) }} />);
    expect(game.state).toEqual(other);
    const next = applyMove(other, legalMoves(other)[0]);
    await act(async () => game.load(next.state, next.steps));
    expect(game.state).toEqual(next.state);
    await act(async () => game.load(serializeState(other)));
    expect(game.state).toEqual(other);
  });
});

describe('SwapBoard without a canvas', () => {
  it('still reports that the steps are done, once per move', async () => {
    const onDone = vi.fn();
    await show(<Host onDone={onDone} />);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => { game.play(legalMoves(game.state)[0]); });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(game.animating).toBe(false);
  });
  it('is one labelled, focusable control that plays by keyboard', async () => {
    const onMove = vi.fn();
    await show(<SwapBoard state={createState(level, 4)} onMove={onMove} />);
    const el = host.querySelector<HTMLElement>('[role="application"]')!;
    expect(el.getAttribute('aria-label')).toBe('Sea glass board, 7 by 8. 15 swaps left.');
    expect(el.tabIndex).toBe(0);
    const key = (k: string) => act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })));
    await key('ArrowUp');
    expect(host.querySelector('[data-testid="sg-cell"]')?.textContent).toMatch(/^Row 3, column 4: /);
    await key('Enter');
    await key('ArrowRight');
    expect(onMove).toHaveBeenCalledWith({ a: 17, b: 18 });
  });
  it('ignores the keyboard when disabled', async () => {
    const onMove = vi.fn();
    await show(<SwapBoard state={createState(level, 4)} onMove={onMove} disabled />);
    const el = host.querySelector<HTMLElement>('[role="application"]')!;
    for (const k of ['Enter', 'ArrowRight']) await act(async () => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })));
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('the HUD pieces', () => {
  it('ObjectiveBar counts down and ticks', async () => {
    const goals = { objectives: [{ kind: 'collect' as const, glass: 2, count: 24 }, { kind: 'crack-barnacles' as const, count: 2 }] };
    await show(<ObjectiveBar state={{ ...board({}, { level: goals }), progress: [10, 2] }} />);
    const [collect, crack] = [...host.querySelectorAll('li')];
    expect(collect.textContent).toContain('14');
    expect(collect.textContent).toContain('Collect 24 coral. 14 to go.');
    expect(crack.dataset.met).toBe('true');
    expect(crack.textContent).toContain('Done.');
  });
  it('ObjectiveBar shows the score of a score run', async () => {
    await show(<ObjectiveBar state={{ ...createState(level, 1), score: 1250 }} />);
    expect(host.textContent).toBe('Score1,250');
  });
  it('MovesPill and CurrentMarker', async () => {
    await show(<><MovesPill movesLeft={3} /><MovesPill movesLeft={2} label="Your turn" /><CurrentMarker spec={{ row: 4, dir: -1, every: 4 }} movesUntil={1} /></>);
    expect(host.textContent).toContain('3 swaps left');
    expect(host.textContent).toContain('Your turn');
    expect(host.querySelector<HTMLElement>('[data-testid="sg-current"]')?.dataset.due).toBe('true');
    expect(host.textContent).toContain('The current moves row 5 one step left on the next swap.');
  });
});
