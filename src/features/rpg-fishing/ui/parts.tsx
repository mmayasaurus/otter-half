// Small pieces that more than one screen uses.
import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { useContent } from '@/kits/rpg-content';
import type { HeroLook, Id } from '@/kits/rpg-engine';
import { INK, PAPER } from '@/kits/rpg-art-world';

/** What an ingredient is called, also while its register is still loading. */
export function useMaterialName(): (id: Id) => string {
  const { index } = useContent();
  return (id) => (index?.has('material', id) ? index.get<{ name: string }>('material', id)!.name : id.replaceAll('-', ' ')).toLowerCase();
}
export function Face({ look, name, size = 36 }: { look?: HeroLook; name: string; size?: number }): JSX.Element {
  return look
    ? <HeroPortrait look={look} size={size} />
    : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-adventure-soft font-display font-bold text-ink" style={{ width: size, height: size }}>{Array.from(name)[0] ?? '?'}</span>;
}
/** A line of print on a slip of paper. */
export function Quote({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return <p className={cx('text-center font-display leading-snug text-ink wrap-anywhere', className)}>“{children}”</p>;
}

/** It lands on the rod, looks at you, and leaves. */
export function Gull(): JSX.Element {
  const ink = { stroke: INK, strokeWidth: 2.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  return (
    <svg viewBox="0 0 64 60" width="64" height="60" className="fish-gull" aria-hidden="true">
      <path d="M27 48V56M35 48V56M23 57H30M32 57H39" fill="none" {...ink} stroke="#D98A2B" />
      <path d="M8 40C16 26 26 24 36 25C48 26 52 36 47 43C42 50 24 52 8 40Z" fill={PAPER} {...ink} />
      <path className="fish-gull-wing" d="M10 40C16 30 28 28 38 33C34 43 22 46 10 40Z" fill="#A9B6BE" {...ink} />
      <circle cx="44" cy="19" r="11.5" fill={PAPER} {...ink} />
      <circle cx="40" cy="17" r="2" fill={INK} /><circle cx="49" cy="17" r="2" fill={INK} />
      <path d="M41 22H49L45 28Z" fill="#F2A93B" {...ink} strokeWidth="1.8" />
    </svg>
  );
}
