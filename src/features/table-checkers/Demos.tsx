// The little boards of the rules pages. The words and positions are data in content.ts.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Board, useBoardAnimator, type Mark } from '@/kits/table-board-kit';
import { useComfort } from '@/kits/table-core-kit';
import type { Demo } from './content';
import { GRID, tokensOf } from './pieces';
import { routeSteps } from './playback';
import { CLASSIC, cellOf, decode, game, newState, position, type CkState, type Sq } from './rules';

const LOOK_MS = 1500;
const HOLD_MS = 1300;

function stateOf(demo: Demo): CkState {
  if (demo.men) return position(demo.men, 0);
  let s = newState(CLASSIC, 0);
  for (const code of demo.after ?? []) s = game.apply(s, decode(code), s.turn).state;
  return s;
}

function marksOf(d: Demo): Mark[] {
  const all = (squares: Sq[] | undefined, kind: Mark['kind']): Mark[] => (squares ?? []).map((s) => ({ cell: cellOf(s), kind }));
  return [
    ...(d.last ? [...all([d.last[0]], 'last-from'), ...all([d.last[1]], 'last-to')] : []),
    ...all(d.selected ? [d.selected] : [], 'selected'), ...all(d.dots, 'legal'), ...all(d.rings, 'capture'), ...all(d.must, 'forced'), ...all(d.threat, 'threat'),
    ...(d.ghost ? [{ cell: cellOf(d.ghost.at), kind: 'ghost' as const, side: 0 as const, token: { kind: 'checker', crowned: Boolean(d.ghost.crowned) } }] : []),
  ];
}

function DemoBoard({ demo }: { demo: Demo }): ReactElement {
  const [comfort] = useComfort();
  const reduced = useReducedMotion();
  const anim = useBoardAnimator(comfort.speed);
  const tokens = useMemo(() => tokensOf(stateOf(demo).cells), [demo]);
  const marks = useMemo(() => marksOf(demo), [demo]);
  const [showing, setShowing] = useState(false); // the move is being shown: the plan drawn over the board steps aside
  const loops = demo.loop !== undefined && comfort.speed !== 'off' && !reduced;

  useEffect(() => {
    const moves = demo.loop;
    if (!loops || !moves) return;
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    let turn = 0;
    const rest = (): void => {
      anim.release();
      setShowing(false);
      timer = setTimeout(show, LOOK_MS);
    };
    const show = (): void => {
      const { path } = decode(moves[turn++ % moves.length]!);
      setShowing(true);
      void anim.run(routeSteps(path, true), { paw: null }).then(() => {
        if (live) timer = setTimeout(rest, HOLD_MS);
      });
    };
    timer = setTimeout(show, LOOK_MS);
    return () => {
      live = false;
      clearTimeout(timer);
      anim.release();
      setShowing(false);
    };
  }, [anim, demo, loops]);

  return (
    <div className="w-full max-w-[200px]">
      <Board
        geometry={GRID} piece="checker" tokens={tokens} marks={showing ? undefined : marks} anim={anim} label={demo.label}
        strokes={demo.route && !showing ? [{ cells: demo.route.map(cellOf), side: 0 }] : undefined}
      />
    </div>
  );
}

export const demoOf = (demo: Demo) => (): ReactElement => <DemoBoard demo={demo} />;
