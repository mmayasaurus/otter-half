import type { JSX } from 'react';
import { EmptyState, Sheet } from '@/core/ui';
import type { BattleState, ConditionDef, ContentIndex, Id, WeatherDef } from '@/kits/rpg-engine';
import type { Lesson } from '../logic/lessons';
import type { CastRow } from '../logic/packExtras';
import { say, T } from '../strings';
import { CastCards } from './CastCards';
import { LessonCard } from './LessonCard';

interface Base { open: boolean; onClose(): void }
export const CastSheet = ({ open, onClose, rows, c, isNew }: Base & { rows: readonly CastRow[]; c: ContentIndex; isNew(id: Id): boolean }): JSX.Element => (
  <Sheet open={open} onClose={onClose} tone="adventure" title={say(T.menuWho)}><div className="pb-3"><CastCards rows={rows} c={c} isNew={isNew} /></div></Sheet>
);
export const HelpSheet = ({ open, onClose, lessons, hint }: Base & { lessons: readonly Lesson[]; hint: string }): JSX.Element => (
  <Sheet open={open} onClose={onClose} tone="adventure" title={say(T.menuHow)}>
    <div className="flex flex-col gap-2.5 pb-3">
      <p className="leading-snug text-ink-2">{hint}</p>
      {lessons.length ? lessons.map((l) => <LessonCard key={l.id} lesson={l} />) : <EmptyState compact icon="📎" title={say(T.menuHow)} body={say(T.noLessons)} />}
    </div>
  </Sheet>
);

export interface SkyFact { name: string; text: string }
/** Weather, the day of the region, and whatever turns the order round. */
export function skyFacts(s: BattleState, c: ContentIndex, conditionId: Id | undefined): SkyFact[] {
  const weather = s.weather ? c.get<WeatherDef>('weather', s.weather) : undefined;
  const day = conditionId ? c.get<ConditionDef>('condition', conditionId) : undefined;
  return [
    ...(weather ? [{ name: weather.name, text: weather.desc }] : []), ...(day ? [{ name: day.name, text: day.desc }] : []),
    ...((s.rules ?? []).some((r) => r.k === 'reverseOrderEvery') ? [{ name: say(T.order), text: say(T.reversedWhy) }] : []),
  ];
}
export const SkySheet = ({ open, onClose, facts }: Base & { facts: readonly SkyFact[] }): JSX.Element => (
  <Sheet open={open} onClose={onClose} tone="adventure" title={say(T.skyTitle)}>
    <dl className="flex flex-col gap-3 pb-3">
      {facts.map((f) => <div key={f.name}><dt className="font-display text-base font-semibold">{f.name}</dt><dd className="leading-snug">{f.text}</dd></div>)}
    </dl>
  </Sheet>
);
