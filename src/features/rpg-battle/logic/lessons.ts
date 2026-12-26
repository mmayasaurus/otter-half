// One paper card at a time, when it is useful, once for each of you.
import type { ChapterDef, ContentIndex, FoeIntent, Id, LessonDef } from '@/kits/rpg-engine';
import { LESSONS, say } from '../strings';
import type { Phase } from './phase';

export type Trigger = 'battle-start' | 'plan-open' | 'round-2' | 'wind-up' | 'knots-show' | 'frazzle' | 'tether-3' | 'solo';
export interface Lesson { id: Id; title: string; body: string; by: Id; trigger: string }

const BUILT_IN: Record<keyof typeof LESSONS, Trigger> = {
  basic: 'battle-start', 'sealed-plans': 'plan-open', marks: 'round-2', splice: 'tether-3', knots: 'knots-show', 'fray-holds': 'solo',
};
/** The order they are offered in when several fit. The first two open every first fight; the rest answer something that just happened. */
const ORDER: readonly Trigger[] = ['battle-start', 'frazzle', 'knots-show', 'wind-up', 'solo', 'tether-3', 'plan-open', 'round-2'];

export interface LessonMoment {
  phase: Phase; round: number; tether: number; knots: number; anyFrazzled: boolean; echo: boolean; intents: readonly Pick<FoeIntent, 'tell'>[];
}
export function triggersNow(m: LessonMoment): Trigger[] {
  const planning = m.phase === 'plan';
  const on: Record<Trigger, boolean> = {
    'battle-start': planning && m.round === 1, 'plan-open': planning, 'round-2': planning && m.round >= 2, frazzle: planning && m.anyFrazzled,
    'knots-show': planning && m.knots > 0, 'wind-up': planning && m.intents.some((i) => i.tell === 'windup'), 'tether-3': planning && m.tether >= 3,
    solo: planning && m.echo,
  };
  return ORDER.filter((t) => on[t]);
}

/** The chapter's own cards for this encounter, then the built-in ones for whatever it has none for. */
export function lessonsFor(encounterId: Id, chapter: Pick<ChapterDef, 'lessons'> | undefined, c: ContentIndex, words: { partner: string; basic: string }): Lesson[] {
  const own = (chapter?.lessons?.[encounterId] ?? []).flatMap((id) => {
    const def = c.get<LessonDef>('lesson', id);
    return def ? [{ id: def.id, title: def.title, body: def.body, by: def.by, trigger: def.trigger }] : [];
  });
  const built = (Object.keys(LESSONS) as (keyof typeof LESSONS)[])
    .filter((id) => !own.some((l) => l.trigger === BUILT_IN[id]))
    .map((id) => ({ id, title: say(LESSONS[id].title), body: say(LESSONS[id].body, words), by: 'marigold-bilge', trigger: BUILT_IN[id] }));
  return [...own, ...built];
}
/** Reading a chapter's card also counts for the built-in one that says the same. */
export const idsRead = (l: Lesson): Id[] => {
  const twin = (Object.keys(BUILT_IN) as (keyof typeof BUILT_IN)[]).find((id) => BUILT_IN[id] === l.trigger);
  return twin && twin !== l.id ? [l.id, twin] : [l.id];
};
export function nextLesson(list: readonly Lesson[], now: readonly Trigger[], seen: Readonly<Record<Id, true>>): Lesson | null {
  for (const t of now) {
    const hit = list.find((l) => l.trigger === t && !seen[l.id]);
    if (hit) return hit;
  }
  return null;
}
