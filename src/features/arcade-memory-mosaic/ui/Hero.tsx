// The lobby's picture strip: a half-filled frame, loose pieces drifting past, and the two of them with a piece each.
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import { cellCentre, makeCut, pieceOutline } from '../logic/cut';
import type { Cut } from '../logic/cut';
import type { Seats } from '../data';

const FILLS = ['#f0a15e', '#e27d60', '#5fb0a5', '#f6cf7b', '#3f8f93', '#d9668a', '#8fc7a4', '#f3b98f'];

function outlinePath(cut: Cut, p: number): string {
  const sides = pieceOutline(cut, p);
  let d = `M${sides[0].pts[0]} ${sides[0].pts[1]}`;
  for (const { kind, pts } of sides) {
    if (kind === 'line') d += `L${pts[2]} ${pts[3]}`;
    else for (let i = 2; i < pts.length; i += 6) d += `C${pts.slice(i, i + 6).join(' ')}`;
  }
  return `${d}Z`;
}

export function Hero({ seats }: { seats: Seats }) {
  const calm = useReducedMotion();
  const cut = useMemo(() => makeCut({ cols: 4, rows: 3, ch: 100, seed: 20 }), []);
  const shapes = useMemo(() => Array.from({ length: 12 }, (_, p) => outlinePath(cut, p)), [cut]);
  const piece = (p: number, x: number, y: number, turn: number, delay: number) => {
    const c = cellCentre(cut, p);
    return (
      <motion.g
        key={`loose-${p}`} initial={{ y: 0 }} animate={calm ? { y: 0 } : { y: [0, -9, 0] }}
        transition={calm ? { duration: 0 } : { duration: 3.6, delay, repeat: Infinity, ease: 'easeInOut' }}
      >
        <g transform={`translate(${x} ${y}) rotate(${turn}) translate(${-c.x} ${-c.y})`}>
          <path d={shapes[p]} fill={FILLS[p % FILLS.length]} stroke="rgba(40, 28, 20, 0.55)" strokeWidth="4" strokeLinejoin="round" />
        </g>
      </motion.g>
    );
  };
  return (
    <div className="relative overflow-hidden rounded-paper bg-cove-soft" aria-hidden="true">
      <svg viewBox="0 0 900 430" className="block w-full">
        <path d="M0 300 Q112 276 225 300 T450 300 T675 300 T900 300 V430 H0Z" fill="var(--oh-cove)" opacity="0.28" />
        <path d="M0 348 Q112 326 225 348 T450 348 T675 348 T900 348 V430 H0Z" fill="var(--oh-cove)" opacity="0.34" />
        <g transform="translate(236 40)">
          <rect x="-12" y="-12" width="424" height="324" rx="16" fill="var(--oh-shell-soft)" stroke="var(--oh-line-strong)" strokeWidth="13" />
          <rect x="-12" y="-12" width="424" height="324" rx="16" fill="none" stroke="var(--oh-surface)" strokeWidth="6" strokeDasharray="5 15" />
          {[0, 1, 3, 4, 8, 9, 5].map((p) => <path key={p} d={shapes[p]} fill={FILLS[p % FILLS.length]} stroke="rgba(40, 28, 20, 0.45)" strokeWidth="3.5" strokeLinejoin="round" />)}
        </g>
        {piece(7, 772, 128, 14, 0)}
        {piece(2, 118, 104, -12, 0.9)}
        {piece(10, 716, 330, -8, 1.6)}
      </svg>
      <span className="absolute bottom-1 left-2"><OtterAvatar look={seats.me.otter} size={76} mood="happy" /></span>
      <span className="absolute bottom-1 right-2"><OtterAvatar look={(seats.partner ?? seats.me).otter} size={76} mood={seats.partner ? 'happy' : 'calm'} /></span>
    </div>
  );
}
