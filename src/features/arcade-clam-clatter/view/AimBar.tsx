// "Launch with a button": two nudges, a slider that reads its angle, and Launch. No drag is ever needed.
import { useEffect, useRef } from 'react';
import type { Ref } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, IconButton, Slider } from '@/core/ui';
import { copy } from '../content';
import { AIM_NUDGE, degreesOf } from '../logic/aim';
import { AIM_MAX } from '../logic/constants';

const HOLD_MS = 350;
const REPEAT_MS = 80;

/** One step per tap, and one every 80 ms while held. */
function Nudge({ by, label, disabled, onNudge }: { by: number; label: string; disabled: boolean; onNudge: (by: number) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const latest = useRef(onNudge);
  latest.current = onNudge;
  const stop = (): void => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  const start = (): void => {
    held.current = false;
    stop();
    const again = (): void => {
      held.current = true;
      latest.current(by);
      timer.current = setTimeout(again, REPEAT_MS);
    };
    timer.current = setTimeout(again, HOLD_MS);
  };
  return (
    <IconButton
      label={label} variant="soft" disabled={disabled} icon={by < 0 ? ChevronLeft : ChevronRight}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onClick={() => {
        if (!held.current) onNudge(by); // the end of a long press has already nudged
        held.current = false;
      }}
    />
  );
}

export function AimBar({ aim, disabled, confirmLabel, onAim, onNudge, onConfirm, ref }: {
  aim: number; disabled: boolean; confirmLabel: string; onAim: (aim: number) => void; onNudge: (by: number) => void; onConfirm: () => void; ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className="flex h-14 flex-none touch-manipulation items-center gap-1 px-2" data-testid="cc-aimbar">
      <Nudge by={-AIM_NUDGE} label={copy.aim.left} disabled={disabled} onNudge={onNudge} />
      <Slider
        className="min-w-0 flex-1" label={copy.aim.label} hideLabel min={-AIM_MAX} max={AIM_MAX} step={1} value={aim} onChange={onAim} disabled={disabled}
        showValue={false} formatValue={(value) => copy.aim.reads(degreesOf(value))}
      />
      <Nudge by={AIM_NUDGE} label={copy.aim.right} disabled={disabled} onNudge={onNudge} />
      <Button className="ml-1" disabled={disabled} onClick={onConfirm} data-testid="cc-launch">{confirmLabel}</Button>
    </div>
  );
}
