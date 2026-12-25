// Three little phones that show where to tap, and the three preview postcards.
import type { ReactElement, ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

function Ring({ x, y, r }: { x: number; y: number; r: number }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <motion.circle
      cx={x} cy={y} r={r} fill="none" stroke="var(--oh-accent)" strokeWidth="3.5"
      initial={{ opacity: reduced ? 1 : 0, scale: reduced ? 1 : 1.7 }}
      animate={{ opacity: 1, scale: reduced ? 1 : [1.7, 1, 1.25, 1] }}
      transition={{ duration: reduced ? 0 : 1.3, delay: reduced ? 0 : 0.3 }}
    />
  );
}

function Phone({ children }: { children: ReactNode }): ReactElement {
  return (
    <svg viewBox="0 0 120 132" className="h-[132px] w-[120px] shrink-0" aria-hidden="true">
      <rect x="14" y="2" width="92" height="150" rx="15" fill="var(--oh-ink)" opacity=".85" />
      <rect x="19" y="7" width="82" height="145" rx="11" fill="var(--oh-surface)" />
      <rect x="48" y="10" width="24" height="5" rx="2.5" fill="var(--oh-ink)" opacity=".75" />
      {children}
    </svg>
  );
}
const Line = ({ x = 28, y, w }: { x?: number; y: number; w: number }): ReactElement => <rect x={x} y={y} width={w} height="6" rx="3" fill="var(--oh-surface-2)" />;

/** 1: the toolbar with the share button. `top` puts it where iPads and other browsers have it. */
export function ShareStep({ top }: { top?: boolean }): ReactElement {
  const y = top ? 30 : 108;
  return (
    <Phone>
      <g transform={`translate(0 ${top ? 32 : 4})`}><Line y={22} w={44} /><rect x="28" y="34" width="64" height="34" rx="7" fill="var(--oh-primary-soft)" /><Line y={74} w={60} /></g>
      <rect x="19" y={y - 13} width="82" height="26" fill="var(--oh-surface-2)" />
      <g stroke="var(--oh-ink-3)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M33 ${y - 4}l-4 4 4 4M87 ${y - 4}h8M87 ${y}h8M87 ${y + 4}h8`} />
      </g>
      <g stroke="var(--oh-primary)" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={`M56 ${y - 3}h-3v10h14v-10h-3M60 ${y + 2}v-11M56.5 ${y - 6}l3.5-3.5 3.5 3.5`} />
      </g>
      <Ring x={60} y={y} r={15} />
    </Phone>
  );
}
/** 2: the sheet with the row to pick. */
export function AddStep({ label = 'Add to Home Screen' }: { label?: string }): ReactElement {
  return (
    <Phone>
      <rect x="19" y="38" width="82" height="100" rx="10" fill="var(--oh-surface-2)" />
      <g fill="var(--oh-surface)"><rect x="25" y="46" width="70" height="17" rx="5" /><rect x="25" y="68" width="70" height="21" rx="5" /><rect x="25" y="94" width="70" height="17" rx="5" /></g>
      <Line x={31} y={52} w={34} /><Line x={31} y={100} w={40} />
      <text x="30" y="80.5" fontSize="5.7" fontWeight="800" fill="var(--oh-ink)">{label}</text>
      <path d="M85.5 75h6v7h-6zM88.5 76.7v3.6M86.7 78.5h3.6" stroke="var(--oh-ink)" strokeWidth="1" fill="none" />
      <rect x="22.5" y="65.5" width="75" height="26" rx="8" fill="none" stroke="var(--oh-accent)" strokeWidth="3.5" />
    </Phone>
  );
}
/** 3: the icon on the Home Screen. */
export function OpenStep(): ReactElement {
  return (
    <Phone>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => i !== 5 && <rect key={i} x={27 + (i % 3) * 24} y={26 + Math.floor(i / 3) * 27} width="18" height="18" rx="5.5" fill="var(--oh-surface-2)" />)}
      <rect x="75" y="53" width="18" height="18" rx="5.5" fill="var(--oh-primary)" />
      <g>
        <circle cx="84" cy="63" r="5.5" fill="#a9794f" /><circle cx="79.7" cy="58.5" r="1.9" fill="#a9794f" /><circle cx="88.3" cy="58.5" r="1.9" fill="#a9794f" />
        <ellipse cx="84" cy="65" rx="3.6" ry="2.6" fill="#f3e2c4" /><circle cx="81.9" cy="61.5" r=".8" fill="#2a1d14" /><circle cx="86.1" cy="61.5" r=".8" fill="#2a1d14" /><ellipse cx="84" cy="63.7" rx="1.1" ry=".8" fill="#2a1d14" />
      </g>
      <Ring x={84} y={62} r={16} />
    </Phone>
  );
}

export function PreviewArt({ kind }: { kind: 'cove' | 'together' | 'play' }): ReactElement {
  return (
    <svg viewBox="0 0 320 120" className="h-[112px] w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {kind === 'cove' && (
        <>
          <rect width="320" height="120" fill="var(--oh-cove-soft)" />
          <circle cx="262" cy="28" r="14" fill="#ffcf6b" />
          <path d="M0 74q30-26 70-14t74-6 90 6 86-10v70H0z" fill="var(--oh-cove)" opacity=".28" />
          <path d="M0 88q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v32H0z" fill="var(--oh-cove)" opacity=".75" />
          <path d="M120 60l40-26 40 26v28h-80z" fill="#e9c691" /><path d="M112 62l48-32 48 32" fill="none" stroke="#a65a3d" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="150" y="64" width="20" height="24" rx="9" fill="#7a4d31" /><rect x="128" y="66" width="13" height="12" rx="3" fill="#ffdf94" /><rect x="180" y="66" width="13" height="12" rx="3" fill="#ffdf94" />
        </>
      )}
      {kind === 'together' && (
        <>
          <rect width="320" height="120" fill="var(--oh-together-soft)" />
          <g transform="rotate(-7 110 62)"><rect x="62" y="22" width="92" height="76" rx="9" fill="var(--oh-surface)" stroke="var(--oh-line)" /><path d="M78 44h9M78 60h9M78 76h9" stroke="var(--oh-together)" strokeWidth="6" strokeLinecap="round" /><path d="M96 44h42M96 60h30M96 76h38" stroke="var(--oh-line-strong)" strokeWidth="4" strokeLinecap="round" /></g>
          <g transform="rotate(6 212 60)"><rect x="166" y="26" width="92" height="66" rx="9" fill="#f7efdf" stroke="#dccfb2" /><path d="M170 32l42 30 42-30" fill="none" stroke="#c9b68f" strokeWidth="3.5" strokeLinecap="round" /><path d="M212 74c-12-8-15-13-13-19 2-5 10-5 13 1 3-6 11-6 13-1 2 6-1 11-13 19z" fill="#c6553b" /></g>
        </>
      )}
      {kind === 'play' && (
        <>
          <rect width="320" height="120" fill="var(--oh-play-soft)" />
          <g transform="rotate(-10 92 62)"><rect x="60" y="32" width="58" height="58" rx="13" fill="var(--oh-play)" /><g fill="var(--oh-play-ink)"><circle cx="76" cy="48" r="5" /><circle cx="102" cy="48" r="5" /><circle cx="89" cy="61" r="5" /><circle cx="76" cy="74" r="5" /><circle cx="102" cy="74" r="5" /></g></g>
          <g transform="rotate(7 214 60)"><path d="M160 26q28-9 54 4 26-13 54-4v64q-28-9-54 4-26-13-54-4z" fill="#f7efdf" stroke="#c9b68f" strokeWidth="2" /><path d="M214 30v64" stroke="#c9b68f" strokeWidth="2" /><path d="M172 74l12-18 9 10 10-16" fill="none" stroke="var(--oh-adventure)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 8" /><path d="M232 46l14 4v11c0 9-7 14-14 17" fill="none" stroke="var(--oh-adventure)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d="M232 46l-6 2v13c0 8 3 13 6 17z" fill="var(--oh-adventure)" /></g>
        </>
      )}
    </svg>
  );
}
