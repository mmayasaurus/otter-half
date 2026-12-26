import { describe, expect, it } from 'vitest';
import { squareGrid } from './geometry';
import { planJourney } from './journey';
import { placesOf, spotsOf } from './places';
import { pointsBoard } from './riders/points';
import { applyAnim, planSteps, type PlannedStep } from './scene';
import type { BoardAnim, Geometry, Token } from './types';

const P = pointsBoard();
const pile = (cell: number, side: 0 | 1, n: number): Token[] => Array.from({ length: n }, (_, i) => ({ id: `${cell}-${i}`, cell, side, stack: i }));
const numerals = (g: Geometry, tokens: readonly Token[], flying?: ReadonlySet<string>): string =>
  placesOf(g, tokens, false, flying).filter((p) => p.numeral !== null).map((p) => `${p.token.id}:${p.numeral}`).join(' ');

function plan(g: Geometry, tokens: Token[], steps: BoardAnim[], flip = false): { steps: PlannedStep[]; after: Token[]; trip: ReturnType<typeof planJourney> } {
  const { steps: planned, after } = planSteps(tokens, steps, g);
  return { steps: planned, after, trip: planJourney(g, flip, planned) };
}

describe('a move between stacks starts where the piece stood and ends where it will stand', () => {
  const cases: [string, Token[], { token: string; to: number }][] = [
    ['tall to empty', pile(5, 0, 5), { token: '5-4', to: 3 }],
    ['single to a stack', [...pile(3, 0, 1), ...pile(1, 0, 3)], { token: '3-0', to: 1 }],
    ['seven high to the far side', [...pile(5, 0, 7), ...pile(12, 0, 2)], { token: '5-6', to: 12 }],
    ['bar to point', [...pile(24, 0, 1), ...pile(20, 0, 3)], { token: '24-0', to: 20 }],
    ['onto a stack that becomes too tall to see', [...pile(8, 0, 1), ...pile(5, 0, 5)], { token: '8-0', to: 5 }],
    ['point to tray', [...pile(0, 0, 2), ...pile(26, 0, 4)], { token: '0-1', to: 26 }],
  ];
  for (const flip of [false, true]) {
    it.each(cases)(`%s${flip ? ', flipped' : ''}`, (_, tokens, move) => {
      const { steps, after, trip } = plan(P, tokens, [{ t: 'move', ...move }], flip);
      const [step] = steps as [PlannedStep];
      const path = trip.path(step, step.anim as Extract<BoardAnim, { t: 'move' }>);
      expect(path).toEqual([spotsOf(P, tokens, flip).get(move.token), spotsOf(P, after, flip).get(move.token)]);
      expect(path[0]).not.toEqual(path[1]);
      expect(trip.pins.get(move.token)).toEqual(path[0]);
      for (const [id, spot] of spotsOf(P, after, flip)) if (id !== move.token) expect(trip.pins.get(id)).toEqual(spot);
    });
  }
});

it('a hit lands on the base of the point although the rival is still standing there', () => {
  const tokens = [...pile(3, 1, 1), ...pile(8, 0, 3)];
  const { steps, trip } = plan(P, tokens, [{ t: 'move', token: '8-2', to: 3 }, { t: 'move', token: '3-0', to: 25, with: true, delay: 180 }]);
  const paths = steps.map((s) => trip.path(s, s.anim as Extract<BoardAnim, { t: 'move' }>));
  const blot = spotsOf(P, tokens, false).get('3-0');
  expect(paths[0]?.[1]).toEqual(blot);
  expect(paths[1]).toEqual([blot, [650, 480]]);
  expect(trip.pins.get('3-0')).toEqual(blot);
});

it('stops on the way count from the top of the stack there', () => {
  const { steps, trip } = plan(P, [...pile(8, 0, 1), ...pile(5, 0, 2)], [{ t: 'hop', token: '8-0', via: [5], to: 3 }]);
  expect(trip.path(steps[0] as PlannedStep, steps[0]?.anim as Extract<BoardAnim, { t: 'hop' }>)[1]).toEqual([750, 950 + 200 - 2 * 92]);
});

it('neighbours in a stack close up or make room', () => {
  const g = squareGrid(4, 4);
  const { trip } = plan(g, pile(0, 0, 2), [{ t: 'move', token: '0-1', to: 3 }]);
  expect([...trip.shifts]).toEqual([['0-0', [[43, 57], [50, 50]]]]);
  expect(plan(P, pile(5, 0, 5), [{ t: 'move', token: '5-4', to: 3 }]).trip.shifts.size).toBe(0);
  expect(plan(P, pile(5, 0, 7), [{ t: 'move', token: '5-6', to: 3 }]).trip.shifts.size).toBe(5);
});

it('boards without stacks need no pins', () => {
  const { steps, trip } = plan(squareGrid(4, 4), [{ id: 'a', cell: 0, side: 0 }, { id: 'b', cell: 5, side: 1 }], [{ t: 'move', token: 'a', via: [1], to: 5 }]);
  expect(trip.pins.size).toBe(0);
  expect(trip.path(steps[0] as PlannedStep, steps[0]?.anim as Extract<BoardAnim, { t: 'move' }>)).toEqual([[50, 50], [150, 50], [150, 150]]);
});

it('a stack counts a piece when it has landed, and draws it above the others until then', () => {
  const tokens = applyAnim([...pile(5, 0, 6), ...pile(8, 0, 1)], { t: 'move', token: '8-0', to: 5 });
  expect(numerals(P, tokens)).toBe('8-0:7');
  expect(numerals(P, tokens, new Set(['8-0']))).toBe('5-5:6');
  const left = applyAnim(pile(5, 0, 5), { t: 'move', token: '5-4', to: 3 });
  expect(placesOf(P, left, false).map((p) => p.token.id).at(-1)).toBe('5-3');
  expect(placesOf(P, left, false, new Set(['5-4'])).map((p) => p.token.id).at(-1)).toBe('5-4');
});
