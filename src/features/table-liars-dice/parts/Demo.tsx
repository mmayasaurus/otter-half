// The little scenes on the rules pages. Fixed dice, no taps, no sound.
import { useEffect, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HIDDEN } from '@/kits/table-core-kit';
import { Die } from '@/kits/table-dice-kit';
import { DEMO_LABELS, TEXT, capital, count, some } from '../content';
import type { DemoId } from '../content';
import { FACES, helps } from '../rules';
import type { Face } from '../rules';
import { Cup } from './Cup';
import { Badge } from './Marks';

/** Counts 0, 1 … steps − 1 and round again. Under reduced motion it stands at the last one. */
function useBeat(steps: number, ms: number): number {
  const still = useReducedMotion();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (still) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % steps), ms);
    return () => clearInterval(timer);
  }, [still, steps, ms]);
  return still ? steps - 1 : at;
}

function Row({ dice, size, face, upTo = 0 }: { dice: readonly number[]; size: number; face?: Face; upTo?: number }): ReactElement {
  let seen = 0;
  return (
    <div className="flex gap-1.5">
      {dice.map((die, i) => {
        const hit = face !== undefined && helps(die, face, true) && (seen += 1) <= upTo;
        return (
          <span key={i} className={cx('relative transition-transform duration-200', hit && '-translate-y-1')}>
            <Die value={die} size={size} glow={hit} /><Badge mark={hit ? (die === face ? 'match' : 'wild') : undefined} size={size} />
          </span>
        );
      })}
    </div>
  );
}

function PeekScene(): ReactElement {
  const up = useBeat(3, 1100) > 0;
  return (
    <div className="flex items-end justify-center gap-5">
      {[HIDDEN, 0].map((hidden) => (
        <div key={hidden} className="flex flex-col items-center gap-1.5">
          <div className="relative grid h-20 w-32 place-items-end justify-center">
            {hidden === 0 && <div className={cx('mb-1 flex w-24 flex-wrap justify-center gap-1.5 transition-opacity duration-300', !up && 'opacity-0')}>{[1, 3, 3, 4, 6].map((d, i) => <Die key={i} value={d} size={26} />)}</div>}
            <span className="absolute inset-0 grid place-items-center transition-[translate,rotate] duration-500" style={hidden === 0 && up ? { translate: '22px -46px', rotate: '18deg' } : undefined}><Cup size={76} /></span>
          </div>
          <span className="text-sm font-semibold">{hidden === 0 ? TEXT.myCup : 'Theirs'}</span>
        </div>
      ))}
    </div>
  );
}

const BIDS: [number, Face][] = [[3, 5], [3, 6], [4, 2]];
function BidScene(): ReactElement {
  const at = useBeat(BIDS.length + 1, 1100);
  return (
    <ol className="flex flex-col items-start gap-2">
      {BIDS.map(([q, f], i) => (
        <li key={i} className={cx('rounded-card border-2 bg-surface px-4 py-1.5 font-display text-xl font-bold shadow-card transition-opacity duration-300', i === Math.min(at, 2) ? 'border-primary' : 'border-line', i > at && 'opacity-0')} style={{ marginLeft: i * 30 }}>
          {capital(some(q, f))}
        </li>
      ))}
    </ol>
  );
}

const CUPS = [[1, 2, 5, 5, 6], [3, 4, 5, 6]] as const;
function LiftScene(): ReactElement {
  const n = Math.min(useBeat(8, 520), 4);
  return (
    <div className="flex flex-col items-center gap-3">
      <Row dice={CUPS[0]} size={34} face={5} upTo={n} />
      <Row dice={CUPS[1]} size={34} face={5} upTo={n - 3} />
      <p className="text-center font-display text-lg leading-tight font-bold">{capital(some(4, 5))}? <span className="text-ink-2">{n === 0 ? '…' : `${capital(count(n))}${n === 4 ? '. The bid holds.' : '…'}`}</span></p>
    </div>
  );
}

function WildScene(): ReactElement {
  const at = useBeat(3, 1200);
  const steps: [string, string][] = [[some(3, 5), some(2, 1)], [some(2, 1), some(5, 2)]];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-center gap-2">{FACES.slice(1).map((f) => <Die key={f} value={f} size={30} />)}<span className="self-center font-bold">=</span><span className="relative"><Die value={1} size={30} /><Badge mark="wild" size={30} /></span></div>
      {steps.map(([from, to], i) => (
        <p key={from} className={cx('flex items-center justify-center gap-2 font-display text-lg font-bold transition-opacity duration-300', i > at && 'opacity-30')}>
          <span className="rounded-pill border-2 border-line bg-surface px-3 py-0.5">{from}</span><span aria-hidden="true">→</span><span className="rounded-pill border-2 border-primary bg-surface px-3 py-0.5">{to}</span>
        </p>
      ))}
    </div>
  );
}

const SCENES: Record<DemoId, () => ReactElement> = { peek: PeekScene, bid: BidScene, lift: LiftScene, wild: WildScene };

export function Demo({ id }: { id: DemoId }): ReactElement {
  const Scene = SCENES[id];
  return <div role="img" aria-label={DEMO_LABELS[id]} className="grid size-full place-items-center"><div aria-hidden="true"><Scene /></div></div>;
}
