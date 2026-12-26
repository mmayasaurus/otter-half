// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import type { Surface } from '@/core/gamekit';
import { bytesOf } from '../board';
import { applyMove, createState, legalMoves } from '../engine';
import { generateLevel } from '../levels/generate';
import { BoardView, type Look } from './BoardView';

const start = createState(generateLevel(21, 4), 8);
const one = applyMove(start, legalMoves(start)[0]);
const two = applyMove(one.state, legalMoves(one.state).slice(-1)[0]);
const look: Look = { due: false, status: 'playing', big: false, tint: { mine: '#000', theirs: '#fff' } };

function open(): { view: BoardView; onDone: ReturnType<typeof vi.fn> } {
  const onDone = vi.fn();
  const view = new BoardView(bytesOf(start), look, { onBeat: vi.fn(), onPop: vi.fn(), onCurrent: vi.fn(), onReshuffle: vi.fn(), onDone });
  vi.stubGlobal('requestAnimationFrame', () => 1); // the queue is what is tested here, not the painting
  view.attach({ cssWidth: 362, cssHeight: 412, dpr: 1 } as Surface);
  return { view, onDone };
}

describe('BoardView.play', () => {
  it('queues steps that start from the board on screen, one list after another', () => {
    const { view, onDone } = open();
    view.play(one.steps, bytesOf(one.state));
    view.play(two.steps, bytesOf(two.state));
    expect(view.playing).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
  });
  it('shows the new board at once when the steps start from a board it never had', () => {
    const { view, onDone } = open();
    view.play(two.steps, bytesOf(two.state));
    expect(view.playing).toBe(false);
    expect(onDone).toHaveBeenCalledTimes(1);
    // From there on it is in step again.
    const three = applyMove(two.state, legalMoves(two.state)[0]);
    view.play(three.steps, bytesOf(three.state));
    expect(view.playing).toBe(true);
  });
});
