// The standard HUD row (spec 3.14): up to three stat pills, the objective, and the player's otter on the right.
import type { ReactNode } from 'react';
import { OtterAvatar, formatDuration } from '@/core/ui';
import { formatInt, formatScore } from '../logic/scores';
import type { HudProps } from '../types';
import { usePeople } from './common';
import { useShellMood } from './otterMood';

const MAX_PILLS = 3;

function Pill({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex min-w-0 shrink flex-col leading-none">
      <span className="truncate text-[0.625rem] font-extrabold tracking-wide text-ink-2">{label}</span>
      <span className="whitespace-nowrap font-display text-lg leading-tight nums">{children}</span>
    </span>
  );
}

export function Hud({ score, best, timerMs, timerMode = 'up', moves, objective, spec }: HudProps) {
  const { me } = usePeople();
  const mood = useShellMood();
  const scored = spec ?? { unit: 'points' as const, better: 'higher' as const };
  const pills: Array<[string, string]> = [];
  if (score !== undefined) pills.push(['Score', formatScore(scored, score, { compact: true })]);
  if (timerMs !== undefined) {
    // A countdown shows 0:01 until the very last moment; a stopwatch shows whole seconds that have passed.
    pills.push([timerMode === 'down' ? 'Left' : 'Time', formatDuration(Math.max(0, timerMs), 'clock', timerMode === 'down' ? 'ceil' : 'floor')]);
  }
  if (moves !== undefined) pills.push(['Moves', formatInt(moves)]);
  if (best !== undefined) pills.push(['Best', formatScore(scored, best, { compact: true })]);
  return (
    <div className="flex h-12 min-w-0 items-center gap-4">
      {pills.slice(0, MAX_PILLS).map(([label, value]) => <Pill key={label} label={label}>{value}</Pill>)}
      {objective !== undefined && <span className="min-w-0 flex-1 truncate text-sm font-bold">{objective}</span>}
      <span className="ml-auto flex-none"><OtterAvatar look={me?.otter} size={36} mood={mood} /></span>
    </div>
  );
}
