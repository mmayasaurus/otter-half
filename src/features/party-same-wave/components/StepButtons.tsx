// The marker without a drag (spec 3.3, 9): four real buttons; press and hold repeats.
import { useEffect, useRef } from 'react';
import { MARK_MAX, MARK_MIN } from '../config';

const STEPS = [-5, -1, 1, 5] as const;
const HOLD_AFTER_MS = 400;
const REPEAT_MS = 120;

export function StepButtons(p: { value: number; onChange: (pos: number) => void }) {
  const latest = useRef(p);
  latest.current = p;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const stop = (): void => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => stop, []);

  const by = (n: number): void => latest.current.onChange(Math.min(MARK_MAX, Math.max(MARK_MIN, latest.current.value + n)));
  const hold = (n: number): void => {
    stop();
    held.current = false;
    const again = (): void => { held.current = true; by(n); timer.current = setTimeout(again, REPEAT_MS); };
    timer.current = setTimeout(again, HOLD_AFTER_MS);
  };
  return (
    <div role="group" aria-label="Move the marker" className="flex flex-wrap gap-2">
      {STEPS.map((n) => (
        <button key={n} type="button" aria-label={`${Math.abs(n)} to the ${n < 0 ? 'left' : 'right'}`}
          onPointerDown={(e) => { if (e.button === 0) hold(n); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
          onClick={() => { if (held.current) held.current = false; else by(n); }}
          className="nums min-h-12 min-w-16 flex-1 touch-manipulation select-none rounded-control border-2 border-line bg-surface text-lg font-extrabold text-ink shadow-card active:translate-y-px active:bg-surface-2">
          {n < 0 ? `−${-n}` : `+${n}`}
        </button>
      ))}
    </div>
  );
}
