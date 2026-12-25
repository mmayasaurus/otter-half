// Pattern fills as SVG <pattern> elements. Ids come from React useId at the call site so many arts share a page.
import type { ReactNode } from 'react';
import type { PatternId } from '../types';

export const PATTERN_IDS: readonly PatternId[] = ['none', 'stripe', 'dots', 'wave', 'check', 'speckle', 'ring', 'weave'];

/** One <pattern> with `bg` behind and marks in `fg`. Sized for a primitive's own 50-unit box. */
export function PatternDef({ id, pat, bg, fg }: { id: string; pat: PatternId; bg: string; fg: string }): ReactNode {
  const common = { id, patternUnits: 'userSpaceOnUse' as const };
  switch (pat) {
    case 'stripe':
      return (
        <pattern {...common} width={8} height={8}>
          <rect width={8} height={8} fill={bg} /><rect width={8} height={3.2} fill={fg} />
        </pattern>
      );
    case 'dots':
      return (
        <pattern {...common} width={9} height={9}>
          <rect width={9} height={9} fill={bg} />
          <circle cx={2.25} cy={2.25} r={1.5} fill={fg} /><circle cx={6.75} cy={6.75} r={1.5} fill={fg} />
        </pattern>
      );
    case 'wave':
      return (
        <pattern {...common} width={12} height={7}>
          <rect width={12} height={7} fill={bg} />
          <path d="M-1 3.5 Q2 0.5 5 3.5 T11 3.5 T17 3.5" fill="none" stroke={fg} strokeWidth={1.6} strokeLinecap="round" />
        </pattern>
      );
    case 'check':
      return (
        <pattern {...common} width={10} height={10}>
          <rect width={10} height={10} fill={bg} /><rect width={5} height={5} fill={fg} /><rect x={5} y={5} width={5} height={5} fill={fg} />
        </pattern>
      );
    case 'speckle':
      return (
        <pattern {...common} width={11} height={11}>
          <rect width={11} height={11} fill={bg} />
          <circle cx={2} cy={3} r={0.9} fill={fg} /><circle cx={7.5} cy={1.5} r={0.7} fill={fg} />
          <circle cx={5} cy={7} r={1} fill={fg} /><circle cx={9.5} cy={8.5} r={0.7} fill={fg} /><circle cx={1.5} cy={9.5} r={0.6} fill={fg} />
        </pattern>
      );
    case 'ring':
      return (
        <pattern {...common} width={12} height={12}>
          <rect width={12} height={12} fill={bg} /><circle cx={6} cy={6} r={3.2} fill="none" stroke={fg} strokeWidth={1.4} />
        </pattern>
      );
    case 'weave':
      return (
        <pattern {...common} width={8} height={8}>
          <rect width={8} height={8} fill={bg} />
          <rect x={0.6} y={0.6} width={2.8} height={2.8} rx={0.6} fill={fg} /><rect x={4.6} y={4.6} width={2.8} height={2.8} rx={0.6} fill={fg} />
        </pattern>
      );
    default:
      return null;
  }
}
