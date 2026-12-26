// "Since your last look": what happened on the road while this phone was elsewhere. No dates, no durations.
import type { MemberId } from '@/kits/rpg-engine';
import type { ExpeditionDoc, GrantReceipt, RunDoc } from '@/kits/rpg-save';
import { runsOf } from './adapt';
import { SINCE } from '../strings';

/** What this phone had seen of an expedition. Kept per device. */
export interface Look { stops: number; done: boolean; marks: number }
export interface SinceLine { id: keyof typeof SINCE; v: Record<string, string | number> }

export interface SinceInput {
  before: Look | undefined; exp: ExpeditionDoc; me: MemberId; partnerName: string;
  runs: readonly RunDoc[]; receiptOf(runId: string): GrantReceipt | undefined;
  /** Waymarks of my partner I have not read. */
  unread: number;
}
/** [] on a first look, and whenever nothing moved without me. */
export function sinceLast(i: SinceInput): SinceLine[] {
  const { before, exp } = i;
  if (!before) return [];
  const out: SinceLine[] = [];
  const fresh = exp.path.slice(before.stops);
  const done = runsOf(i.runs, exp.id).filter((r) => r.status === 'done' && r.outcome?.result !== 'regroup' && r.outcome?.result !== 'withdrew');
  const receipts = fresh.map((nodeId) => {
    const run = done.find((r) => 'nodeId' in r.origin && r.origin.nodeId === nodeId);
    return run ? i.receiptOf(run.id) : undefined;
  });
  const without = receipts.filter((r) => r && !r.took.includes(i.me));
  const unknown = receipts.filter((r) => !r).length;
  if (exp.status === 'done' && !before.done && (without.length || unknown)) out.push({ id: 'since.done', v: {} });
  else if (without.length && i.partnerName) out.push({ id: 'since.stops', v: { hero: i.partnerName, n: without.length } });
  else if (without.length + unknown) out.push({ id: 'since.both', v: { n: without.length + unknown } });
  const items = without.reduce((n, r) => n + (r?.items[i.me]?.length ?? 0), 0);
  if (items) out.push({ id: 'since.items', v: { n: items } });
  const marks = i.unread - before.marks;
  if (marks > 0) out.push({ id: 'since.marks', v: { n: marks } });
  return out;
}
