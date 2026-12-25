// How much research sits behind a pattern: label and note, always together.
import { useId, useState } from 'react';
import { BASIS_LABEL } from '../copy';
import type { BreathPattern } from '../types';

/** `expanded` shows the note at once; otherwise a tap on the chip opens it in place. */
export function BasisChip({ pattern, expanded }: { pattern: BreathPattern; expanded?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const label = BASIS_LABEL[pattern.basis];
  const pill = 'inline-flex items-center gap-1.5 rounded-pill bg-cove-soft px-3 py-1 text-[0.8125rem] font-bold text-cove';
  const marks = { 'well-studied': 3, promising: 2, traditional: 1 }[pattern.basis];
  const pips = (
    <svg width="17" height="8" viewBox="0 0 17 8" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={2.6 + i * 5.9} cy="4" r="1.9" fill={i < marks ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.1" />
      ))}
    </svg>
  );
  if (expanded) {
    return (
      <div className="flex flex-col items-start gap-1.5">
        <span className={pill}>
          {pips}
          {label}
        </span>
        <p className="text-sm leading-snug text-ink-2">{pattern.basisNote}</p>
      </div>
    );
  }
  return (
    <span className="inline-flex max-w-full flex-col items-center">
      <button
        type="button"
        className="inline-flex min-h-11 items-center"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={pill}>
          {pips}
          {label}
        </span>
      </button>
      <span id={id} hidden={!open} className="pb-1 text-center text-sm leading-snug text-ink-2">
        {pattern.basisNote}
      </span>
      {!open && <span className="sr-only">{pattern.basisNote}</span>}
    </span>
  );
}
