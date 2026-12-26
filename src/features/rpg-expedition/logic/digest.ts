// The story of a finished expedition in under 4 KB: what the summary shows, live or from the stored copy.
import type { Id, ItemInstance, MemberId, Rarity, YarnEntry } from '@/kits/rpg-engine';
import type { ExpeditionDoc, GrantReceipt, RunDoc } from '@/kits/rpg-save';
import { runsOf } from './adapt';
import { nodeOf } from './map';
import type { Digest, DigestStop, Highlight, TripDoc, WaymarkDoc } from './types';

const FINDS_MAX = 24;
const HIGHLIGHTS_MAX = 3;
const CLOSE = 15;
const TIMES = 3;

export interface DigestInput {
  exp: ExpeditionDoc;
  trip: Pick<TripDoc, 'claims' | 'follow'>;
  runs: readonly RunDoc[];
  receiptOf(runId: string): GrantReceipt | undefined;
  itemOf(uid: string): Pick<ItemInstance, 'baseId' | 'rarity'> | undefined;
  yarn: readonly YarnEntry[];
  waymarks: readonly WaymarkDoc[];
  seats: { a: MemberId; b: MemberId | null };
}

/** At most one highlight of a kind, the first three that happened. Nothing here weighs one of us against the other. */
export function highlightsOf(entries: readonly YarnEntry[], syncs: number, waymarks: readonly WaymarkDoc[]): Highlight[] {
  const out: Highlight[] = [];
  const first = (test: (e: YarnEntry) => boolean): YarnEntry | undefined => entries.find(test);
  const splice = first((e) => typeof e.data.splice === 'string' && e.data.splice !== '');
  if (splice) out.push({ id: 'splice', v: { splice: String(splice.data.splice).slice(0, 60) } });
  if (first((e) => e.data.band === 'flourish')) out.push({ id: 'clean', v: {} });
  if (syncs >= TIMES) out.push({ id: 'insync', v: { n: syncs } });
  const close = first((e) => typeof e.data.closest === 'number' && e.data.closest < CLOSE && e.kind !== 'run.regroup');
  if (close) out.push({ id: 'close', v: {} });
  if (first((e) => e.data.band === 'setback')) out.push({ id: 'setback', v: {} });
  if (first((e) => e.data.fray === 1 && e.kind !== 'run.regroup')) out.push({ id: 'fray', v: {} });
  if (waymarks.some((w) => w.onArrival)) out.push({ id: 'waymark', v: {} });
  return out.slice(0, HIGHLIGHTS_MAX);
}

export function digestOf(i: DigestInput): Digest {
  const { exp, trip } = i;
  const own = runsOf(i.runs, exp.id).filter((r) => r.status === 'done' && r.outcome?.result !== 'regroup' && r.outcome?.result !== 'withdrew');
  const follow = Object.values(trip.follow);
  const members = [i.seats.a, i.seats.b].filter((m): m is MemberId => m !== null);
  const route = exp.path.flatMap((id): DigestStop[] => {
    const n = nodeOf(exp.map, id);
    if (!n) return [];
    const won = (['a', 'b'] as const).find((s) => trip.claims[`split.${n.row}.${s}`]);
    const split = won ? i.seats[won] : null;
    return [{
      nodeId: id, kind: n.kind, ...(n.defId ? { defId: n.defId } : {}),
      ...(trip.claims[`sync.${n.row}`] ? { sync: 1 as const } : {}), ...(split ? { split } : {}),
    }];
  });
  const finds: Record<MemberId, { baseId: Id; rarity: Rarity }[]> = {};
  const mats: Record<MemberId, Record<Id, number>> = {};
  for (const m of members) { finds[m] = []; mats[m] = {}; }
  let xp = 0;
  const ids = [...own.map((r) => r.id), ...follow];
  for (const runId of ids) {
    const r = i.receiptOf(runId);
    if (!r) continue;
    xp += r.xp;
    for (const m of members) {
      for (const uid of r.items[m] ?? []) {
        const item = i.itemOf(uid);
        if (item && finds[m]!.length < FINDS_MAX) finds[m]!.push({ baseId: item.baseId, rarity: item.rarity });
      }
      for (const [id, n] of Object.entries(r.mats[m] ?? {})) mats[m]![id] = (mats[m]![id] ?? 0) + n;
    }
  }
  const of = new Set(ids);
  const entries = i.yarn.filter((e) => typeof e.data.runId === 'string' && of.has(e.data.runId)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const marks = i.waymarks.filter((w) => w.expeditionId === exp.id && exp.path.includes(w.nodeId));
  return { v: 1, route, xp, finds, mats, highlights: highlightsOf(entries, route.filter((s) => s.sync).length, marks) };
}
