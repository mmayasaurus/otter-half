// @vitest-environment happy-dom
// The examples of README.md, kept here so that they are type-checked and rendered. Change both together.
import { act, useState, type ReactElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Whole boards in a simulated DOM: quick alone, slow while the shared machine is busy.
vi.setConfig({ testTimeout: 60_000 });
vi.mock('@/core/fx', () => ({ sfx: { play: vi.fn() }, haptics: { tap: vi.fn() }, useReducedMotion: () => false }));
vi.mock('@/core/ui', () => ({ cx: (...c: unknown[]) => c.filter(Boolean).join(' ') }));
vi.mock('@/kits/table-core-kit', () => ({ useComfort: () => [{ boardTheme: 'driftwood', pieceStyle: 'seaglass', speed: 1 }, () => {}] }));

import {
  Board, Disc, EdgeGrid, boxesOfEdge, edgesOfBox, pitBoard, rippleFlips, squareGrid, useBoardAnimator, useSelectMove,
  type EdgeId, type Geometry, type Mark, type Token,
} from '.';

const REVERSI = squareGrid(8, 8);
function Placing(): ReactElement {
  const [tokens, setTokens] = useState<Token[]>([{ id: 'c27', cell: 27, side: 1 }, { id: 'c28', cell: 28, side: 0 }]);
  const [last, setLast] = useState<number | null>(null);
  const anim = useBoardAnimator(1, { until: last });
  const play = async (cell: number): Promise<void> => {
    await anim.run([{ t: 'place', cell, side: 0 }, ...rippleFlips(REVERSI, cell, [27], 0)], { paw: null });
    setTokens([{ id: 'c26', cell: 26, side: 0 }, { id: 'c27', cell: 27, side: 0 }, { id: 'c28', cell: 28, side: 0 }]);
    setLast(cell);
  };
  const marks: Mark[] = last === null ? [{ cell: 26, kind: 'legal' }] : [{ cell: last, kind: 'last-to' }];
  return <Board geometry={REVERSI} tokens={tokens} marks={marks} anim={anim} label="Reversi board" onCell={(cell) => void play(cell)} />;
}

const FIELD = squareGrid(6, 6, { checkered: true });
function Moving(): ReactElement {
  const [cell, setCell] = useState(14);
  const [line, setLine] = useState('');
  const sel = useSelectMove({
    canSelect: (c) => c === cell,
    targets: (from) => FIELD.neighbours(from).map((to) => ({ cell: to })),
    onMove: (_from, to) => setCell(to),
    why: (c, from) => (from !== null ? { line: 'One step at a time.', pulse: FIELD.neighbours(from) } : c === cell ? null : 'Tap your checker first.'),
    say: setLine,
  });
  return (
    <>
      <Board geometry={FIELD} tokens={[{ id: 'me', cell, side: 1 }]} piece="checker" marks={sel.marks} onCell={sel.onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart} canDrag={(c) => c === cell} />
      <p>{line}</p>
    </>
  );
}

const PITS = pitBoard(6);
const Mancala = ({ counts }: { counts: number[] }): ReactElement => (
  <Board geometry={PITS} tokens={counts.map((count, i): Token => ({ id: `pit${i}`, cell: i, side: 'neutral', count }))} onCell={() => {}} />
);

const RACK: Geometry = {
  kind: 'cells', width: 300, height: 100, neighbours: (id) => [id - 1, id + 1].filter((n) => n >= 0 && n < 3),
  cells: [0, 1, 2].map((id) => ({ id, x: 100 * id + 50, y: 50, r: 42, shape: 'circle' as const, label: `slot ${id + 1}` })),
};
const Custom = (): ReactElement => (
  <Board
    geometry={RACK} tokens={[{ id: 'a', cell: 0, side: 0, kind: 'buoy' }, { id: 'b', cell: 1, side: 1 }]}
    renderToken={(t) => (t.kind === 'buoy' ? <g><Disc side={0} /><path d="M0 -20V20" stroke="currentColor" strokeWidth={6} /></g> : undefined)}
  />
);

function Boxes(): ReactElement {
  const [edges, setEdges] = useState<Record<EdgeId, 0 | 1>>({ 'h:0:0': 0, 'v:0:0': 1, 'h:1:0': 0 });
  const boxes = [0, 1, 2, 3].map((box) => (edgesOfBox(2, 2, box).every((e) => edges[e] !== undefined) ? (0 as const) : null));
  return <EdgeGrid rows={2} cols={2} edges={edges} boxes={boxes} names={['Pebble', 'Marlow']} onEdge={(e) => setEdges({ ...edges, [e]: 0 })} />;
}

let root: Root;
let box: HTMLElement;
const show = (node: ReactNode): void => act(() => root.render(node));
const press = (selector: string): void => act(() => (box.querySelector(selector) as HTMLElement).click());
const name = (selector: string): string | null | undefined => box.querySelector(selector)?.getAttribute('aria-label');
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.useRealTimers();
});

it('placing with ripple flips', async () => {
  show(<Placing />);
  expect(name('[data-tb-cell="26"]')).toBe('c5: empty, you can go here');
  press('[data-tb-cell="26"]');
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  expect(name('[data-tb-cell="26"]')).toBe('c5: dark disc, last move');
  expect(name('[data-tb-cell="27"]')).toBe('d5: dark disc');
});

it('tap a piece, tap a target', () => {
  show(<Moving />);
  press('[data-tb-cell="0"]');
  expect(box.textContent).toBe('Tap your checker first.');
  press('[data-tb-cell="14"]');
  press('[data-tb-cell="35"]');
  expect(name('[data-tb-cell="8"]')).toBe('c5: empty, has to move, you can go here');
  press('[data-tb-cell="8"]');
  expect(name('[data-tb-cell="8"]')).toBe('c5: light checker, has to move');
});

it('mancala, custom pieces and boxes', () => {
  show(<Mancala counts={Array.from({ length: 14 }, () => 4)} />);
  expect(name('[data-tb-cell="6"]')).toBe('store: 4 pebbles');
  show(<Custom />);
  expect(box.querySelectorAll('[data-tb-token]')).toHaveLength(2);
  show(<Boxes />);
  expect(boxesOfEdge(2, 2, 'v:0:1')).toEqual([0, 1]);
  press('[data-tb-edge="v:0:1"]');
  expect(name('[role="img"][aria-label^="Box"]')).toBe("Box row 1, column 1: Pebble's");
});
