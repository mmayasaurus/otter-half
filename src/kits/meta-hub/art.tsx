// Small drawings: the compass, a bottle, shells and the kelp ribbon. All colours are theme tokens.
import type { CSSProperties, ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { HubFeature, Pillar } from './types';

const SOFT: Record<Pillar, string> = { cove: 'bg-cove-soft', together: 'bg-together-soft', play: 'bg-play-soft', adventure: 'bg-adventure-soft' };

/** A feature's emoji on a soft patch of its pillar's colour. */
export function FeatureIcon({ feature, size }: { feature: Pick<HubFeature, 'icon' | 'pillar'>; size: number }): ReactElement {
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-[32%]', SOFT[feature.pillar])} style={{ width: size, height: size, fontSize: size * 0.56 }} aria-hidden="true">
      {feature.icon}
    </span>
  );
}

/** `angle` in degrees, 0 = up. `seconds` is how long the needle takes to get there. */
export function Compass({ size = 40, angle = 0, seconds, className }: { size?: number; angle?: number; seconds?: number; className?: string }): ReactElement {
  const reduced = useReducedMotion();
  const move = reduced ? { duration: 0 } : seconds ? { duration: seconds, ease: [0.2, 0.7, 0.2, 1] as const } : { type: 'spring' as const, duration: 0.18, bounce: 0.2 };
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cx('shrink-0', className)} aria-hidden="true">
      <circle cx="50" cy="50" r="47" className="fill-shell" />
      <circle cx="50" cy="50" r="40" className="fill-surface" />
      <circle cx="50" cy="50" r="33" fill="none" strokeWidth="1.5" strokeDasharray="1.5 7.14" className="stroke-line-strong" />
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d="M50 13 L53.5 22 L46.5 22 Z" transform={`rotate(${a} 50 50)`} className="fill-shell" />
      ))}
      <motion.g initial={false} animate={{ rotate: angle }} transition={move} style={{ transformBox: 'view-box', transformOrigin: '50% 50%' } as CSSProperties}>
        <path d="M50 18 L58 50 L42 50 Z" className="fill-accent" />
        <path d="M50 82 L58 50 L42 50 Z" className="fill-primary" />
      </motion.g>
      <circle cx="50" cy="50" r="5" className="fill-surface stroke-line-strong" strokeWidth="2" />
    </svg>
  );
}

/** A corked bottle with a note in it, in the sender's colour. */
export function Bottle({ size = 16, color }: { size?: number; color?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <g transform="rotate(35 12 12)">
        <rect x="10" y="1" width="4" height="3.4" rx="1" className="fill-shell" />
        <path d="M9.8 4.4h4.4v3.2c0 1 2.8 2 2.8 4.9v7.3c0 1.6-1 2.7-2.6 2.7H9.6C8 22.5 7 21.4 7 19.8v-7.3c0-2.9 2.8-3.9 2.8-4.9z" className="stroke-surface" strokeWidth="1.2" fill={color ?? 'var(--color-primary)'} />
        <rect x="9.3" y="12" width="5.4" height="7" rx="1.2" className="fill-surface" />
      </g>
    </svg>
  );
}

function ShellShape({ className, x = 0 }: { className: string; x?: number }): ReactElement {
  return (
    <g transform={`translate(${x} 0)`} strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M10 18.5 L7.6 16.8 C3.5 14.5 1.7 11 2.6 8 C3.6 4.7 6.7 2.5 10 2.5 C13.3 2.5 16.4 4.7 17.4 8 C18.3 11 16.5 14.5 12.4 16.8 Z" className={cx(className, 'stroke-surface')} />
      <path d="M10 16.5V6M8.6 16 5.8 7.6M11.4 16l2.8-8.4" fill="none" className="stroke-surface" />
    </g>
  );
}

/** One shell: on my shelf. Two that overlap: on ours. */
export function PinMark({ kind, size = 20 }: { kind: 'ours' | 'mine'; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <motion.svg
      key={kind} className="shrink-0" viewBox={kind === 'ours' ? '0 0 30 20' : '0 0 20 20'} height={size} width={kind === 'ours' ? size * 1.5 : size} aria-hidden="true"
      initial={reduced ? false : { y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.5 }}
    >
      <ShellShape className={kind === 'ours' ? 'fill-pearl' : 'fill-shell'} />
      {kind === 'ours' && <ShellShape className="fill-shell" x={10} />}
    </motion.svg>
  );
}

/** The kelp tag that hangs over a featured card's top edge, clear of the icon. */
export function KelpRibbon({ children }: { children: string }): ReactElement {
  return (
    <span className="pointer-events-none absolute left-5 top-0 rounded-pill bg-good px-3 py-1 text-[0.72rem] font-extrabold leading-none text-good-ink">
      {children}
    </span>
  );
}
