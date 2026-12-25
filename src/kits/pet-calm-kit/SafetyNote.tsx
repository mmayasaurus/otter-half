import { useId, useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import { SAFETY_TEXT } from './copy';
import type { SafetyKind } from './types';

/** The kit's one gentle caution. `compact` is a single line that opens to the full text in place. */
export function SafetyNote({ kind, compact }: { kind: SafetyKind; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const text = SAFETY_TEXT[kind];
  if (!compact) {
    return (
      <p className="flex items-start gap-2.5 rounded-card bg-surface-2 px-3.5 py-3 text-sm leading-snug text-ink-2">
        <Info size={18} strokeWidth={2.2} className="mt-px shrink-0" aria-hidden="true" />
        <span>{text.full}</span>
      </p>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-describedby={id}
      onClick={() => setOpen((v) => !v)}
      className="mx-auto flex min-h-11 max-w-full items-center gap-2 rounded-card px-2 py-1.5 text-left text-sm leading-snug text-ink-2"
    >
      <Info size={17} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
      <span id={id}>{open ? text.full : text.compact}</span>
      <ChevronDown size={16} className={`shrink-0 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
    </button>
  );
}
