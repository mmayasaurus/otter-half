// "It noticed": how far a job is, read from what the two of you did anyway. Nobody reports anything to the Slate.
import type { CheckBand, ContentIndex, EncounterDef, Id, LooseEndDef, MemberId, NodeKind, YarnEntry } from '@/kits/rpg-engine';
import type { Counter, ReceiptRow } from '@/kits/rpg-save';
import type { Job, JobGoal } from './model';

export interface Evidence {
  /** Newest or oldest first, it makes no difference. */
  yarn: readonly YarnEntry[];
  receipts: readonly ReceiptRow[];
  counters: Partial<Record<Counter, number>>;
  index: ContentIndex | null;
}
export interface Counted { since: number; base?: number }

/** Is a module in this build, and open? */
export type Registered = (moduleId: string) => boolean;

/** Who plays each kind. Traders and caches leave no line in the Yarn, so nothing can count them. */
const PLAYED_BY: Partial<Record<NodeKind, string>> = {
  untangle: 'rpg-battle', knotty: 'rpg-battle', snarl: 'rpg-battle', scene: 'rpg-story', tieup: 'rpg-story', camp: 'rpg-campfire',
};
export function countable(job: Pick<Job, 'goal' | 'gone'>, has: Registered): boolean {
  const g = job.goal;
  if (job.gone) return false;
  switch (g.k) {
    case 'settle': case 'splice': case 'cash': case 'untie': case 'insync': case 'counter': return true;
    case 'node': return PLAYED_BY[g.kind] !== undefined && has(PLAYED_BY[g.kind]!);
    case 'check': return has('rpg-story');
    case 'kettle': return has('rpg-campfire');
    case 'gift': case 'craft': case 'upgrade': return has('rpg-gear');
    case 'waymark': return has('rpg-expedition');
    case 'errand': return has('rpg-lodge');
    case 'fish': return has('rpg-fishing');
    case 'cook': return has('rpg-galley');
    case 'unknown': return false;
  }
}
export const needsPartner = (job: Pick<Job, 'goal'>): boolean =>
  job.goal.k === 'gift' || job.goal.k === 'waymark' || (job.goal.k === 'cash' && Boolean(job.goal.partners));

/** The shared counter behind a goal, for goals that are counted that way. */
export function counterFor(goal: JobGoal): Counter | undefined {
  switch (goal.k) {
    case 'fish': return 'rpg.fish';
    case 'cook': return 'rpg.meals';
    case 'insync': return 'rpg.insync';
    case 'counter': return goal.counter;
    default: return undefined;
  }
}

const BATTLES = new Set(['run.untangle', 'run.knotty', 'run.snarl']);
const CHECKED = new Set(['run.scene', 'run.tieup']);
const BANDS: readonly CheckBand[] = ['setback', 'mixed', 'clean', 'flourish'];

/** A run that got somewhere. Coming back another day is no result, and takes nothing away. */
export const advanced = (e: YarnEntry): boolean =>
  e.kind.startsWith('run.') && e.kind !== 'run.regroup' && e.data['result'] !== 'regroup' && e.data['result'] !== 'withdrew';
export const isBattle = (e: YarnEntry): boolean => BATTLES.has(e.kind);

/** The Loose Ends a fight held. `null` when its definition is not loaded. */
export function foesOf(e: YarnEntry, index: ContentIndex | null): Id[] | null {
  const def = index?.get<EncounterDef>('encounter', String(e.data['defId'] ?? ''));
  return def ? def.foes.filter((id) => index!.has('looseEnd', id)) : null;
}
function settledIn(e: YarnEntry, index: ContentIndex | null, family?: Id): number {
  const foes = foesOf(e, index);
  if (!foes) return family ? 0 : 1;
  return family ? foes.filter((id) => index!.get<LooseEndDef>('looseEnd', id)?.family === family).length : foes.length;
}
/** `c3u2`: marks cashed and knots untied, as a finished fight writes them. */
export function tallyOf(e: YarnEntry): { cashes: number; unties: number } {
  const m = /^c(\d+)u(\d+)$/.exec(String(e.data['tally'] ?? ''));
  return { cashes: Number(m?.[1] ?? 0), unties: Number(m?.[2] ?? 0) };
}

/** What one entry adds to a goal. */
function worth(e: YarnEntry, goal: JobGoal, index: ContentIndex | null): number {
  switch (goal.k) {
    case 'gift': return Number(e.kind === 'gift.given');
    case 'waymark': return Number(e.kind === 'waymark.left');
    case 'errand': return Number(e.kind === 'errand.back');
    default: break;
  }
  if (!advanced(e)) return 0;
  switch (goal.k) {
    case 'settle': return isBattle(e) ? settledIn(e, index, goal.family) : 0;
    case 'node': return Number(goal.kind === undefined || e.kind === `run.${goal.kind}`);
    case 'kettle': return Number(e.kind === 'run.camp');
    case 'splice': return Number(isBattle(e) && Boolean(e.data['splice']));
    case 'cash': return isBattle(e) ? tallyOf(e).cashes : 0;
    case 'untie': return isBattle(e) ? tallyOf(e).unties : 0;
    case 'check': {
      const band = BANDS.indexOf(e.data['band'] as CheckBand);
      return Number(CHECKED.has(e.kind) && band >= 0 && band >= (goal.band ? BANDS.indexOf(goal.band) : 0));
    }
    default: return 0;
  }
}

/** Everything `who` did toward a goal, without a ceiling. A thing done together counts for each of the two. */
export function count(slot: Counted, goal: JobGoal, ev: Evidence, who: MemberId): number {
  const counter = counterFor(goal);
  if (counter) return Math.max(0, (ev.counters[counter] ?? 0) - (slot.base ?? 0));
  if (goal.k === 'craft' || goal.k === 'upgrade') {
    return ev.receipts.filter((r) => r.by === who && r.at >= slot.since
      && (goal.k === 'upgrade' ? r.kind === 'upgrade' : (r.kind === 'exchange' || r.kind === 'pledge') && r.made === 'item')).length;
  }
  let sum = 0;
  for (const e of ev.yarn) if (e.at >= slot.since && (e.by === who || e.by === 'both')) sum += worth(e, goal, ev.index);
  return sum;
}

/** 0 to `job.n`, for one member. It is also "a half" of a pair form. */
export const progress = (slot: Counted, job: Job, ev: Evidence, who: MemberId): number => Math.min(job.n, count(slot, job.goal, ev, who));
export const halfIn = (slot: Counted, job: Job, ev: Evidence, who: MemberId): boolean => progress(slot, job, ev, who) >= job.n;

export interface SlotView {
  /** Undefined when the form has been withdrawn, or cannot be read right now. */
  job?: Job;
  have: number; n: number; ready: boolean;
  /** The job left the content or cannot be counted any more: it is paid anyway. */
  withdrawn: boolean;
  /** Its chapter is out of range, so nothing can be said about it yet. */
  unread: boolean;
}
export function slotView(slot: Counted, job: Job | undefined, o: { complete: boolean; has: Registered; ev: Evidence; who: MemberId }): SlotView {
  if (!job && !o.complete) return { have: 0, n: 1, ready: false, withdrawn: false, unread: true };
  if (!job || !countable(job, o.has)) return { have: 1, n: 1, ready: true, withdrawn: true, unread: false };
  const have = progress(slot, job, o.ev, o.who);
  return { job, have, n: job.n, ready: have >= job.n, withdrawn: false, unread: false };
}
