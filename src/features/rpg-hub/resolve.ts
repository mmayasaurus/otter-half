// The next tiny thing (spec 4.4): one list of rules, read top to bottom. Pure; nothing here knows about React or documents.
import type { Id, NodeKind } from '@/kits/rpg-engine';
import { GENERIC, labelOf, say } from './strings';
import type { LabelKey } from './strings';

export type ThingKind = 'begin' | 'make-hero' | 'my-half' | 'together-now' | 'resume' | 'swear-in' | 'next-node'
  | 'follow-up' | 'tie-up' | 'fork' | 'set-out' | 'tending' | 'odd-job' | 'learn' | 'knack' | 'orders' | 'kitbag' | 'sheet';
export type Act =
  /** A full app path, opened with goTo(). */
  | { t: 'go'; path: string }
  | { t: 'open-node'; expeditionId: string; nodeId: string; kind: NodeKind }
  | { t: 'set-out'; chapterId: Id; index: number; kind: 'story' | 'short' }
  | { t: 'swear-in'; defId: Id };
export type Cost = 'step' | 'free-together' | 'none';
export interface Thing { kind: ThingKind; key: string; label: string; act: Act; cost: Cost }
export type Note = 'steps-resting' | 'pick-sealed' | 'for-two-below' | 'chart-inking';

export interface Reach { nodeId: string; kind: NodeKind; title?: string; together: boolean; paid: boolean }
export interface HubInput {
  hasCampaign: boolean; hasMyHero: boolean; phase: 'prologue' | 'chapter' | 'tending';
  steps: { banked: number; freeNow: boolean };
  waitsForPartner: boolean;
  waitingOnMe: { runId: string; kind: NodeKind; what: 'plan' | 'vote' | 'kettle' | 'pick'; mainPath: boolean; openedAt: number; title?: string }[];
  mainRun: null | { runId: string; kind: NodeKind; together: boolean; gate: 'open' | 'ready' | 'waiting' | 'released'; title?: string };
  /** Open, not the main path; either opener. */
  sideRuns: { runId: string; kind: NodeKind; openedAt: number; title?: string }[];
  expedition: null | { id: string; myVote?: string; voteWaiting: boolean; reachable: Reach[] };
  /** The second half of a stop, not finished (rule 6). */
  followUp: null | { nodeId: string; kind: NodeKind; title?: string };
  /** The prologue scene, while it is still to be played. */
  swearIn: null | { defId: Id };
  chapter: null | {
    id: Id; index: number; title: string; regionName: string; available: boolean; tied: boolean; legs: number; legsDone: number;
    nextKind: 'story' | 'short';
  };
  flags: { regionId: Id; regionName: string }[];
  oddJobs: { id: Id; title: string }[];
  hero: null | { name: string; learnPending: boolean; knackPending: boolean; hasOrders: boolean };
  modules: { gear: boolean; quests: boolean };
  links: {
    hub(): string; hero(tab?: string): string; expedition(): string; run(runId: string, kind: NodeKind): string; slate(): string; gear(): string;
  };
}
export interface Resolved { primary: Thing; also: Thing[]; notes: Note[] }

const COST_ORDER: readonly Cost[] = ['none', 'free-together', 'step'];
const dearest = (costs: Cost[]): Cost => costs.reduce((a, b) => (COST_ORDER.indexOf(b) > COST_ORDER.indexOf(a) ? b : a), 'none');
const byOldest = (a: { openedAt: number; runId: string }, b: { openedAt: number; runId: string }): number =>
  a.openedAt - b.openedAt || (a.runId < b.runId ? -1 : a.runId > b.runId ? 1 : 0);

export function resolveNext(i: HubInput): Resolved {
  const go = (path: string): Act => ({ t: 'go', path });
  const make = (kind: ThingKind, id: string, row: LabelKey, act: Act, v: Record<string, string | number> = {}, cost: Cost = 'none'): Thing => {
    const key = id ? `${kind}:${id}` : kind;
    return { kind, key, label: labelOf(row, key, v), act, cost };
  };
  if (!i.hasCampaign) return { primary: make('begin', '', 'begin', go(i.links.hub())), also: [], notes: [] };
  if (!i.hasMyHero) return { primary: make('make-hero', '', 'make-hero', go(i.links.hero())), also: [], notes: [] };

  const { mainRun, expedition, chapter, followUp, links } = i;
  const rows: Thing[] = [];
  const notes: Note[] = [];
  const titled = (t: { kind: NodeKind; title?: string }): { title: string } => ({ title: t.title || GENERIC[t.kind] });
  /** A run is offered once, by the first row that has it. */
  const offered = new Set<string>();
  const toRun = (r: { runId: string; kind: NodeKind }): Act => go(links.run(r.runId, r.kind));

  // 1: my half of something
  for (const w of [...i.waitingOnMe].sort((a, b) => Number(b.mainPath) - Number(a.mainPath) || byOldest(a, b))) {
    if (offered.has(w.runId)) continue;
    offered.add(w.runId);
    rows.push(make('my-half', w.runId, `my-half.${w.what}`, toRun(w), titled(w)));
  }

  // 2, 3: the open moment of the main path. One that is kept for two makes no row at all: it lives on its own card.
  if (mainRun && !offered.has(mainRun.runId)) {
    const { together, gate } = mainRun;
    if (together && gate === 'ready') rows.push(make('together-now', mainRun.runId, 'together-now', toRun(mainRun), titled(mainRun)));
    else if (together && gate !== 'open' && i.waitsForPartner) notes.push('for-two-below');
    else rows.push(make('resume', mainRun.runId, together && gate !== 'open' ? 'resume.fray' : 'resume', toRun(mainRun), titled(mainRun)));
    offered.add(mainRun.runId);
  }

  // 4: anything else left open
  for (const r of [...i.sideRuns].sort(byOldest)) {
    if (offered.has(r.runId)) continue;
    offered.add(r.runId);
    rows.push(make('resume', r.runId, 'resume', toRun(r), titled(r)));
  }

  // 5 to 7: the way on. Steps are charged per node.
  const { banked, freeNow } = i.steps;
  const canStep = freeNow || banked >= 1;
  const free = (n: Reach): boolean => n.together || n.paid;
  const canOpen = (n: Reach): boolean => free(n) || canStep;
  const costOf = (n: Reach): Cost => (free(n) ? 'none' : freeNow ? 'free-together' : 'step');
  const legsLeft = chapter !== null && !chapter.tied && chapter.legsDone < chapter.legs;

  if (i.swearIn && !mainRun && !expedition) rows.push(make('swear-in', '', 'swear-in', { t: 'swear-in', defId: i.swearIn.defId }));
  if (followUp && !mainRun && followUp.kind !== 'tieup') {
    rows.push(make('follow-up', followUp.nodeId, 'follow-up', go(links.expedition()), titled(followUp)));
  }
  if (chapter && !mainRun && !expedition && !chapter.tied && chapter.available
    && (followUp?.kind === 'tieup' || (!followUp && chapter.legs > 0 && chapter.legsDone >= chapter.legs))) {
    rows.push(make('tie-up', chapter.id, 'tie-up', go(links.expedition()), { region: chapter.regionName }));
  }
  if (expedition && !mainRun && !followUp && expedition.reachable.length > 0) {
    const { reachable: ways, id } = expedition;
    if (ways.length > 1 && expedition.myVote !== undefined && expedition.voteWaiting) notes.push('pick-sealed');
    else if (!ways.some(canOpen)) notes.push('steps-resting');
    else if (ways.length > 1) {
      rows.push(make('fork', `${id}:${ways.map((w) => w.nodeId).join('+')}`, 'fork', go(links.expedition()), {}, dearest(ways.filter(canOpen).map(costOf))));
    } else {
      const [n] = ways as [Reach];
      rows.push(make('next-node', `${id}:${n.nodeId}`, `next.${n.kind}`, { t: 'open-node', expeditionId: id, nodeId: n.nodeId, kind: n.kind }, titled(n), costOf(n)));
    }
  }
  if (chapter && !expedition && !i.swearIn && !followUp && !mainRun && legsLeft) {
    const { id, legsDone, legs, title, nextKind } = chapter;
    if (!chapter.available) notes.push('chart-inking');
    else if (!canStep) notes.push('steps-resting');
    else {
      rows.push(make('set-out', `${id}:${legsDone}`, legsDone === 0 ? 'set-out' : 'set-out.again',
        { t: 'set-out', chapterId: id, index: legsDone, kind: nextKind }, { title, leg: legsDone + 1, legs }));
    }
  }

  // 8 to 14: off the path. Always something.
  if (i.modules.quests) {
    for (const f of i.flags) rows.push(make('tending', f.regionId, 'tending', go(links.slate()), { region: f.regionName }));
    for (const j of i.oddJobs) rows.push(make('odd-job', j.id, 'odd-job', go(links.slate()), { title: j.title }));
  }
  const hero = i.hero?.name ?? '';
  if (i.hero?.learnPending) rows.push(make('learn', '', 'learn', go(links.hero()), { hero }));
  if (i.hero?.knackPending) rows.push(make('knack', '', 'knack', go(links.hero('knacks'))));
  if (i.hero && !i.hero.hasOrders) rows.push(make('orders', '', 'orders', go(links.hero('orders'))));
  if (i.modules.gear) rows.push(make('kitbag', '', 'kitbag', go(links.gear())));
  const sheet = make('sheet', '', 'sheet', go(links.hero()), { hero });
  rows.push(sheet);

  const primary = rows[0] ?? sheet;
  const also: Thing[] = [];
  // "learn" and "sheet" open the same page, so only one of them is offered at a time
  const kinds = new Set<ThingKind>([primary.kind]);
  for (const row of rows) {
    if (also.length === 2) break;
    if (kinds.has(row.kind) || (row.kind === 'sheet' && kinds.has('learn'))) continue;
    kinds.add(row.kind);
    also.push(row);
  }
  return { primary, also, notes };
}

/** The one line above the big button, or nothing. `saved` is what waits on the "For two" card. */
export function captionOf(r: Resolved, banked: number, saved?: string): string | undefined {
  if (r.primary.cost === 'step') return say('caption.step', { n: banked });
  if (r.primary.cost === 'free-together') return say('caption.free');
  if (r.notes.includes('steps-resting')) return say('caption.steps-resting');
  if (r.notes.includes('pick-sealed')) return say('caption.pick-sealed');
  if (r.notes.includes('for-two-below')) {
    const line = say('caption.for-two-below', { title: saved ?? GENERIC.snarl });
    return line.charAt(0).toUpperCase() + line.slice(1);
  }
  if (r.notes.includes('chart-inking')) return say('caption.chart-inking');
  return undefined;
}
