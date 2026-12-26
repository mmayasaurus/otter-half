import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { Button, Switch, confirmDialog } from '@/core/ui';
import { useDepthDial, useDivePact } from '../hooks';
import { COPY } from '../text';
import type { Depth } from '../types';
import { DepthBadge } from './DepthBadge';
import { usePeople } from './people';
import './prompts.css';

type Minutes = 5 | 10 | 15 | 25;
type Mode = 'two-phones' | 'one-phone';
export const HOLD_MS = 1200;
export const WINDOW_MS = 30_000;

/** The one way to Dive: both choose it, for one sitting. */
export function DivePact({ slot, mode, minutes }: { slot: string; mode: Mode; minutes: Minutes }): ReactElement {
  return <DivePactView pact={useDivePact(slot, mode)} mode={mode} minutes={minutes} normal={useDepthDial().effective} />;
}

export function DivePactView({ pact, mode, minutes, normal }: {
  pact: ReturnType<typeof useDivePact>; mode: Mode; minutes: Minutes; normal: Depth;
}): ReactElement {
  if (minutes < 15) return <p className="rounded-control bg-surface-2 px-4 py-3 text-base text-ink-2">{COPY.diveShort}</p>;
  if (mode === 'two-phones') {
    return (
      <div className="flex flex-col gap-2">
        <Switch label="I'm up for a Dive tonight" value={pact.mine} onChange={pact.setMine} />
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-2" role="status">
          {"Tonight's depth:"} <DepthBadge depth={pact.agreed ? 4 : normal} size="sm" />
        </p>
      </div>
    );
  }
  return <OnePhonePact pact={pact} />;
}

/** Hold, hold, and the light goes down for a moment. Only when it happens here: not again after a reload. */
function OnePhonePact({ pact }: { pact: ReturnType<typeof useDivePact> }): ReactElement {
  const still = useReducedMotion();
  const [dusk, setDusk] = useState(false);
  if (!pact.agreed) {
    return <OnePhone onBoth={() => {
      setDusk(!still);
      pact.confirmBoth();
    }} />;
  }
  return (
    <>
      {dusk && createPortal(<span className="pk-dusk bg-ink dark:bg-bg" aria-hidden="true" onAnimationEnd={() => setDusk(false)} />, document.body)}
      <div className="pk-dive bg-ink text-surface dark:bg-surface-2 dark:text-ink" data-agreed="true" role="status">
        <Lantern />
        <p className="font-display text-xl">You both chose a Dive</p>
        <p className="text-base">Go gently. You can surface whenever you like.</p>
        <Button variant="secondary" size="sm" className="mt-2 self-start" onClick={pact.clear}>Not tonight after all</Button>
      </div>
    </>
  );
}

function Lantern(): ReactElement {
  return (
    <svg className="pk-dive__lantern" width="40" height="52" viewBox="0 0 40 52" aria-hidden="true">
      <path d="M13 9q7-9 14 0M20 5v6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 14h22l-3 28H12Z" fill="var(--oh-select)" />
      <path d="M20 21q6 7 3 12-3 3.5-6 0-3-5 3-12Z" fill="var(--oh-surface)" opacity=".85" />
      <path d="M7 13h26M10 43h20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const NOBODY = { mine: false, theirs: false };

function OnePhone({ onBoth }: { onBoth(): void }): ReactElement {
  const { me, partner } = usePeople();
  const [held, setHeld] = useState(NOBODY);
  const latest = useRef(NOBODY);                       // two people hold at once: each hold must see what the other one did
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(expiry.current), []);
  const show = (next: typeof NOBODY): void => {
    latest.current = next;
    setHeld(next);
  };
  const done = (who: 'mine' | 'theirs'): void => {
    show({ ...latest.current, [who]: true });
    haptics.medium();
    clearTimeout(expiry.current);
    if (latest.current.mine && latest.current.theirs) onBoth();
    else expiry.current = setTimeout(() => show(NOBODY), WINDOW_MS);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-base text-ink">{COPY.diveAsk}</p>
      <div className="grid grid-cols-2 gap-3">
        <HoldButton name={me?.name ?? 'Me'} held={held.mine} onHeld={() => done('mine')} />
        <HoldButton name={partner?.name ?? 'My partner'} held={held.theirs} onHeld={() => done('theirs')} />
      </div>
      <p className="text-sm text-ink-2">Each of you: press and hold your own name.</p>
    </div>
  );
}

function HoldButton({ name, held, onHeld }: { name: string; held: boolean; onHeld(): void }): ReactElement {
  const [down, setDown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const stop = (): void => {
    clearTimeout(timer.current);
    setDown(false);
  };
  return (
    <button
      type="button" className="pk-hold" data-down={down} data-held={held} aria-label={held ? `${name} said yes` : `${name}: hold to say yes`} aria-disabled={held}
      onPointerDown={(e) => {
        if (held || e.button !== 0) return;
        setDown(true);
        timer.current = setTimeout(() => {
          setDown(false);
          onHeld();
        }, HOLD_MS);
      }}
      onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (held || e.detail !== 0) return;                    // a key press or switch control: ask instead of holding
        void confirmDialog({ title: `${name}, do you want a Dive tonight?`, confirmLabel: 'Yes, dive', cancelLabel: 'Not tonight' })
          .then((yes) => (yes ? onHeld() : undefined));
      }}
    >
      <span className="pk-hold__tide" aria-hidden="true" />
      <span className="relative flex min-w-0 items-center justify-center gap-1.5">{held && <Check size={18} strokeWidth={3} aria-hidden="true" />}<span className="min-w-0 leading-tight [overflow-wrap:anywhere]">{name}</span></span>
    </button>
  );
}
