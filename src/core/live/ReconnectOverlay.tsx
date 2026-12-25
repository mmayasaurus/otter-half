// Shown over a running game when a phone drops: says who is missing, counts down to what happens next, and
// offers a way on (carry on solo) and a way out (leave).
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNav } from '@/core/nav';
import { Button, OtterAvatar, toast } from '@/core/ui';
import { useSyncedClock } from './clock';
import type { LiveSession } from './useLiveSession';

export interface ReconnectOverlayProps {
  /** Any live session. The overlay shows itself while the round is paused and hides again on its own. */
  session: LiveSession<any, any, any>;
  /** "Leave the game". Default: go back one screen. */
  onLeave?: () => void;
  /** How long a pause must last before the overlay appears, so a one-second blip stays invisible. Default 400 ms. */
  delayMs?: number;
}

export function ReconnectOverlay({ session, onLeave, delayMs = 400 }: ReconnectOverlayProps) {
  const nav = useNav();
  const { paused, waitingFor, dropDeadline, partner, me, onDrop, phase, solo, round } = session;
  const name = partner?.name ?? 'your partner';

  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!paused) {
      setShown(false);
      return undefined;
    }
    const timer = setTimeout(() => setShown(true), Math.max(0, delayMs));
    return () => clearTimeout(timer);
  }, [paused, delayMs]);

  // The wait ran out (or was skipped) and the round went on alone: say so once.
  const before = useRef({ solo, round });
  useEffect(() => {
    const prev = before.current;
    before.current = { solo, round };
    if (prev.round === round && !prev.solo && solo && (phase === 'playing' || phase === 'countdown')) {
      toast(`${name} drifted off — you're playing solo now`);
    }
  }, [solo, round, phase, name]);

  const open = shown && paused;
  const time = useSyncedClock(4, open && dropDeadline !== null);
  const left = dropDeadline === null ? null : Math.max(0, Math.ceil((dropDeadline - time) / 1000));

  const titleId = useId();
  const bodyId = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus({ preventScroll: true });
    return () => previous?.focus({ preventScroll: true });
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  let title = 'Paused';
  let body = 'Picking up again in a moment.';
  if (waitingFor === 'partner') {
    title = `Waiting for ${name}`;
    body = 'Their phone lost the thread. The game is frozen exactly where it was.';
  } else if (waitingFor === 'me') {
    title = 'Reconnecting…';
    body = 'This phone lost its connection. The game is frozen exactly where it was.';
  }
  const canGoSolo = waitingFor !== null && onDrop === 'solo';
  const next = left === null ? null : onDrop === 'solo' ? `Carrying on solo in ${left} s` : `The round ends in ${left} s`;

  return createPortal(
    <div className="fixed inset-0 z-[65] flex items-center justify-center px-5 pt-safe pb-safe">
      <div className="absolute inset-0 bg-scrim" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="relative flex w-full max-w-[21.5rem] flex-col items-center gap-3 rounded-card border border-line bg-surface p-5 text-center shadow-pop outline-none"
      >
        <OtterAvatar look={waitingFor === 'partner' ? partner?.otter : me.otter} size={92} mood="sleepy" />
        <h2 id={titleId} className="font-display text-2xl font-semibold text-ink">
          {title}
        </h2>
        <p id={bodyId} className="text-ink-2">
          {body}
        </p>
        {next !== null && <p className="rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold tabular-nums text-ink-2">{next}</p>}
        <div className="mt-1 flex w-full flex-col gap-2">
          {canGoSolo && (
            <Button block onClick={() => session.continueSolo()}>
              Carry on solo now
            </Button>
          )}
          <Button block variant={canGoSolo ? 'ghost' : 'secondary'} onClick={onLeave ?? nav.back}>
            Leave the game
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
