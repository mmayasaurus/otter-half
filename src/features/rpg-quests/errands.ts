// Side errands: which are open, where each one is, and what the next button does. Pure.
import { rollInt, rollKey } from '@/kits/rpg-engine';
import type { ContentIndex, EncounterDef, Id, MemberId, NodeKind, YarnEntry } from '@/kits/rpg-engine';
import type { QuestDoc } from '@/kits/rpg-save';
import { advanced, foesOf, isBattle } from './evidence';
import type { Errand, FlagsOf, Step, StepGoal } from './model';
import { START } from './model';
import { allHold, holds } from './normalize';

export const isVisitId = (questId: Id): boolean => questId.startsWith('tend.');

export const available = (errands: readonly Errand[], quests: ReadonlyMap<Id, QuestDoc>, flagsOf: FlagsOf): Errand[] =>
  errands.filter((e) => !quests.has(e.id) && allHold(e.requires, flagsOf, e.chapterId));

/** The first step nobody has ticked, or -1 when all are. */
export const currentIndex = (errand: Pick<Errand, 'steps'>, quest: Pick<QuestDoc, 'steps'>): number =>
  errand.steps.findIndex((s) => quest.steps[s.id] === undefined);
/** When the present step began: the moment the one before it was ticked. */
export const stepSince = (errand: Pick<Errand, 'steps'>, quest: QuestDoc, i: number): number =>
  quest.steps[i > 0 ? errand.steps[i - 1]!.id : START]?.doneAt ?? quest.startedAt;

export interface StepCtx {
  yarn: readonly YarnEntry[]; index: ContentIndex | null; flagsOf: FlagsOf;
  me: MemberId; partner: MemberId | null;
  /** The partner has a Tender, is about, and has not asked to be skipped. */
  waitsForPartner: boolean;
}

const runsOf = (goal: Extract<StepGoal, { k: 'run' }>, since: number, yarn: readonly YarnEntry[]): YarnEntry[] =>
  yarn.filter((e) => e.kind === `run.${goal.kind}` && e.data['defId'] === goal.defId && e.at >= since && advanced(e));
const fightsWith = (looseEndId: Id, since: number, ctx: Pick<StepCtx, 'yarn' | 'index'>): { e: YarnEntry; n: number }[] =>
  ctx.yarn.filter((e) => e.at >= since && isBattle(e) && advanced(e))
    .map((e) => ({ e, n: (foesOf(e, ctx.index) ?? []).filter((id) => id === looseEndId).length })).filter((x) => x.n > 0);

const didIt = (list: readonly YarnEntry[], who: MemberId): boolean => list.some((e) => e.by === who || e.by === 'both');
/** `fray` stands for whoever he was with; the Yarn never says it of a run, and if it did it would be the reader's. */
function names(list: readonly YarnEntry[], me: MemberId): MemberId | 'both' {
  const by = new Set(list.map((e) => (e.by === 'fray' ? me : e.by)));
  return by.has('both') || by.size > 1 ? 'both' : [...by][0] as MemberId;
}

/** Who finished the present step, or null while it is open. `bring` is only ever ticked by its payment. */
export function stepDone(errand: Errand, quest: QuestDoc, i: number, ctx: StepCtx): { by: MemberId | 'both' } | null {
  const step = errand.steps[i];
  if (!step) return null;
  const since = stepSince(errand, quest, i);
  const { goal } = step;
  switch (goal.k) {
    case 'run': {
      const runs = runsOf(goal, since, ctx.yarn);
      if (!runs.length) return null;
      if (goal.who !== 'each') return { by: names(runs.slice(-1), ctx.me) };
      const both = didIt(runs, ctx.me) && ctx.partner !== null && didIt(runs, ctx.partner);
      if (both || runs.some((e) => e.by === 'both')) return { by: 'both' };
      return !ctx.waitsForPartner && runs.length >= 2 ? { by: names(runs, ctx.me) } : null;
    }
    case 'settle': {
      const fights = fightsWith(goal.looseEndId, since, ctx);
      return settledCount(fights) >= goal.n ? { by: names(fights.map((f) => f.e), ctx.me) } : null;
    }
    case 'flag': return holds(goal.cond, ctx.flagsOf, errand.chapterId) ? { by: ctx.me } : null;
    case 'done': return { by: ctx.me };
    case 'bring': return null;
  }
}
const settledCount = (fights: readonly { n: number }[]): number => fights.reduce((sum, f) => sum + f.n, 0);

/** A small fight that holds the wanted Loose End: one of the three smallest of the errand's own chapter. */
export function pickEncounter(errand: Pick<Errand, 'id' | 'chapterId'>, looseEndId: Id, fought: number, seed: string, index: ContentIndex): Id | null {
  const all = (index.all('encounter') as EncounterDef[]).filter((e) => !e.deprecated && !e.snarl && e.foes.includes(looseEndId)
    && chapterOfEncounter(e.id, index) === errand.chapterId)
    .sort((a, b) => a.foes.length - b.foes.length || (a.id < b.id ? -1 : 1)).slice(0, 3);
  if (!all.length) return null;
  return all[rollInt(seed, rollKey('quest', errand.id, fought, 'party', 'pick'), all.length)]!.id;
}
/** Encounters carry no chapter; every pack starts their ids with its own. */
const chapterOfEncounter = (id: Id, index: ContentIndex): Id | undefined =>
  (index.all('chapter') as { id: Id }[]).find((c) => id.startsWith(`${c.id}-`))?.id;

export type StepAction =
  | { t: 'begin' }
  | { t: 'go'; kind: NodeKind; defId: Id; as: 'scene' | 'untangle' | 'half' | 'fray-half' | 'mine' }
  | { t: 'theirs'; kind: NodeKind; defId: Id }
  | { t: 'back'; runId: string }
  | { t: 'half-in' }
  | { t: 'bring'; materialId: Id; n: number; have: number }
  | { t: 'trail' }
  | { t: 'closed' }
  | { t: 'flag' }
  | { t: 'hand-in' }
  | { t: 'done' };

export interface ActionCtx extends StepCtx {
  seed: string;
  /** `quest.runId`, when that run is still open. */
  openRunId?: string | null;
  materials: Record<Id, number>;
  /** Is the module that plays this kind in the build? */
  plays(kind: NodeKind): boolean;
}

/** Whoever did the nearest run before this step offers it to the other one. */
function finder(errand: Errand, quest: QuestDoc, i: number): MemberId | 'both' | undefined {
  for (let k = i - 1; k >= 0; k--) if (errand.steps[k]!.goal.k === 'run') return quest.steps[errand.steps[k]!.id]?.by;
  return undefined;
}

/** What the one button of an errand does right now, for me. */
export function stepAction(errand: Errand, quest: QuestDoc | undefined, ctx: ActionCtx): StepAction {
  if (!quest) return { t: 'begin' };
  if (quest.state === 'done') return { t: 'done' };
  const i = currentIndex(errand, quest);
  if (i < 0) return { t: 'hand-in' };
  const { goal } = errand.steps[i] as Step;
  const since = stepSince(errand, quest, i);
  switch (goal.k) {
    case 'run': {
      const runs = runsOf(goal, since, ctx.yarn);
      const halfIn = goal.who === 'each' && didIt(runs, ctx.me);
      if (halfIn && ctx.waitsForPartner) return { t: 'half-in' };
      if (ctx.openRunId) return { t: 'back', runId: ctx.openRunId };
      if (!ctx.plays(goal.kind)) return { t: 'closed' };
      const go = { t: 'go', kind: goal.kind, defId: goal.defId } as const;
      if (goal.who === 'each') return { ...go, as: halfIn || (runs.length > 0 && !ctx.waitsForPartner) ? 'fray-half' : 'half' };
      const by = goal.who === 'other' && ctx.waitsForPartner ? finder(errand, quest, i) : undefined;
      if (by === ctx.me) return { t: 'theirs', kind: goal.kind, defId: goal.defId };
      if (by !== undefined && by !== 'both') return { ...go, as: 'mine' };
      return { ...go, as: goal.kind === 'scene' || goal.kind === 'tieup' ? 'scene' : 'untangle' };
    }
    case 'settle': {
      if (ctx.openRunId) return { t: 'back', runId: ctx.openRunId };
      const fought = fightsWith(goal.looseEndId, since, ctx).length;
      const defId = ctx.index ? pickEncounter(errand, goal.looseEndId, fought, ctx.seed, ctx.index) : null;
      return defId && ctx.plays('untangle') ? { t: 'go', kind: 'untangle', defId, as: 'untangle' } : { t: 'trail' };
    }
    case 'bring': return { t: 'bring', materialId: goal.materialId, n: goal.n, have: ctx.materials[goal.materialId] ?? 0 };
    case 'flag': return { t: 'flag' };
    // ticks itself on the next look
    case 'done': return { t: 'flag' };
  }
}

/** `2 of 3` for a step that is a pile of small things. */
export function stepProgress(errand: Errand, quest: QuestDoc, i: number, ctx: Pick<StepCtx, 'yarn' | 'index'>): { have: number; n: number } | null {
  const goal = errand.steps[i]?.goal;
  if (goal?.k !== 'settle') return null;
  return { have: Math.min(goal.n, settledCount(fightsWith(goal.looseEndId, stepSince(errand, quest, i), ctx))), n: goal.n };
}

/** Both of you, when both names are on the rope. */
export function handedBy(quest: QuestDoc, me: MemberId): MemberId | 'both' {
  const by = new Set(Object.entries(quest.steps).filter(([id]) => id !== START).map(([, s]) => s.by));
  return by.has('both') || by.size > 1 ? 'both' : [...by][0] ?? me;
}
