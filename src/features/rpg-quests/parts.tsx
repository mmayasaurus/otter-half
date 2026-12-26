// Small pieces shared by the screens: the chalk panel, a giver's face, a rope of steps, and how lively things may be.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { useNav } from '@/core/nav';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { FrayMascot, NpcPortrait, REGION_PALETTES } from '@/kits/rpg-art-world';
import type { NpcExpression } from '@/kits/rpg-art-world';
import type { Id } from '@/kits/rpg-engine';
import { rpgLinks, useSteps } from '@/kits/rpg-save';
import { useRpgUiPrefs } from '@/kits/rpg-ui';
import { useSlate } from './context';
import { T, say } from './strings';

export const TINT = REGION_PALETTES['pebble-harbor']!.a;
const HALF_AFTER = 6;

/** normal: as drawn. calm: states change in place. quick: the last frame at once. */
export type Pace = 'normal' | 'calm' | 'quick';
export function usePace(): Pace {
  const calm = useReducedMotion();
  const { quickReveals } = useRpgUiPrefs();
  return quickReveals ? 'quick' : calm ? 'calm' : 'normal';
}

interface Smudge { id: number; x: number; y: number }
/** Chalk on dark in a wooden frame. A tap on an empty part leaves a smudge for two seconds. */
export function ChalkPanel({ children, className, label }: { children: ReactNode; className?: string; label?: string }): ReactNode {
  const pace = usePace();
  const [smudges, setSmudges] = useState<Smudge[]>([]);
  const next = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);
  const smudge = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (pace !== 'normal' || (e.target as Element).closest('button, a, li, [role]')) return;
    const box = e.currentTarget.getBoundingClientRect();
    const id = next.current++;
    setSmudges((s) => [...s.slice(-4), { id, x: e.clientX - box.left, y: e.clientY - box.top }]);
    const timer = setTimeout(() => { timers.current.delete(timer); setSmudges((s) => s.filter((x) => x.id !== id)); }, 2000);
    timers.current.add(timer);
  };
  return (
    <div className={cx('slate-frame oh-night', className)}>
      <div className="slate-board overflow-hidden" onPointerDown={smudge} {...(label ? { 'aria-label': label, role: 'group' } : {})}>
        {smudges.map((s) => <span key={s.id} aria-hidden="true" className="slate-smudge" style={{ left: s.x, top: s.y }} />)}
        {children}
      </div>
    </div>
  );
}

/** Whoever asked. Some errands are only a note on the slate; Fray holds those up. */
export function Giver({ id, size, expression = 'plain' }: { id: Id | undefined; size: number; expression?: NpcExpression }): ReactNode {
  const npc = useSlate().npc(id);
  return npc ? <NpcPortrait npcId={npc.art} name={npc.name} size={size} expression={expression} decorative /> : <span aria-hidden="true"><FrayMascot mood="holding" size={size} /></span>;
}

/** A short rope with one dot per step. The words beside it say the same. */
export function RopeDots({ done, n }: { done: number; n: number }): ReactNode {
  const gap = 14;
  const w = 12 + gap * (n - 1);
  return (
    <svg width={w} height={12} viewBox={`0 0 ${w} 12`} aria-hidden="true" className="shrink-0 text-adventure">
      <path d={`M6 6H${w - 6}`} stroke="currentColor" strokeWidth={2} strokeDasharray="3 2.500" opacity={0.6} />
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={6 + gap * i} cy={6} r={4} stroke="currentColor" strokeWidth={2} fill={i < done ? 'currentColor' : 'var(--oh-surface)'} />
      ))}
    </svg>
  );
}

export function Pennant({ color, size = 40, still = false }: { color: string; size?: number; still?: boolean }): ReactNode {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d="M8 4v33" stroke="var(--oh-ink-3)" strokeWidth={2.600} strokeLinecap="round" />
      <g className={still ? undefined : 'slate-pennant'}>
        <path d="M8.500 6c8-3 13 4 27 2.500-4 3-6 5-6.500 8 1 2 2.500 3.500 4.500 5C21 23.500 17 17.500 8.500 21z" fill={color} stroke="var(--oh-ink)" strokeOpacity={0.5} strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M12.500 10.500c5-1 9 2.500 14.500 2.300" stroke="var(--oh-surface)" strokeOpacity={0.55} strokeWidth={1.600} fill="none" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export const wait = (ms: number): CSSProperties => ({ '--wait': `${ms}ms` } as CSSProperties);

/** Offline first, since it explains the grey buttons; the pacing line only when it would matter. */
export function Banner(): ReactNode {
  const { online, party } = useSlate();
  const { offPathToday } = useSteps();
  const line = !online ? T.offline : offPathToday >= HALF_AFTER && !party.partnerHere ? T.halfXp : null;
  return line && <p role="status" className="bg-warn-soft px-4 py-2 text-sm leading-snug font-semibold text-warn">{say(line)}</p>;
}

/** Opens the screen that plays a run. */
export function enter(nav: ReturnType<typeof useNav>, id: string, kind: Parameters<typeof rpgLinks.run>[0]['kind']): void {
  const to = rpgLinks.parse(rpgLinks.run({ id, kind }));
  if (to) nav.open(to.moduleId, to.rest);
}
