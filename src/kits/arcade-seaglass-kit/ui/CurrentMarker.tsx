import { useEffect, useRef, type ReactElement } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { pulse } from '@/core/fx';
import type { CurrentSpec } from '../types';

/** Which row drifts, which way, and a pip for every swap left until it does. */
export function CurrentMarker({ spec, movesUntil }: { spec: CurrentSpec; movesUntil: number }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null);
  const due = movesUntil === 1;
  useEffect(() => { if (due && ref.current) pulse(ref.current); }, [due]);
  const Arrow = spec.dir === 1 ? ArrowRight : ArrowLeft;
  return (
    <span
      ref={ref}
      data-testid="sg-current"
      data-due={due}
      className={`inline-flex items-center gap-2 rounded-pill px-3 py-1.5 font-display text-base font-bold text-ink shadow-card ${due ? 'bg-warn-soft ring-2 ring-warn' : 'bg-surface'}`}
    >
      <span aria-hidden="true" className="inline-flex items-center gap-2">
        <span>Row {spec.row + 1}</span>
        <Arrow size={18} strokeWidth={3} />
        <span className="inline-flex gap-1">
          {Array.from({ length: spec.every }, (_, i) => (
            <span key={i} className={`h-2.5 w-2.5 rounded-pill border-2 border-ink ${i < movesUntil ? 'bg-ink' : ''}`} />
          ))}
        </span>
      </span>
      <span className="sr-only">
        The current moves row {spec.row + 1} one step {spec.dir === 1 ? 'right' : 'left'} {due ? 'on the next swap' : `in ${movesUntil} swaps`}.
      </span>
    </span>
  );
}
