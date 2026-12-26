// One die with its states (held, locked, ghost ring, glow) and the two layers the animations move. Internal:
// Die and DiceTray both draw through it. Sizes come from the CSS variable --die, set by whoever lays it out.
import { motion } from 'motion/react';
import type { ReactElement, Ref } from 'react';
import { cx } from '@/core/ui';
import { DieArt, LockGlyph } from './DieArt';
import { GLOW_TOKEN, KEPT_OPACITY } from './skins';
import type { DiceSkinId } from './types';

/** A crisp edge that reads on any page, then the light it gives off. */
const GLOW = `0 0 0 2px var(--color-${GLOW_TOKEN}), 0 0 12px 4px color-mix(in srgb, var(--color-${GLOW_TOKEN}) 45%, transparent)`;

export interface DieShapeProps {
  value: number;
  skin: DiceSkinId;
  numerals?: boolean;
  held?: boolean;
  locked?: boolean;
  dimmed?: boolean;
  glow?: boolean;
  ghostHeld?: boolean;
  /** Resting turn in degrees. Held and locked dice sit square. */
  tilt?: number;
  /** In the air: no shadow, and position changes do not ease. */
  airborne?: boolean;
  /** A face to show underneath while `value` fades in over it. */
  under?: number | null;
  /** No scale-in for the lock badge. */
  still?: boolean;
  hopRef?: Ref<HTMLSpanElement>;
  spinRef?: Ref<HTMLSpanElement>;
}

export function DieShape({
  value, skin, numerals, held, locked, dimmed, glow, ghostHeld, tilt = 0, airborne, under, still, hopRef, spinRef,
}: DieShapeProps): ReactElement {
  const down = held || locked;
  const ease = airborne ? '' : 'transition-transform duration-150 ease-out';
  return (
    <span
      className={cx('relative block', ease)}
      style={{ width: 'var(--die)', height: 'var(--die)', transform: down ? 'translateY(8px)' : undefined }}
    >
      <span ref={hopRef} className="absolute inset-0 block">
        <span
          className={cx('absolute inset-0 block rounded-[22%]', ease)}
          style={{
            transform: `rotate(${down ? 0 : tilt}deg)${glow ? ' scale(1.04)' : ''}`,
            boxShadow: glow ? GLOW : undefined,
          }}
        >
          {/* The rings lie behind the art and just outside the body, so they never cross the numeral disc. */}
          {down && (
            <span className={cx('absolute -inset-[2px] rounded-[23%] border-[3px]', locked ? 'border-line-strong' : 'border-primary')} aria-hidden="true" />
          )}
          {ghostHeld && !down && (
            <span className="absolute -inset-[3px] rounded-[24%] border-2 border-dashed border-accent" aria-hidden="true" data-ghost="true" />
          )}
          {under !== null && under !== undefined && (
            <span className="absolute inset-0 block">
              <DieArt value={under} skin={skin} numerals={numerals} />
            </span>
          )}
          <span
            ref={spinRef}
            className="absolute inset-0 block"
            style={{ filter: airborne ? undefined : 'drop-shadow(0 2px 2px rgb(0 0 0 / 0.18))' }}
          >
            <span className="block size-full" style={{ opacity: locked ? KEPT_OPACITY : dimmed ? 0.45 : undefined }}>
              {/* No numbers on passing faces: spinning digits are noise, and only the real one is worth reading. */}
              <DieArt value={value} skin={skin} numerals={numerals && !airborne} />
            </span>
          </span>
        </span>
        {down && (
          <span
            className="absolute right-0 top-0 block translate-x-1/2 -translate-y-1/2"
            style={{ width: 'max(16px, calc(var(--die) * 0.32))', height: 'max(16px, calc(var(--die) * 0.32))' }}
            aria-hidden="true"
            data-badge={locked ? 'locked' : 'held'}
          >
            <motion.span
              initial={still ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.15, ease: 'easeOut' }}
              className={cx(
                'grid size-full place-items-center rounded-pill shadow-card',
                locked ? 'bg-surface-2 text-ink-3' : 'bg-primary text-primary-ink',
              )}
            >
              <LockGlyph className="block size-[68%]" />
            </motion.span>
          </span>
        )}
      </span>
    </span>
  );
}
