// The small boards of the rules pages. Their words and positions are data in content.ts.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Board, Checker, useBoardAnimator } from '@/kits/table-board-kit';
import { useComfort } from '@/kits/table-core-kit';
import { Die } from '@/kits/table-dice-kit';
import type { RulesPage } from '@/kits/table-shell-kit';
import { POINTS, stepScene, tokensOf } from './board';
import { PAGES, type Demo } from './content';
import { OFF, allHome, moveOne, type Both, type Pts } from './moves';
import { Shelves } from './Shelves';

const LOOK_MS = 1200;
const STEP_MS = 550;
const HOLD_MS = 1500;
const TOTAL = 15;

const seatOf = (side: 'me' | 'them'): 0 | 1 => (side === 'me' ? 0 : 1);

function start(demo: Demo): Both {
  const [me, them] = [demo.me, demo.them].map((where) => {
    const side: Pts = new Array<number>(26).fill(0);
    for (const [own, n] of Object.entries(where)) side[Number(own)] = n;
    return side;
  }) as [Pts, Pts];
  // a side that is bringing them off has the rest of its fifteen on the shelf already
  if (allHome(me)) me[OFF] = TOTAL - me.reduce((sum, n) => sum + n, 0);
  return [me, them];
}

function DemoBoard({ demo }: { demo: Demo }): ReactElement {
  const [comfort] = useComfort();
  const reduced = useReducedMotion();
  const anim = useBoardAnimator(comfort.speed);
  const from = useMemo(() => start(demo), [demo]);
  const tokens = useMemo(() => tokensOf(from), [from]);
  const [shown, setShown] = useState<{ home: number; done: number }>({ home: from[0][OFF]!, done: 0 });
  const loops = comfort.speed !== 'off' && !reduced;

  useEffect(() => {
    if (!loops) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let live = true;
    const wait = (ms: number): Promise<void> => new Promise((resolve) => (timer = setTimeout(resolve, ms)));
    const show = async (): Promise<void> => {
      while (live) {
        await wait(LOOK_MS);
        let pts: Both = from;
        let pieces = tokens;
        for (const [i, step] of demo.steps.entries()) {
          const seat = seatOf(step.side);
          const scene = stepScene(pieces, seat, { from: step.from, to: step.to, hit: step.bumps === true });
          pieces = scene.tokens;
          pts = moveOne(pts, seat, step.from, step.to).pts;
          const home = pts[0][OFF]!;
          await anim.run(scene.anims.map((a) => ({ ...a, sfx: false as const })));
          if (!live) return;
          setShown({ home, done: i + 1 });
          await wait(STEP_MS);
        }
        await wait(HOLD_MS);
        anim.release();
        setShown({ home: from[0][OFF]!, done: 0 });
      }
    };
    void show();
    return () => {
      live = false;
      clearTimeout(timer);
      anim.release();
    };
  }, [anim, demo, from, tokens, loops]);

  return (
    <div className="flex items-center justify-center gap-4">
      <div className="w-[196px]">
        <Board
          geometry={POINTS} piece="checker" tokens={tokens} anim={anim} label={demo.label}
          underlay={<Shelves me={0} total={TOTAL} home={[shown.home, 0]} numbers={false} shine={null} />}
        />
      </div>
      {demo.dice && (
        <div className="flex flex-col gap-3">
          {demo.dice.map((value, i) => <Die key={i} value={value} size={40} locked={i < shown.done} />)}
        </div>
      )}
    </div>
  );
}

/** Three rolls of each side, one under the other. */
function DemoRolls({ demo }: { demo: Demo }): ReactElement {
  return (
    <div role="img" aria-label={demo.label} className="grid grid-cols-3 gap-x-4 gap-y-5">
      {demo.rolls?.map(({ side, dice }, i) => (
        <span key={i} aria-hidden="true" className="flex items-center gap-1.5">
          <Checker side={seatOf(side)} size={20} />
          {dice.map((value, j) => <Die key={j} value={value} size={28} glow={dice[0] === dice[1]} />)}
        </span>
      ))}
    </div>
  );
}

const demoOf = (demo: Demo) => (): ReactElement => (demo.rolls ? <DemoRolls demo={demo} /> : <DemoBoard demo={demo} />);

export const RULES_PAGES: RulesPage[] = PAGES.map(({ title, body, demo }) => ({ title, body, demo: demoOf(demo) }));
