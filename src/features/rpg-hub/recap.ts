// The Yarn so far (spec 4.7): what a partner's play added to the story, told once and never as a tally.
import { recap } from '@/kits/rpg-engine';
import type { Id, ItemInstance, MemberId, YarnEntry } from '@/kits/rpg-engine';
import { say } from './strings';

export interface RecapInput {
  entries: readonly YarnEntry[]; recapAt: number; meId: MemberId; partnerId: MemberId | null;
  items: readonly Pick<ItemInstance, 'ownerId' | 'foundBy' | 'foundAt'>[];
  levelNow: number; levelSeen: number;
  names: Record<MemberId, string>;
  /** Content id to display name. */
  label(id: Id): string | undefined;
}
export interface RecapView { lines: string[]; best?: string; setback?: string; fray?: string; kitbag: boolean; level?: number; cursor: number }

export interface YarnFacts {
  band?: string; trait?: string; total?: number; best?: number; line?: string; fray?: number; result?: string;
  frayFor?: string; frayRule?: number; fraySkill?: string;
}
/** The one place that knows which data keys other modules write. Anything absent or of another type is undefined. */
export function yarnFacts(e: YarnEntry): YarnFacts {
  const d = e.data ?? {};
  const str = (k: string): string | undefined => { const v = d[k]; return typeof v === 'string' && v !== '' ? v : undefined; };
  const num = (k: string): number | undefined => { const v = d[k]; return typeof v === 'number' && Number.isFinite(v) ? v : undefined; };
  return {
    band: str('band'), trait: str('trait'), total: num('total'), best: num('best'), line: str('line'), fray: num('fray'), result: str('result'),
    frayFor: str('frayFor'), frayRule: num('frayRule'), fraySkill: str('fraySkill'),
  };
}

const ROLLED = ['run.scene', 'run.camp', 'run.tieup'];
const FOUGHT = ['run.untangle', 'run.knotty', 'run.snarl'];
const upperFirst = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** A new Tender gets a whole card of their own (4.9), so the slip does not tell it a second time. */
const TOLD = 'hero.sworn';

export function recapView(i: RecapInput): RecapView | null {
  const fresh = i.entries.filter((e) => e.at > i.recapAt && e.kind !== TOLD);
  const theirs = i.partnerId === null ? [] : fresh.filter((e) => e.by === i.partnerId).sort((a, b) => b.at - a.at);
  if (theirs.length === 0) return null;
  const facts = theirs.map((e) => ({ e, f: yarnFacts(e) }));
  const view: RecapView = {
    lines: recap(fresh, i.recapAt, i.meId, { include: 'all', max: 3, names: i.names, label: i.label }).lines,
    kitbag: i.items.some((it) => it.ownerId === i.meId && it.foundBy !== i.meId && it.foundAt > i.recapAt),
    cursor: Math.max(...fresh.map((e) => e.at)),
  };

  let roll: YarnFacts | undefined;
  let tug = 0;
  for (const { e, f } of facts) {
    if (ROLLED.includes(e.kind) && f.band === 'flourish' && (!roll || (f.total ?? 0) > (roll.total ?? 0))) roll = f;
    tug = Math.max(tug, f.best ?? 0);
  }
  if (roll) {
    view.best = roll.trait !== undefined && roll.total !== undefined
      ? say('recap.flourish', { trait: upperFirst(i.label(roll.trait) ?? roll.trait), total: roll.total }) : say('recap.flourish.kit');
  } else if (tug > 0) view.best = say('recap.tug', { best: tug });

  const slip = facts.find(({ e, f }) => f.band === 'setback' || e.kind === 'run.regroup');
  if (slip) view.setback = slip.f.line ? say('recap.setback', { line: slip.f.line }) : say('recap.setback.kit');

  const order = facts.find(({ e, f }) => e.kind === 'fray.held' && f.frayFor === i.meId && f.frayRule !== undefined);
  if (order) {
    const rule = order.f.frayRule!;
    const skill = order.f.fraySkill && i.label(order.f.fraySkill);
    view.fray = skill ? say('recap.fray', { rule, skill }) : say('recap.fray.rule', { rule });
  } else if (facts.some(({ e, f }) => FOUGHT.includes(e.kind) && f.fray === 1 && f.result !== 'regroup')) view.fray = say('recap.fray.kit');

  if (i.levelNow > i.levelSeen) view.level = i.levelNow;
  return view;
}

/** News that is only mine or ours moves the cursor by itself. null: leave it. */
export function quietCursor(entries: readonly YarnEntry[], recapAt: number, partnerId: MemberId | null): number | null {
  const fresh = entries.filter((e) => e.at > recapAt);
  if (fresh.length === 0 || fresh.some((e) => partnerId !== null && e.by === partnerId && e.kind !== TOLD)) return null;
  return Math.max(...fresh.map((e) => e.at));
}
