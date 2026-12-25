import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import { haptics } from '@/core/fx';
import { Button, Switch, confirmDialog } from '@/core/ui';
import { useDepthDial, useDivePact } from '../hooks';
import { COPY, DEPTHS } from '../text';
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
  return pact.agreed ? (
    <div className="pk-dive" data-agreed="true">
      <p className="font-display text-xl">You both chose a Dive</p>
      <p className="text-base">Go gently. You can surface whenever you like.</p>
      <Button variant="secondary" size="sm" className="mt-1 self-start" onClick={pact.clear}>Not tonight after all</Button>
    </div>
  ) : <OnePhone onBoth={pact.confirmBoth} />;
}

function OnePhone({ onBoth }: { onBoth(): void }): ReactElement {
  const { me, partner } = usePeople();
  const [held, setHeld] = useState<{ mine: boolean; theirs: boolean }>({ mine: false, theirs: false });
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(expiry.current), []);
  const done = (who: 'mine' | 'theirs'): void => {
    const next = { ...held, [who]: true };
    haptics.medium();
    clearTimeout(expiry.current);
    setHeld(next);
    if (next.mine && next.theirs) onBoth();
    else expiry.current = setTimeout(() => setHeld({ mine: false, theirs: false }), WINDOW_MS);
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
      <span className="relative flex min-w-0 items-center justify-center gap-1.5">{held && <Check size={18} strokeWidth={3} aria-hidden="true" />}<span className="min-w-0 truncate">{name}</span></span>
    </button>
  );
}
