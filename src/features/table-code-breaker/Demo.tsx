// The little boards of the rules sheet. They run the real marks on the real drawings.
import { useEffect, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { DEMO_LABELS, marksLine } from './content';
import type { DemoId } from './content';
import { Marks, Plank } from './Crack';
import { feedback, fromDigits } from './rules';
import type { Row } from './rules';
import { SeaThing } from './symbols';

const rowOf = (secret: string, guess: string): Row => ({ c: fromDigits(guess), ...feedback(fromDigits(secret), fromDigits(guess)) });
const Things = ({ code, size }: { code: readonly number[]; size: number }): ReactElement => (
  <span className="flex gap-1">{code.map((sym, i) => <SeaThing key={i} sym={sym} size={size} />)}</span>
);

/** Counts up to `last`, rests, and starts again. Without motion it shows the end. */
function useBeat(last: number, ms: number): number {
  const still = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setN(n >= last ? 0 : n + 1), n >= last ? 2200 : ms);
    return () => clearTimeout(timer);
  }, [n, last, ms, still]);
  return still ? last : n;
}

function HideDemo(): ReactElement {
  const code = [0, 3, 4, 4];
  const n = useBeat(5, 620);
  return (
    <span className="relative flex gap-2">
      {code.map((sym, i) => (
        <span key={i} className="flex size-14 items-center justify-center rounded-[14px] border-2 border-dashed border-line-strong bg-surface-2">
          {n > i && <motion.span initial={{ scale: 0.6 }} animate={{ scale: 1, opacity: n > 4 ? 0.25 : 1 }}><SeaThing sym={sym} size={56} /></motion.span>}
        </span>
      ))}
      {n > 4 && <span className="absolute inset-0"><Plank slots={4} size={56} drop bare wide /></span>}
    </span>
  );
}

function MarkDemo(): ReactElement {
  const n = useBeat(2, 1100);
  const row = rowOf('0523', '0145');
  return (
    <span className="flex flex-col items-center gap-4">
      <span className="flex items-center gap-4">
        <Things code={row.c} size={36} />
        {n > 0 ? <Marks key={n > 0 ? 'on' : 'off'} row={row} slots={4} fresh size={16} /> : <span className="w-19" />}
      </span>
      <span className="text-sm font-bold text-ink-2">{n > 1 ? marksLine(row.e, row.n) : ' '}</span>
    </span>
  );
}

function TwinDemo(): ReactElement {
  const row = rowOf('0012', '0103');
  return (
    <span className="grid grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-3 text-sm text-ink-2">
      <span>Hidden</span><Things code={[0, 0, 1, 2]} size={32} /><span />
      <span>Guess</span><Things code={row.c} size={32} /><span className="nums flex items-center gap-2 font-bold"><Marks row={row} slots={4} />{row.e}·{row.n}</span>
    </span>
  );
}

function RoundsDemo(): ReactElement {
  const lanes = [['5310', ['0123', '1350', '5310']], ['0012', ['0123', '0145', '0014', '0012']]] as const;
  const n = useBeat(4, 520);
  return (
    <span className="flex gap-3">
      {lanes.map(([secret, guesses], k) => (
        <span key={k} className="flex w-36 flex-col items-center gap-1 rounded-control border border-line bg-surface py-2">
          {guesses.map((g, i) => {
            const row = rowOf(secret, g);
            return (
              <span key={g} className="flex items-center gap-2" style={{ opacity: n > i ? 1 : 0 }}>
                <Things code={row.c} size={20} /><span className="nums text-xs font-bold text-ink-2">{row.e}·{row.n}</span>
              </span>
            );
          })}
          <span className="mt-auto font-display text-xl" style={{ opacity: n >= guesses.length ? 1 : 0 }}>{guesses.length}</span>
        </span>
      ))}
    </span>
  );
}

const DEMOS: Record<DemoId, () => ReactElement> = { hide: HideDemo, marks: MarkDemo, twins: TwinDemo, rounds: RoundsDemo };

export function Demo({ id }: { id: DemoId }): ReactElement {
  const Body = DEMOS[id];
  return <div className="flex size-full items-center justify-center" role="img" aria-label={DEMO_LABELS[id]}><Body /></div>;
}
