import type { JSX } from 'react';
import { SkillIcon } from '@/kits/rpg-art';
import type { ContentIndex, Id, SkillDef, Speed } from '@/kits/rpg-engine';
import { SpeedTag } from '@/kits/rpg-ui';
import { say, T } from '../strings';

export interface Row { round: number; use?: Id; text: string; target?: string; speed?: Speed; note?: string; key?: string; tone?: 'splice' | 'quiet'; linked?: boolean }

export function iconOf(c: ContentIndex, use: Id | undefined): Id {
  if (use === 'guard' || use === 'rally') return `sk-${use}`;
  return (use !== undefined && c.get<SkillDef>('skill', use)?.icon) || 'sk-basic';
}
/** A plan as rows: round, move, target, speed. The same on a sealed plan and when both open. */
export function PlanRows({ rows, c, names }: { rows: readonly Row[]; c: ContentIndex; names: Record<string, string> }): JSX.Element {
  return (
    <ol className="flex flex-col gap-1.5">
      {rows.map((r) => (
        <li key={r.key ?? r.round} className="rpgb-row" data-tone={r.tone} data-linked={r.linked || undefined}>
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="flex-none"><SkillIcon id={iconOf(c, r.use)} size={26} /></span>
            <span className="min-w-0">
              <span className="block text-xs leading-tight font-semibold text-ink-2">{say(T.planRow, { n: r.round })}</span>
              <span className="block text-sm leading-tight font-bold wrap-anywhere">{r.text}</span>
            </span>
          </span>
          {(r.target || r.speed) && (
            <span className="mt-1 flex flex-wrap items-center gap-1 text-xs font-semibold text-ink-2">
              {r.target && <span className="wrap-anywhere">→ {names[r.target] ?? ''}</span>}{r.speed && <SpeedTag speed={r.speed} size="sm" />}
            </span>
          )}
          {r.note && <span className="mt-0.5 block text-xs leading-snug text-ink-2">{r.note}</span>}
        </li>
      ))}
    </ol>
  );
}
