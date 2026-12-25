import { useEffect, useRef, useState } from 'react';
import { HOME } from '../config';
import { seaState, t } from '../logic';
import { useHeld } from '../model/useFloat';
import { port } from '../port';

/** What the chip says now, or null (spec 4.13). */
export function useSeaLine(): string | null {
  const { online, pending } = port().useConnection();
  const lingering = useHeld(online && pending > 0, HOME.AT_SEA_AFTER_MS);
  const base = seaState({ online, pending, lingering, justCaughtUp: false });
  const wasShown = useRef(false);
  const [caught, setCaught] = useState(false);
  useEffect(() => {
    if (base !== null) {
      wasShown.current = true;
      setCaught(false);
      return undefined;
    }
    if (!wasShown.current || pending > 0) return undefined;
    wasShown.current = false;
    setCaught(true);
    const timer = setTimeout(() => setCaught(false), 2000);
    return () => clearTimeout(timer);
  }, [base, pending]);
  const state = base ?? (caught ? 'caught' : null);
  return state === null ? null : t(`sea.${state}`, { n: pending });
}

export function AtSeaChip({ line }: { line: string | null }) {
  if (line === null) return null;
  return (
    <p className="flex items-center gap-2 self-start rounded-pill bg-cove-soft px-3.5 py-1.5 text-[0.9rem] font-bold text-ink">
      <svg viewBox="0 0 20 12" width={18} height={11} aria-hidden="true" className="shrink-0 text-cove">
        <path d="M1 4q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0M1 9q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
      </svg>
      {line}
    </p>
  );
}
