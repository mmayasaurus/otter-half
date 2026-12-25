// "Not synced yet", drawn as three small crests; a tick for 600 ms once it lands (spec 4.12).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import '../ui/kit.css';
import { COPY } from '../content/copy';

export const SYNC_TICK_MS = 600;

export function SyncWave({ pending, size = 16 }: { pending: boolean; size?: number }): ReactElement | null {
  const reduced = useReducedMotion();
  const was = useRef(pending);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const justLanded = was.current && !pending;
    was.current = pending;
    if (!justLanded || reduced) {
      setLanded(false);
      return;
    }
    setLanded(true);
    const timer = setTimeout(() => setLanded(false), SYNC_TICK_MS);
    return () => clearTimeout(timer);
  }, [pending, reduced]);

  if (!pending && !landed) return null;
  return (
    <span className="uck-sync" role="status" aria-label={pending ? COPY.syncPending : 'Synced'} data-pending={pending ? 'true' : 'false'}>
      <svg viewBox="0 0 16 10" width={size} height={(size * 10) / 16} aria-hidden="true">
        {pending ? (
          <>
            <path className="crest" d="M1 6.5Q2.8 2.5 5 5.5" />
            <path className="crest" d="M5.8 6.5Q7.6 2.5 9.8 5.5" />
            <path className="crest" d="M10.6 6.5Q12.4 2.5 15 5.5" />
          </>
        ) : (
          <path className="tick" d="M3.5 5.200L6.8 8.300L12.8 1.8" />
        )}
      </svg>
    </span>
  );
}
