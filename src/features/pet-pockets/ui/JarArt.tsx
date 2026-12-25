// The comfort jar. Its level is a picture, never a number; the drawing side always looks comfortably full.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';

const PAPERS = ['#F7D9A8', '#F6C2B4', '#CFE5D6', '#D9CEEF', '#FBEFD2', '#BFDDE6'];
/** Folded slips from the bottom up; each level shows a longer slice. */
const SLIPS: readonly (readonly [x: number, y: number, turn: number])[] = [
  [58, 146, -12], [88, 149, 8], [116, 145, -4], [142, 148, 14],
  [68, 128, 16], [100, 130, -14], [130, 127, 6],
  [56, 112, -6], [84, 110, 12], [114, 111, -10], [144, 110, 10],
  [70, 94, 10], [101, 93, -8], [131, 92, 15],
  [60, 78, -14], [88, 77, 7], [118, 76, -5], [143, 79, 11],
];
const SHOWN = [0, 4, 9, SLIPS.length] as const;

export function JarArt({ level = 3, tipping = false, dropping = false, glowing = false, size = 190, label }: {
  level?: 0 | 1 | 2 | 3; tipping?: boolean; dropping?: boolean; glowing?: boolean; size?: number; label: string;
}): ReactNode {
  const id = `pk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={label} className={cx('block overflow-visible', tipping && 'pk-tip')}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#CBE7EA" stopOpacity=".75" /><stop offset=".45" stopColor="#F3FBFB" stopOpacity=".35" /><stop offset="1" stopColor="#9FCBD3" stopOpacity=".7" />
          </linearGradient>
          <radialGradient id={`${id}h`}><stop offset="0" stopColor="#FFE7A6" /><stop offset="1" stopColor="#FFE7A6" stopOpacity="0" /></radialGradient>
        </defs>
        {glowing && <circle cx={100} cy={112} r={96} fill={`url(#${id}h)`} className="pk-glow" />}
        <ellipse cx={100} cy={176} rx={66} ry={8} fill="#1C3432" opacity={0.16} />
        <path d="M58 44 C38 56 34 74 34 96 V150 Q34 172 56 172 H144 Q166 172 166 150 V96 C166 74 162 56 142 44Z" fill={`url(#${id}g)`} />
        {SLIPS.slice(0, SHOWN[level]).map(([x, y, turn], i) => (
          <g key={`${x}.${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <rect x={-15} y={-9} width={30} height={19} rx={3} fill={PAPERS[i % PAPERS.length]} stroke="#6B5434" strokeOpacity={0.4} strokeWidth={1.2} />
            <path d="M-15 -7 L0 3 L15 -7" fill="none" stroke="#6B5434" strokeOpacity={0.45} strokeWidth={1.2} />
          </g>
        ))}
        <path d="M58 44 C38 56 34 74 34 96 V150 Q34 172 56 172 H144 Q166 172 166 150 V96 C166 74 162 56 142 44Z" fill="none" stroke="#3E7680" strokeWidth={3} />
        <path d="M48 82 Q45 112 49 146" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" opacity={0.75} />
        <rect x={52} y={34} width={96} height={14} rx={7} fill="#E6F4F4" stroke="#3E7680" strokeWidth={3} />
        <path d="M56 50 Q100 62 144 50" fill="none" stroke="#C78A4B" strokeWidth={4} strokeLinecap="round" />
        <path d="M100 56 q-13 -11 -18 0 q6 8 18 0 q13 -11 18 0 q-6 8 -18 0 M98 58 l-7 15 M102 58 l8 14" fill="none" stroke="#C78A4B" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {dropping && (
        <svg viewBox="0 0 34 24" width={size * 0.2} height={size * 0.14} aria-hidden="true" className="pk-drop absolute top-[14%] left-[40%]">
          <rect x={1} y={1} width={32} height={22} rx={3} fill="#F7D9A8" stroke="#6B5434" /><path d="M1 3 L17 14 L33 3" fill="none" stroke="#6B5434" />
        </svg>
      )}
    </span>
  );
}
