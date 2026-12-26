// The small boards on the rules pages: a board on the left, a few words or a key on the right.
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Board, Stone, squareGrid, useBoardAnimator, type Mark, type Token } from '@/kits/table-board-kit';
import { useComfort } from '@/kits/table-core-kit';
import { DEMO, KEY, type DemoId } from './content';
import { CROSS, CUT, DEMO_N, LINES, THREE, answerTo, demoCells, type DemoScript } from './demo-scripts';

const GRID = squareGrid(DEMO_N, DEMO_N, { on: 'points' });
const FIRST_MS = 900;
const BEAT_MS = 550;
const REST_MS = 1400;
const ANSWER_MS = 450;
const DOTS_MS = 900;
const RESET_MS = 1800;
const UNTOUCHED_MS = 3000;

const stones = (cells: readonly number[]): Token[] => cells.flatMap((p, cell) => (p ? [{ id: `c${cell}`, cell, side: p === 1 ? (0 as const) : (1 as const) }] : []));

function useStill(): boolean {
  const [comfort] = useComfort();
  return useReducedMotion() || comfort.speed === 'off';
}

function Frame({ board, side }: { board: ReactNode; side?: ReactNode }): ReactElement {
  return (
    <div className="flex items-center justify-center gap-3">
      <div className="w-[200px] shrink-0">{board}</div>
      {side && <div className="min-w-0 flex-1 basis-24">{side}</div>}
    </div>
  );
}

/** Plays the scripts in turn, for ever; without motion it is the finished picture of the first. */
function Scripted({ scripts, label, side }: { scripts: readonly DemoScript[]; label: string; side?(landed: boolean, still: boolean): ReactNode }): ReactElement {
  const still = useStill();
  const [at, setAt] = useState({ script: 0, n: 0, lined: false });
  const anim = useBoardAnimator(1, { until: at });
  const script = scripts[at.script]!;
  const total = script.then.length;
  const n = still ? total : at.n;
  const lined = still || at.lined;

  useEffect(() => {
    if (still) return;
    let gone = false;
    const landed = at.n === total && (at.lined || !script.line);
    const timer = setTimeout(async () => {
      if (landed) return setAt({ script: (at.script + 1) % scripts.length, n: 0, lined: false });
      if (at.n < total) {
        const [tone, cell] = script.then[at.n]!;
        await anim.run([{ t: 'place', token: `c${cell}`, cell, side: tone, sfx: false }]);
        if (!gone) setAt({ ...at, n: at.n + 1 });
        return;
      }
      await anim.run([{ t: 'line', cells: [...script.line!], side: 0, sfx: false }]);
      if (!gone) setAt({ ...at, lined: true });
    }, landed ? (script.line ? REST_MS : REST_MS * 2) : at.n === 0 ? FIRST_MS : at.n === total ? 100 : BEAT_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [at, still, script, scripts, total, anim]);

  const tokens = useMemo(() => stones(demoCells(script, n)), [script, n]);
  const ended = lined && script.line ? [...script.line] : null;
  const marks: Mark[] = ended ? ended.map((cell) => ({ kind: 'win', cell })) : n > 0 ? [{ kind: 'last-to', cell: script.then[n - 1]![1] }] : [];
  const board = <Board geometry={GRID} tokens={tokens} marks={marks} strokes={ended ? [{ cells: ended, side: 0 }] : undefined} anim={anim} label={label} />;
  return <Frame board={board} side={side?.(n === total, still)} />;
}

/** Once the three stones lie, whoever did not place them picks a side: here, dark. */
function TradingKey({ landed, still }: { landed: boolean; still: boolean }): ReactElement {
  const [traded, setTraded] = useState(false);
  useEffect(() => {
    if (!landed) return setTraded(false);
    if (still) return setTraded(true);
    const timer = setTimeout(() => setTraded(true), BEAT_MS);
    return () => clearTimeout(timer);
  }, [landed, still]);
  const who = traded ? [KEY.you, DEMO.opener] : [DEMO.opener, KEY.you];
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      {(['dark', 'light'] as const).map((tone, i) => (
        <div key={tone} className="flex h-11 items-center gap-1.5 rounded-control border border-line bg-surface px-2">
          <Stone tone={tone} size={22} />
          <motion.span key={who[i]} initial={still ? false : { y: i ? -26 : 26, opacity: 0.2 }} animate={{ y: 0, opacity: 1 }} className="text-sm font-bold text-ink">
            {who[i]}
          </motion.span>
        </div>
      ))}
    </div>
  );
}

/** Try it: put a light stone next to an open row of three, or somewhere else, and see what dark makes of it. */
function OpenRow(): ReactElement {
  const still = useStill();
  const [light, setLight] = useState<number | null>(null);
  /** 0 light has landed, 1 dark has answered, 2 the open ends show. */
  const [stage, setStage] = useState(0);
  const plays = useRef(0);
  const answer = light === null ? null : answerTo(light);

  useEffect(() => {
    if (light === null) {
      if (still) return;
      const timer = setTimeout(() => setLight(plays.current++ % 2 ? 26 : 11), UNTOUCHED_MS);
      return () => clearTimeout(timer);
    }
    const reset = (): void => {
      setLight(null);
      setStage(0);
    };
    const timer = answer && stage < 2 ? setTimeout(() => setStage(stage + 1), stage ? DOTS_MS : ANSWER_MS) : setTimeout(reset, RESET_MS);
    return () => clearTimeout(timer);
  }, [light, stage, still, answer?.dark]);

  const cells = demoCells({ dark: answer && stage > 0 ? [...THREE, answer.dark] : THREE, light: light === null ? [] : [light], then: [] }, 0);
  const marks: Mark[] = answer && stage === 2 ? answer.ends.map((cell) => ({ kind: 'legal', cell })) : [];
  const text = light === null ? DEMO.tryIt : !answer ? DEMO.blocked : stage > 0 ? DEMO.tooLate : '';
  return (
    <Frame
      board={<Board geometry={GRID} tokens={stones(cells)} marks={marks} label={DEMO.open} onCell={(cell) => light === null && !cells[cell] && setLight(cell)} />}
      side={<p className="text-sm leading-5 font-semibold text-ink" aria-live="polite">{text}</p>}
    />
  );
}

export const demos: Record<DemoId, () => ReactElement> = {
  lines: () => <Scripted scripts={LINES} label={DEMO.lines} />,
  cut: () => <Scripted scripts={[CUT]} label={DEMO.cut} side={(landed, still) => <TradingKey landed={landed} still={still} />} />,
  open: OpenRow,
  cross: () => <Scripted scripts={[CROSS]} label={DEMO.cross} />,
};
