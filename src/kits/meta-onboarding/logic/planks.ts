// The planks as pure functions (spec 4.8). A plank is a fact seen on my phone and latched for good.
import type { AutoPlank, PlanksDoc } from '../docs';
import type { DayKey, Plank, PlankId, PushSlotState } from '../types';

export const PLANK_IDS: readonly PlankId[] = ['installed', 'otter', 'nudges', 'first-touch', 'raft-key'];
type Field = 'installed' | 'otter' | 'nudges' | 'firstTouch' | 'raftKey';
const FIELD: Record<PlankId, Field> = {
  installed: 'installed', otter: 'otter', nudges: 'nudges', 'first-touch': 'firstTouch', 'raft-key': 'raftKey',
};

export interface PlankFacts {
  standalone: boolean;
  hasOtter: boolean;
  /** undefined: still finding out; null: this build has no nudges. */
  push: PushSlotState | null | undefined;
  nudgesAnswered: boolean;
  touched: boolean;
  keyAvailable: boolean;
  keySaved: boolean;
}

/** What to merge into my planks document now, or null when nothing changed. Never unsets anything. */
export function latch(doc: PlanksDoc | undefined, f: PlankFacts): Partial<PlanksDoc> | null {
  const cur = doc ?? {};
  const patch: Partial<PlanksDoc> = {};
  const auto = new Set<AutoPlank>(cur.auto ?? []);
  if (f.standalone && !cur.installed) patch.installed = true;
  if (f.hasOtter && !cur.otter) patch.otter = true;
  if (f.touched && !cur.firstTouch) patch.firstTouch = true;
  if (!cur.nudges) {
    if (f.nudgesAnswered || f.push === 'subscribed' || f.push === 'denied') patch.nudges = true;
    else if (f.push === null || f.push === 'unsupported') {
      patch.nudges = true;
      auto.add('nudges');
    }
  }
  if (!cur.raftKey) {
    if (f.keySaved) patch.raftKey = true;
    else if (!f.keyAvailable) {
      patch.raftKey = true;
      auto.add('raft-key');
    }
  }
  // A plank that applies after all (a key was saved, nudges were chosen) stops being automatic.
  if (f.keySaved) auto.delete('raft-key');
  if (f.nudgesAnswered || f.push === 'subscribed' || f.push === 'denied') auto.delete('nudges');
  if (f.keySaved && !cur.charm) patch.charm = true;
  if (auto.size !== (cur.auto ?? []).length) patch.auto = [...auto];
  return Object.keys(patch).length ? patch : null;
}

const isAuto = (doc: PlanksDoc | undefined, id: PlankId): boolean => (doc?.auto ?? []).some((a) => a === id);

/** The planks worth drawing: one that laid itself for everybody aboard is left out. */
export function visiblePlanks(mine: PlanksDoc | undefined, theirs: PlanksDoc | undefined, paired: boolean): Plank[] {
  return PLANK_IDS
    .filter((id) => !(isAuto(mine, id) && (!paired || isAuto(theirs, id))))
    .map((id) => ({ id, mine: mine?.[FIELD[id]] === true, theirs: paired && theirs?.[FIELD[id]] === true }));
}
export const isBuilt = (planks: readonly Plank[], paired: boolean): boolean =>
  paired && planks.length > 0 && planks.every((p) => p.mine && p.theirs);
export function plankCount(planks: readonly Plank[]): { n: number; total: number } {
  return { n: planks.reduce((sum, p) => sum + Number(p.mine) + Number(p.theirs), 0), total: planks.length * 2 };
}

export type PlanksView = 'building' | 'built' | 'hidden';
export const PLANKS_HIDE_AFTER = 30;
export const PLANKS_TUCK_FROM = 7;
export function planksView(i: { built: boolean; builtDay?: DayKey; today: DayKey; journeyDay: number; tucked: boolean }): PlanksView {
  if (i.built) return i.builtDay === undefined || i.builtDay === i.today ? 'built' : 'hidden';
  if (i.tucked || i.journeyDay > PLANKS_HIDE_AFTER) return 'hidden';
  return 'building';
}
