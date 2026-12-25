// StageBadge (six emblems with six silhouettes) and TraitBars (words, never numbers).
import type { ReactNode } from 'react';
import { Droplets, Flag, HeartHandshake, Telescope, Waves } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Chip, cx } from '@/core/ui';
import { traitWord } from './content';
import './rig/otter.css';
import { STAGES, stageIndex } from './stages';
import { TRAITS } from './traits';
import type { OtterStage, StageBadgeProps, TraitBarsProps, TraitId } from './types';

/** Outlines in a 0 0 32 32 box: a tuft, a ripple, a pouch, a clam, a knot and a kelp crown. */
const EMBLEM: Record<OtterStage, { outline: string; detail?: string }> = {
  fluff: { outline: 'M7 24 Q4 17 9 13 Q9 7 15 8 Q18 3.5 22 8 Q28 9 26 15 Q29 20 25 24 Q21 28 16 26.5 Q11 28.5 7 24Z', detail: 'M12 17 q2 -3 4 0 M17.5 20 q2 -3 4 0' },
  paddler: { outline: 'M4 17 A12 6.4 0 1 0 28 17 A12 6.4 0 1 0 4 17Z', detail: 'M10 17 A6 2.8 0 1 0 22 17 A6 2.8 0 1 0 10 17 M16 4 q3.4 4 0 6.4 q-3.4 -2.4 0 -6.4Z' },
  pocketer: { outline: 'M6 9 H26 L25 20 Q24 27 16 27 Q8 27 7 20Z', detail: 'M6 9 Q16 17 26 9 M16 13 v0.2' },
  forager: { outline: 'M16 26 L4.6 15 Q5 9 10 9.4 Q12 5 16 6 Q20 5 22 9.4 Q27 9 27.4 15Z', detail: 'M16 26 L10.6 11 M16 26 V8.4 M16 26 L21.4 11' },
  raftmate: { outline: 'M16 16 C9 6 3 11 6 16 C9 21 14 19 16 16 C18 13 23 11 26 16 C29 21 23 26 16 16Z', detail: 'M4 25 Q10 28 16 16 Q22 4 28 7' },
  keystone: { outline: 'M6 26 L4.6 12 Q9.6 13 11 18 Q11 9 16 4 Q21 9 21 18 Q22.4 13 27.4 12 L26 26Z', detail: 'M8 22.4 H24' },
};

export function StageBadge({ stage, size = 32, showName = false }: StageBadgeProps): ReactNode {
  const reduced = useReducedMotion();
  const def = STAGES[stageIndex(stage)]!;
  const art = EMBLEM[def.id];
  const draw = reduced ? undefined : 'ok-draw';
  return (
    <span className="inline-flex max-w-full items-center gap-2 align-middle">
      <span role={showName ? undefined : 'img'} aria-label={showName ? undefined : def.name} aria-hidden={showName ? true : undefined}
        className="grid flex-none place-items-center rounded-pill bg-cove-soft text-cove" style={{ width: size, height: size }}>
        <svg width={size * 0.76} height={size * 0.76} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d={art.outline} fill="currentColor" fillOpacity={0.16} stroke="none" />
          <path className={draw} pathLength={1} d={art.outline} strokeWidth={2.6} />
          {art.detail && <path className={draw} pathLength={1} d={art.detail} strokeWidth={2.2} />}
        </svg>
      </span>
      {showName && <span className="font-bold">{def.name}</span>}
    </span>
  );
}

export const TRAIT_ICONS: Record<TraitId, LucideIcon> = { pluck: Flag, wonder: Telescope, tenderness: HeartHandshake, mischief: Droplets, stillness: Waves };

/** Bar length: even a low trait shows some fill, because low is a small amount and never a lack. */
export const barFill = (value: number): number => 15 + 0.85 * Math.min(100, Math.max(0, value));

/** An otter's five leanings in words and bars; `compact` shows the two strongest as chips. */
export function TraitBars({ traits, compact = false }: TraitBarsProps): ReactNode {
  if (compact) {
    const top = [...TRAITS].sort((a, b) => traits[b.id] - traits[a.id]).slice(0, 2);
    return (
      <ul className="flex flex-wrap gap-2">
        {top.map((t) => <li key={t.id}><Chip size="sm" tone="cove" icon={TRAIT_ICONS[t.id]}>{t.name}</Chip></li>)}
      </ul>
    );
  }
  return (
    <ul className="grid gap-3">
      {TRAITS.map((t) => {
        const Icon = TRAIT_ICONS[t.id];
        const word = traitWord(traits[t.id]);
        return (
          <li key={t.id} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1">
            <span className="row-span-2 grid size-9 place-items-center rounded-pill bg-cove-soft text-cove" aria-hidden="true"><Icon size={18} strokeWidth={2.4} /></span>
            <span className={cx('text-sm')}><span className="text-ink-2">{word.charAt(0).toUpperCase() + word.slice(1)}</span> <strong>{t.name.toLowerCase()}</strong></span>
            <span className="block h-2.5 overflow-hidden rounded-pill bg-surface-2" aria-hidden="true"><span className="block h-full rounded-pill bg-cove" style={{ width: `${barFill(traits[t.id])}%` }} /></span>
          </li>
        );
      })}
    </ul>
  );
}
