// Code-drawn art for the kit: the scallop that seals a score, the paper boat, the crown, the kelp flag.
// Colours come from the theme's custom properties, so both themes and every tone work.
import type { ReactNode } from 'react';
import { motion } from 'motion/react';

const HINGE = { x: 60, y: 84 };

/** A fan with a scalloped rim, hinged at the bottom centre. */
function fanPath(radius: number, ribs = 7, spread = 206): string {
  const start = 90 + spread / 2;
  const at = (i: number): [number, number] => {
    const a = ((start - (spread / ribs) * i) * Math.PI) / 180;
    return [HINGE.x + radius * Math.cos(a), HINGE.y - radius * Math.sin(a) * 0.98];
  };
  const [x0, y0] = at(0);
  let d = `M${HINGE.x - 9} ${HINGE.y} L${x0.toFixed(1)} ${y0.toFixed(1)}`;
  const bump = (2 * radius * Math.sin(((spread / ribs / 2) * Math.PI) / 180)) / 1.7;
  for (let i = 1; i <= ribs; i++) {
    const [x, y] = at(i);
    d += ` A${bump.toFixed(1)} ${bump.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d} L${HINGE.x + 9} ${HINGE.y} Z`;
}

function ribLines(radius: number, ribs = 7, spread = 206): string {
  const start = 90 + spread / 2;
  let d = '';
  for (let i = 1; i < ribs; i++) {
    const a = ((start - (spread / ribs) * i) * Math.PI) / 180;
    d += `M${HINGE.x + 12 * Math.cos(a)} ${HINGE.y - 12 * Math.sin(a)} L${HINGE.x + radius * 0.93 * Math.cos(a)} ${HINGE.y - radius * 0.91 * Math.sin(a)} `;
  }
  return d;
}

/**
 * The animation library turns an SVG group about the middle of the view box and writes over any other origin, so the lid
 * is drawn with its hinge there and the group around it moves it back down.
 */
const VIEW = { w: 120, h: 103 };
const LID_SHIFT = HINGE.y - VIEW.h / 2;

const FAN = fanPath(48);
const RIBS = ribLines(48);

export interface ClamProps {
  open: boolean;
  /** Skip the hinge animation. */
  still?: boolean;
  wobble?: boolean;
  size?: number;
  /** Shown inside once open (a score). */
  children?: ReactNode;
  className?: string;
}

/** A scallop that is either snapped shut or lying open with something inside. Decorative: say it in words too. */
export function Clam({ open, still, wobble, size = 112, children, className }: ClamProps) {
  return (
    <span className={`relative inline-block ${className ?? ''}`} style={{ width: size, height: size * 0.86 }} aria-hidden={children ? undefined : 'true'}>
      <motion.svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} width={size} height={size * 0.86} aria-hidden="true" className="absolute inset-0 overflow-visible"
        animate={wobble && !still ? { rotate: [0, -5, 5, -4, 4, 0] } : { rotate: 0 }}
        transition={{ duration: 0.4 }}
      >
        <ellipse cx="60" cy="96" rx="40" ry="5" fill="var(--oh-ink)" opacity="0.1" />
        {/* back shell, seen from the inside */}
        <path d={FAN} fill="var(--oh-surface)" stroke="var(--oh-tone)" strokeWidth="3" strokeLinejoin="round" />
        <path d={RIBS} stroke="var(--oh-tone)" strokeWidth="1.5" strokeLinecap="round" opacity="0.22" />
        {/* front shell folds down over the hinge */}
        <g transform={`translate(0 ${LID_SHIFT})`}>
          <motion.g
            initial={false}
            animate={{ scaleY: open ? -0.24 : 1 }}
            transition={still ? { duration: 0 } : open ? { type: 'spring', stiffness: 210, damping: 15 } : { duration: 0.2, ease: 'easeIn' }}
            style={{ transformBox: 'view-box' }}
          >
            <g transform={`translate(0 ${-LID_SHIFT})`}>
              <path d={FAN} fill="var(--oh-tone)" stroke="color-mix(in srgb, var(--oh-tone) 70%, var(--oh-ink))" strokeWidth="3" strokeLinejoin="round" />
              <path d={RIBS} stroke="var(--oh-tone-ink)" strokeWidth="2.5" strokeLinecap="round" opacity="0.4" />
            </g>
          </motion.g>
        </g>
        <path d={`M${HINGE.x - 13} ${HINGE.y - 3} q13 -7 26 0 l-4 9 q-9 5 -18 0 z`} fill="color-mix(in srgb, var(--oh-tone) 74%, var(--oh-ink))" />
      </motion.svg>
      {children !== undefined && (
        <span className="absolute inset-x-0 top-[32%] flex h-[42%] items-center justify-center">{children}</span>
      )}
    </span>
  );
}

/** A folded paper boat that carries the game's icon off to the right. */
export function PaperBoat({ icon, still }: { icon: string; still?: boolean }) {
  return (
    <span className="relative block h-28 w-full overflow-hidden" aria-hidden="true">
      <motion.span
        className="absolute bottom-3 left-1/2 block w-32"
        initial={still ? { x: '-50%' } : { x: '-120%' }}
        animate={still ? { x: '-50%' } : { x: ['-120%', '-50%', '-42%'], rotate: [-3, 2, 0] }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
      >
        <svg viewBox="0 0 130 84" className="block w-full">
          <path d="M65 6 L92 52 H38 Z" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M65 6 V52 H38 Z" fill="var(--oh-surface-2)" stroke="var(--oh-line-strong)" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M8 46 L38 52 H92 L122 46 L100 78 H30 Z" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <span className="absolute inset-x-0 bottom-0.5 text-center text-lg leading-6">{icon}</span>
      </motion.span>
      <svg viewBox="0 0 320 24" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-5 w-full">
        <path d="M0 10 q20 -12 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V24 H0 Z" fill="var(--oh-tone)" opacity="0.35" />
        <path d="M-20 15 q20 -10 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V24 H-20 Z" fill="var(--oh-tone)" opacity="0.5" />
      </svg>
    </span>
  );
}

/** Marks a raft best. Always paired with words. */
export function Crown({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 20" width={size} height={(size * 20) / 24} className={className} aria-hidden="true">
      <path d="M2 5 L7.5 10 L12 2 L16.5 10 L22 5 L20 17 H4 Z" fill="var(--oh-shell)" stroke="color-mix(in srgb, var(--oh-shell) 65%, var(--oh-ink))" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="1.8" fill="var(--oh-shell-ink)" opacity="0.75" />
    </svg>
  );
}

/** Three slow bubbles of sleep. */
export function Zs({ still }: { still?: boolean }) {
  return (
    <span className="pointer-events-none absolute -right-3 -top-3 font-display text-ink-2" aria-hidden="true">
      {['text-xs', 'text-base', 'text-xl'].map((size, i) => (
        <motion.span
          key={size} className={`absolute ${size}`} style={{ left: i * 9, top: -i * 13 }}
          initial={{ opacity: still ? 0.8 : 0, y: 4 }}
          animate={still ? { opacity: 0.8, y: 0 } : { opacity: [0, 1, 0], y: [4, 0, -5] }}
          transition={still ? { duration: 0.15 } : { duration: 2.4, delay: i * 0.5, repeat: Infinity }}
        >
          z
        </motion.span>
      ))}
    </span>
  );
}
