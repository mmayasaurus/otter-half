// Finding an idea in the library, and turning it into a goal.
import type { ShareLevel } from '@/kits/pet-cove-kit';
import type { AreaId } from '../content/areas';
import type { GoalIdea } from '../content/ideas';
import { defaultDraft, sameTitle } from './schedule';
import type { GoalDraft } from './schedule';

export interface IdeaFilter {
  area?: AreaId | null;
  low?: boolean;
  query?: string;
}

/** Ideas in one area and/or for a low battery, whose title or tags contain the text (any case). */
export function filterIdeas(ideas: readonly GoalIdea[], filter: IdeaFilter): GoalIdea[] {
  const text = (filter.query ?? '').trim().toLocaleLowerCase();
  return ideas.filter(
    (i) =>
      (!filter.area || i.area === filter.area) &&
      (!filter.low || i.lowEnergy === true) &&
      (!text || i.title.toLocaleLowerCase().includes(text) || i.tags.some((t) => t.includes(text))),
  );
}

/** The editor form filled in with an idea. */
export function draftFromIdea(idea: GoalIdea, share: ShareLevel): GoalDraft {
  const base = defaultDraft(share);
  const s = idea.schedule;
  return {
    ...base,
    title: idea.title,
    icon: idea.icon,
    tiny: idea.tiny,
    cue: idea.anchorCue ?? '',
    kind: s.kind,
    weekdays: s.weekdays ? [...s.weekdays] : base.weekdays,
    times: s.times ?? base.times,
    n: s.n ?? base.n,
    part: s.part ?? 'any',
    areaId: idea.area,
    launchId: idea.launchId ?? null,
  };
}

export function hasIdea(titles: readonly string[], idea: Pick<GoalIdea, 'title'>): boolean {
  return titles.some((t) => sameTitle(t, idea.title));
}
