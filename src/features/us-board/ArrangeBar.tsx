// Every drag as a button (spec 3.3).
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BringToFront, Check, Maximize2, Minimize2, PinOff, RotateCw } from 'lucide-react';
import { NUDGE } from './layout';

export interface ArrangeActions {
  nudge(dx: number, dy: number): void;
  resize(factor: number): void;
  tilt(): void;
  toFront(): void;
  unpin(): void;
  done(): void;
}
export const SMALLER = 0.88;
export const BIGGER = 1.12;

function Tool({ label, icon, text, onPress, repeat = false }: { label: string; icon: ReactNode; text?: string; onPress(): void; repeat?: boolean }): ReactElement {
  const latest = useRef(onPress);
  latest.current = onPress;
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const held = useRef(false);
  const stop = (): void => clearInterval(timer.current);
  useEffect(() => stop, []);
  const start = (): void => {
    if (!repeat) return;
    held.current = false;
    let waited = 0;
    stop();
    timer.current = setInterval(() => {
      waited += 120;
      if (waited < 360) return; // a tap is one step; holding repeats
      held.current = true;
      latest.current();
    }, 120);
  };
  return (
    <button
      type="button" aria-label={label} title={label}
      className="grid min-h-11 min-w-11 flex-1 place-items-center rounded-control bg-surface-2 px-1 text-ink transition-transform duration-100 active:scale-90 motion-reduce:transition-none [&_svg]:h-5 [&_svg]:w-5"
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onClick={() => {
        if (held.current) held.current = false;
        else onPress();
      }}
    >
      {icon}
      {text && <span className="text-[0.7rem] font-bold leading-none text-ink-2">{text}</span>}
    </button>
  );
}

export function ArrangeBar({ nudge, resize, tilt, toFront, unpin, done }: ArrangeActions): ReactElement {
  return (
    <div role="toolbar" aria-label="Arrange this pin" className="usb-fade absolute inset-x-2 bottom-2 z-[1] rounded-card bg-surface p-2 shadow-pop">
      <div className="flex gap-1.5">
        <Tool label="Move left" icon={<ArrowLeft aria-hidden="true" />} onPress={() => nudge(-NUDGE, 0)} repeat />
        <Tool label="Move up" icon={<ArrowUp aria-hidden="true" />} onPress={() => nudge(0, -NUDGE)} repeat />
        <Tool label="Move down" icon={<ArrowDown aria-hidden="true" />} onPress={() => nudge(0, NUDGE)} repeat />
        <Tool label="Move right" icon={<ArrowRight aria-hidden="true" />} onPress={() => nudge(NUDGE, 0)} repeat />
        <button type="button" className="flex min-h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-control bg-primary px-3 font-bold text-primary-ink active:scale-95" onClick={done}>
          <Check aria-hidden="true" className="h-5 w-5" strokeWidth={2.8} /> Done
        </button>
      </div>
      <div className="mt-1.5 flex gap-1.5">
        <Tool label="Smaller" text="Smaller" icon={<Minimize2 aria-hidden="true" />} onPress={() => resize(SMALLER)} repeat />
        <Tool label="Bigger" text="Bigger" icon={<Maximize2 aria-hidden="true" />} onPress={() => resize(BIGGER)} repeat />
        <Tool label="Tilt" text="Tilt" icon={<RotateCw aria-hidden="true" />} onPress={tilt} />
        <Tool label="To front" text="To front" icon={<BringToFront aria-hidden="true" />} onPress={toFront} />
        <Tool label="Unpin" text="Unpin" icon={<PinOff aria-hidden="true" />} onPress={unpin} />
      </div>
    </div>
  );
}
