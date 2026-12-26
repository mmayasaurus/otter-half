// Authored shapes in, this feature's own shapes out. The only file that knows how a pack writes a job, an errand or a flag.
import type { Bundle, ChapterDef, ContentIndex, FlagCond, Id, OddJobDef, QuestDef, TendingDef } from '@/kits/rpg-engine';
import type { Errand, FlagsOf, Job, JobGoal, OpenScene, Step, StepGoal, Visit, Who } from './model';
import { START } from './model';

const GOALS = new Set<string>([
  'settle', 'cash', 'untie', 'splice', 'node', 'check', 'kettle', 'gift', 'waymark', 'errand', 'upgrade', 'craft', 'insync', 'fish', 'cook', 'counter',
]);

export function toJob(def: OddJobDef): Job {
  const goal = def.goal as JobGoal | undefined;
  return {
    id: def.id, title: def.title, text: def.text, pair: Boolean(def.pair), weight: def.weight ?? 10, minChapter: def.minChapter ?? 0,
    n: Math.max(1, Math.trunc(def.n ?? 1)), goal: goal && GOALS.has(goal.k) ? goal : { k: 'unknown' }, gone: Boolean(def.deprecated),
  };
}
export const jobsOf = (index: ContentIndex): Job[] => (index.all('oddJob') as OddJobDef[]).map(toJob);
export function jobOf(index: ContentIndex | null, id: Id): Job | undefined {
  const def = index?.get<OddJobDef>('oddJob', id);
  return def && toJob(def);
}

type Written = QuestDef['steps'][number];
/** `a` and `b` are only letters: whoever comes first is the first letter, and the other letter goes to the other partner. */
function whoOf(step: Written, before: readonly Written[]): Who {
  if (step.by === 'each') return 'each';
  if (step.by !== 'a' && step.by !== 'b') return 'either';
  const first = before.find((s) => s.by === 'a' || s.by === 'b');
  return first && first.by !== step.by ? 'other' : 'either';
}
function goalOf(step: Written, before: readonly Written[], index: ContentIndex): StepGoal {
  const g = step.goal;
  switch (g?.k) {
    case 'run': return { k: 'run', kind: g.kind, defId: g.defId, who: whoOf(step, before) };
    case 'both': return index.has('scene', g.act) ? { k: 'run', kind: 'scene', defId: g.act, who: 'each' } : { k: 'done' };
    case 'settle': return { k: 'settle', looseEndId: g.looseEndId, n: Math.max(1, g.n) };
    case 'collect': return { k: 'bring', materialId: g.materialId, n: Math.max(1, g.n) };
    case 'flag': return { k: 'flag', cond: g.cond };
    default: return { k: 'done' };
  }
}

const XP_MIN = 15;
const XP_MAX = 30;
/** The authored bundle with an XP value inside the house limits. */
export function rewardOf(give: Bundle | undefined, steps: readonly Step[]): Bundle {
  const each = steps.some((s) => s.goal.k === 'run' && s.goal.who === 'each');
  const usual = each || steps.length >= 3 ? 30 : steps.length === 2 ? 20 : XP_MIN;
  return { ...give, xp: Math.min(XP_MAX, Math.max(XP_MIN, Math.trunc(give?.xp ?? usual))) };
}

const chaptersOf = (index: ContentIndex): ChapterDef[] => (index.all('chapter') as ChapterDef[]).toSorted((a, b) => a.index - b.index);

export function toErrand(def: QuestDef, chapter: ChapterDef | undefined, order: number, index: ContentIndex): Errand {
  const steps = (def.steps ?? []).filter((s) => s.id !== START).map((s, i): Step => ({
    id: s.id, text: s.text, goal: goalOf(s, def.steps.slice(0, i), index), ...(s.onDone ? { onDone: s.onDone } : {}),
  }));
  return {
    id: def.id, chapterId: def.chapterId, chapterIndex: chapter?.index ?? 0, regionId: chapter?.regionId ?? '', order, title: def.title,
    ...(def.giver ? { giver: def.giver } : {}), blurb: def.blurb ?? '', requires: def.requires ?? [], give: rewardOf(def.give, steps), steps,
  };
}
/** Every errand of the loaded chapters: newest chapter first, then in the order the pack wrote them. */
export function errandsOf(index: ContentIndex): Errand[] {
  const chapters = new Map(chaptersOf(index).map((c) => [c.id, c]));
  return (index.all('quest') as QuestDef[]).filter((q) => !q.deprecated)
    .map((q, i) => toErrand(q, chapters.get(q.chapterId), i, index))
    .sort((a, b) => b.chapterIndex - a.chapterIndex || a.order - b.order);
}

/** `ChapterDef` has no field for these two so far (docs/requests/rpg-pack-deeps--unsaid-later-and-late-paw.md), so the ids stand here too. */
interface Extras { unsaid?: { later?: Id }; finale?: { latePaw?: Id } }
const EXTRAS: Record<Id, Extras> = { ch8: { unsaid: { later: 'ch8-tend-two-pages' } }, ch9: { finale: { latePaw: 'ch9-tieup' } } };

export function openScenesOf(index: ContentIndex): OpenScene[] {
  return chaptersOf(index).flatMap((c) => {
    const own = c as ChapterDef & Extras;
    const row = (kind: OpenScene['kind'], sceneId: Id | undefined): OpenScene[] =>
      (sceneId && index.has('scene', sceneId) ? [{ kind, sceneId, chapterId: c.id, title: index.scene(sceneId).title }] : []);
    return [
      ...row('later', own.unsaid?.later ?? EXTRAS[c.id]?.unsaid?.later), ...row('late-paw', own.finale?.latePaw ?? EXTRAS[c.id]?.finale?.latePaw),
    ];
  });
}

export function visitsOf(index: ContentIndex): Visit[] {
  const never = new Set(openScenesOf(index).map((s) => s.sceneId));
  return (index.all('tending') as TendingDef[]).filter((t) => !t.deprecated && !never.has(t.sceneId) && index.has('scene', t.sceneId)).map((t) => ({
    sceneId: t.sceneId, chapterId: t.chapterId, regionId: index.has('chapter', t.chapterId) ? index.chapter(t.chapterId).regionId : index.scene(t.sceneId).regionId,
    title: index.scene(t.sceneId).title, weight: t.weight ?? 10, once: Boolean(t.once), requires: t.requires ?? [],
  }));
}

/** An `op` this build does not know holds false: better a missing errand than one that cannot be finished. */
export function holds(cond: FlagCond, flagsOf: FlagsOf, owner: Id): boolean {
  const c = cond as { flag: string; op?: string; n?: number; chapterId?: Id };
  const value = flagsOf(c.chapterId ?? owner)[c.flag] ?? 0;
  const n = c.n ?? 0;
  switch (c.op ?? 'set') {
    case 'set': return value !== 0;
    case 'unset': return value === 0;
    case 'gte': return value >= n;
    case 'lt': return value < n;
    case 'eq': return value === n;
    default: return false;
  }
}
export const allHold = (conds: readonly FlagCond[], flagsOf: FlagsOf, owner: Id): boolean => conds.every((c) => holds(c, flagsOf, owner));
