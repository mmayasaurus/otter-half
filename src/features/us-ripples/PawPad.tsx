// The big round pad (spec 3.9): press and hold with a finger or with Space / Enter, or tap to hold.
import { useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { WARM_MS } from './constants';
import { Paw } from './Paw';
import type { SqueezeView } from './squeeze';

export function PawPad({ color, holding, view, tapMode, describedBy, onPress, onRelease }: {
  color: string;
  holding: boolean;
  view: SqueezeView;
  tapMode: boolean;
  describedBy: string;
  onPress: () => void;
  onRelease: () => void;
}): ReactElement {
  const reduced = useReducedMotion();
  const pointer = useRef<number | null>(null);
  const warm = holding && view.phase === 'alone';
  const linked = view.phase === 'linked' || view.phase === 'complete';

  const down = (e: PointerEvent<HTMLButtonElement>): void => {
    if (e.button !== 0 || pointer.current != null) return;
    if (tapMode) return holding ? onRelease() : onPress();
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    onPress();
  };
  const up = (e: PointerEvent<HTMLButtonElement>): void => {
    if (tapMode || pointer.current !== e.pointerId) return;
    pointer.current = null;
    onRelease();
  };
  // Assistive technology clicks without a pointer. Clicks that follow a real press (detail 1 and up) were handled above.
  const click = (e: MouseEvent<HTMLButtonElement>): void => {
    if (e.detail !== 0) return;
    if (holding) onRelease();
    else onPress();
  };
  const isKey = (e: KeyboardEvent): boolean => e.key === ' ' || e.key === 'Enter';
  const keyDown = (e: KeyboardEvent): void => {
    if (!isKey(e)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (tapMode && holding) onRelease();
    else onPress();
  };
  const keyUp = (e: KeyboardEvent): void => {
    if (!isKey(e)) return;
    e.preventDefault();
    if (!tapMode) onRelease();
  };
  const style: CSSProperties = {
    touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', WebkitTapHighlightColor: 'transparent',
    background: `color-mix(in oklab, ${color} ${holding ? 34 : 20}%, var(--oh-surface))`, borderColor: color,
  };

  return (
    <motion.button
      type="button" aria-label="Paw pad" aria-pressed={holding} aria-describedby={describedBy}
      className="relative grid size-52 place-items-center rounded-pill border-4 shadow-pop"
      style={style}
      onPointerDown={down} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
      onClick={click} onKeyDown={keyDown} onKeyUp={keyUp} onBlur={() => { if (holding && !tapMode) onRelease(); }}
      onContextMenu={(e) => e.preventDefault()}
      animate={reduced ? { scale: 1 } : holding ? { scale: 0.95 } : { scale: [1, 1.025, 1] }}
      transition={reduced || holding ? { duration: 0.18 } : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" className="absolute -inset-3 size-[calc(100%+1.5rem)] -rotate-90">
        <circle cx="50" cy="50" r="48" fill="none" stroke="var(--oh-line)" strokeWidth="2" opacity={warm ? 1 : 0} />
        {warm ? (
          <motion.circle cx="50" cy="50" r="48" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: WARM_MS / 1000, ease: 'linear' }} />
        ) : null}
      </svg>
      <motion.span
        key={linked ? `${view.sid}:${view.beat}` : 'rest'} className="grid place-items-center dark:brightness-150"
        initial={false} animate={linked ? (reduced ? { opacity: [0.5, 1] } : { scale: [1, 1.14, 0.98, 1.06, 1] }) : { scale: 1, opacity: 1 }}
        transition={{ duration: linked ? 0.5 : 0.2 }}
      >
        <Paw color={color} size={128} warm={holding} />
      </motion.span>
    </motion.button>
  );
}
