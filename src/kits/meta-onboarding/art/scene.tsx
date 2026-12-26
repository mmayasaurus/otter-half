// The raft and everything that floats on it: two otters behind the front log, a mast with a flag, a string of
// lanterns, water below. Otters come from the pet domain's figure when it is registered, else the avatar kit's.
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import { asLook } from '../content/otters';
import { useSlots } from '../slots';
import type { MemberId, OtterPose } from '../types';

export type OtterMood = 'happy' | 'calm' | 'excited' | 'love';

const WOOD = { light: '#d7a56d', mid: '#bd8750', dark: '#8f5f35', line: '#6d4627' };
const ROPE = '#ecd9ae';
const GLOW = '#ffcf6b';

export interface FigureProps { look: unknown; memberId?: MemberId; pose?: OtterPose; size?: number; mood?: OtterMood }
/** One otter, drawn by whoever does it best. */
export function Figure({ look, memberId, pose = 'float', size = 120, mood = 'happy' }: FigureProps): ReactElement {
  const { OtterFigure } = useSlots();
  // Below this a whole body is a smudge; a face still reads.
  if (OtterFigure && size >= 60) return <OtterFigure look={look} memberId={memberId} pose={pose} size={size} mood={mood} />;
  return <OtterAvatar look={asLook(look)} size={size} mood={mood} />;
}

export interface SceneOtter { look: unknown; color: string; memberId?: MemberId; pose?: OtterPose; mood?: OtterMood }

export function Lanterns({ lit, delay = 0 }: { lit: boolean; delay?: number }): ReactElement {
  const reduced = useReducedMotion();
  const at = [[52, 46], [98, 58], [148, 63], [212, 63], [262, 58], [308, 46]];
  return (
    <g>
      <path d="M20 26 Q100 78 180 62 Q260 78 340 26" fill="none" stroke={ROPE} strokeWidth="2.5" />
      {at.map(([x, y], i) => (
        <g key={x}>
          {lit && (
            <motion.circle
              cx={x} cy={y + 13} r="19" fill={GLOW}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.3 }}
              transition={{ delay: reduced ? 0 : delay + i * 0.14, duration: reduced ? 0.15 : 0.25 }}
            />
          )}
          <path d={`M${x - 4} ${y + 3}h8`} stroke={WOOD.line} strokeWidth="3" strokeLinecap="round" />
          <motion.rect
            x={x - 7} y={y + 4} width="14" height="18" rx="6" stroke={WOOD.line} strokeWidth="1.5"
            initial={false}
            animate={{ fill: lit ? GLOW : '#7f8a8f' }}
            transition={{ delay: reduced ? 0 : delay + i * 0.14, duration: reduced ? 0.15 : 0.2 }}
          />
        </g>
      ))}
    </g>
  );
}

const FLAG_TEXT_MAX = 146;
/** Any Raft name fits its flag: the letters get smaller first, and only then narrower. */
export function fitFlag(text: string): { size: number; length: number; fitted: boolean } {
  const natural = Array.from(text).reduce((sum, c) => sum + (c > '\u2e80' ? 14 : /[A-ZMWmw@&]/.test(c) ? 10 : /[iljtf .,'!|]/.test(c) ? 4.6 : 7.6), 0);
  if (natural <= FLAG_TEXT_MAX) return { size: 13, length: natural, fitted: false };
  return { size: Math.max(9.5, 13 * (FLAG_TEXT_MAX / natural)), length: FLAG_TEXT_MAX, fitted: true };
}

function Flag({ text, color }: { text: string; color: string }): ReactElement {
  const { size, length, fitted } = fitFlag(text);
  const width = Math.max(70, length + 24);
  return (
    <motion.g initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.45, delay: 0.2 }} style={{ originX: 0 }}>
      <path d={`M182 6h${width}l-10 13 10 13H182z`} fill={color} />
      <text x="192" y="24" fontSize={size} textLength={fitted ? length : undefined} lengthAdjust="spacingAndGlyphs" fontWeight="800" fill="#fffdf6" fontFamily="var(--font-body, inherit)">{text}</text>
    </motion.g>
  );
}

/** Wider than any phone, and deep enough for the raft to bob without lifting the sea off the edge. */
const WATER = `M-360 212q22-11 45 0${'t45 0'.repeat(23)}v40H-360z`;

export interface RaftSceneProps {
  otters: (SceneOtter | null)[];
  lit?: boolean;
  /** The lanterns are off first and come on one by one. */
  lightUp?: boolean;
  flag?: string;
  flagColor?: string;
  /** The two lean in and hold paws. */
  together?: boolean;
  height?: number;
  className?: string;
}

/** 360 units wide, anchored to the water line. `null` in `otters` leaves a dotted seat. */
export function RaftScene({ otters, lit = true, lightUp, flag, flagColor = '#c6553b', together, height = 230, className = '' }: RaftSceneProps): ReactElement {
  const reduced = useReducedMotion();
  const { OtterFigure } = useSlots();
  const size = OtterFigure ? 130 : 112;
  const seat = (i: number): number => (otters.length === 1 ? 0 : (i === 0 ? -1 : 1) * (together ? 46 : 66));
  return (
    <div className={`relative w-full overflow-hidden ${className}`} style={{ height }} aria-hidden="true">
      <motion.div
        className="absolute bottom-0 left-1/2 w-[360px]"
        style={{ height: 230, marginLeft: -180 }}
        initial={reduced ? { opacity: 0 } : { y: 14 }}
        animate={reduced ? { opacity: 1 } : { y: 0 }}
        transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 60, damping: 7 }}
      >
        <svg viewBox="0 0 360 230" className="absolute inset-0">
          <path d="M178 12v170" stroke={WOOD.dark} strokeWidth="7" strokeLinecap="round" />
          <path d="M22 24v150M338 24v150" stroke={WOOD.dark} strokeWidth="6" strokeLinecap="round" />
          {flag && <Flag text={flag} color={flagColor} />}
          <Lanterns lit={lit} delay={lightUp ? 0.25 : 0} />
          <rect x="14" y="164" width="332" height="16" rx="8" fill={WOOD.mid} />
        </svg>
        {otters.map((o, i) => (
          <motion.div
            key={o?.memberId ?? i}
            className="absolute"
            style={{ left: 180 - size / 2, bottom: OtterFigure ? 46 : 40 }}
            initial={false}
            animate={{ x: seat(i), rotate: together ? (i === 0 ? 5 : -5) : 0 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 70, damping: 11 }}
          >
            {o ? <Figure look={o.look} memberId={o.memberId} pose={o.pose ?? 'sit'} mood={o.mood} size={size} /> : (
              <svg viewBox="0 0 112 112" width={size} height={size}>
                <circle cx="56" cy="64" r="38" fill="none" stroke="var(--oh-line-strong)" strokeWidth="3" strokeDasharray="7 8" strokeLinecap="round" />
              </svg>
            )}
          </motion.div>
        ))}
        <svg viewBox="0 0 360 230" className="absolute inset-0 overflow-visible">
          <path d="M8 178h344a12 12 0 0 1 0 24H8a12 12 0 0 1 0-24z" fill={WOOD.light} />
          <path d="M8 200h344a9 9 0 0 1 0 14H8z" fill={WOOD.mid} />
          <path d="M40 186h54M126 194h70M232 186h66" stroke={WOOD.mid} strokeWidth="2.5" strokeLinecap="round" />
          {[66, 180, 294].map((x) => <path key={x} d={`M${x - 5} 177v27M${x + 3} 177v27`} stroke={ROPE} strokeWidth="5" strokeLinecap="round" />)}
          {together && otters[0] && otters[1] && (
            <g stroke="#3a2a1f" strokeOpacity=".25" strokeWidth="1.5">
              <ellipse cx="172" cy="176" rx="13" ry="9" fill={asLook(otters[0].look).fur} />
              <ellipse cx="188" cy="176" rx="13" ry="9" fill={asLook(otters[1].look).fur} />
            </g>
          )}
          <path d={WATER} fill="var(--oh-primary)" opacity=".9" />
        </svg>
      </motion.div>
    </div>
  );
}

/** Both otters camping on the beach next to a dark raft: what a browser tab shows before the move. */
export function BeachScene({ looks, waving }: { looks: [unknown, unknown]; waving?: boolean }): ReactElement {
  return (
    <div className="relative h-[190px] w-full overflow-hidden rounded-card" style={{ background: 'linear-gradient(#f3c58f, #fbe3b0 60%)' }} aria-hidden="true">
      <svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <circle cx="300" cy="44" r="20" fill={GLOW} opacity=".9" />
        <path d="M0 108h360v44H0z" fill="#33817c" />
        <path d="M0 110q22-9 45 0t45 0 45 0 45 0 45 0 45 0 45 0 45 0" fill="none" stroke="#fffdf6" strokeOpacity=".5" strokeWidth="2.5" />
        <g opacity=".92">
          <path d="M232 112h104a8 8 0 0 1 0 15H232a8 8 0 0 1 0-15z" fill="#7b5a3d" />
          <path d="M284 70v44" stroke="#5f4530" strokeWidth="5" strokeLinecap="round" />
          <path d="M240 84q44 24 88 0" fill="none" stroke="#a59878" strokeWidth="2" />
          {[256, 284, 312].map((x) => <rect key={x} x={x - 5} y="94" width="10" height="13" rx="4" fill="#6f777b" />)}
        </g>
        <path d="M0 146q90-20 180-6t180 4v46H0z" fill="#ecd3a0" />
        <path d="M22 156l54-74 54 74z" fill="#d2694c" />
        <path d="M76 82l54 74H100z" fill="#b2523a" />
        <path d="M76 100l18 56H58z" fill="#4d2f26" />
        <g transform="translate(232 158)">
          <path d="M-18 8l36-8M-18 0l36 8" stroke="#8f5f35" strokeWidth="6" strokeLinecap="round" />
          <path d="M0-26c10 10 13 18 0 26-13-8-10-16 0-26z" fill="#f08a3c" />
          <path d="M0-14c5 6 6 10 0 14-6-4-5-8 0-14z" fill={GLOW} />
        </g>
      </svg>
      <div className="absolute bottom-3 left-[37%]"><Figure look={looks[0]} size={78} pose="sit" mood={waving ? 'excited' : 'happy'} /></div>
      {!waving && <div className="absolute bottom-3 left-[72%]"><Figure look={looks[1]} size={78} pose="sit" mood="calm" /></div>}
    </div>
  );
}
