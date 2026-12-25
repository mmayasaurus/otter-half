// Soundings: which answers form an exchange, which are kept, and what may be cleared away (spec 4.7). Pure.
import { KEEP_WINDOW_MS, needsKeep, ORPHAN_TTL_MS } from './plan';
import type { Answer, Draft, MemberId, Plan } from './plan';

/** The parts of a synced document these functions look at. */
export interface DocLike<T> {
  id: string;
  data: T | undefined;
  createdBy: MemberId;
  createdAt: number;
  updatedAt: number;
  locked?: boolean;
}

export interface Exchange {
  /** `${sid}.${slot}` */
  key: string;
  sessionId: string;
  slot: number;
  cardId: string;
  depth: 1 | 2 | 3 | 4;
  heat: 0 | 1 | 2 | 3;
  /** by member id */
  answers: Record<MemberId, { docId: string; kind: 'typed' | 'aloud'; text?: string; keep: boolean }>;
  /** when the later of the two was written */
  at: number;
  needsKeep: boolean;
  /** listed in Soundings: nothing to keep, or both kept it */
  kept: boolean;
}

/** `${sid}.${slot}.${memberId}`: session ids may hold dots (Moonpath stages do), the last two parts never. */
function slotKeyOf(id: string): string {
  return id.slice(0, id.lastIndexOf('.'));
}

export function exchangesOf(docs: readonly DocLike<Answer>[], isDrifted: (sid: string, slot: number) => boolean = () => false): Exchange[] {
  const bySlot = new Map<string, DocLike<Answer>[]>();
  for (const d of docs) {
    if (d.locked || !d.data) continue;
    const key = slotKeyOf(d.id);
    const list = bySlot.get(key);
    if (list) list.push(d);
    else bySlot.set(key, [d]);
  }
  const out: Exchange[] = [];
  for (const [key, pair] of bySlot) {
    if (pair.length !== 2) continue;
    const [a, b] = pair as [DocLike<Answer>, DocLike<Answer>];
    const x = a.data!;
    const y = b.data!;
    if (x.cardId !== y.cardId || a.createdBy === b.createdBy || isDrifted(x.sessionId, x.slot)) continue;
    const keep = needsKeep(x);
    out.push({
      key, sessionId: x.sessionId, slot: x.slot, cardId: x.cardId, depth: x.depth, heat: x.heat,
      answers: Object.fromEntries(pair.map((d) => [d.createdBy, {
        docId: d.id, kind: d.data!.kind, ...(d.data!.text !== undefined ? { text: d.data!.text } : {}), keep: d.data!.keep === true,
      }])),
      at: Math.max(a.createdAt, b.createdAt),
      needsKeep: keep,
      kept: !keep || (x.keep === true && y.keep === true),
    });
  }
  return out.sort((a, b) => b.at - a.at || b.slot - a.slot);
}

/** When each card was last talked about, for the Ours pile. */
export function lastAnsweredOf(exchanges: readonly Exchange[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of exchanges) out.set(e.cardId, Math.max(out.get(e.cardId) ?? 0, e.at));
  return out;
}

export interface PurgeInput {
  answers: readonly DocLike<Answer>[];
  drafts: readonly DocLike<Draft>[];
  /** Plans by session id. Leave a session out only when its plan is known to be gone. */
  plans: ReadonlyMap<string, Plan>;
  me: MemberId;
  members: readonly MemberId[];
  now: number;
}

/** A plan can reach this phone a little after its answers did; this long is always enough. */
const SETTLE_MS = 24 * 3_600_000;

export function purgeTargets(x: PurgeInput): { answers: string[]; drafts: string[] } {
  const answers = new Set<string>();
  const drifted = (sid: string, slot: number): boolean => x.plans.get(sid)?.slots[slot]?.drifted === true;
  const paired = new Set<string>();
  for (const e of exchangesOf(x.answers, drifted)) {
    const ids = Object.values(e.answers).map((a) => a.docId);
    ids.forEach((id) => paired.add(id));
    if (e.kept) continue;
    const plan = x.plans.get(e.sessionId);
    const age = x.now - e.at;
    const both = (has: (m: MemberId) => boolean): boolean => x.members.length === 2 && x.members.every(has);
    // Whoever answered first gets to read the reply, however long they are away. Only the 45 days end that.
    const over = plan
      ? both((m) => plan.closed?.[m] === true) || (both((m) => plan.seen?.[m]?.[e.slot] === true) && age >= KEEP_WINDOW_MS)
      : age >= SETTLE_MS;
    if (over || age >= ORPHAN_TTL_MS) ids.forEach((id) => answers.add(id));
  }
  for (const d of x.answers) {
    if (d.createdBy !== x.me || paired.has(d.id) || !d.data) continue;
    const age = x.now - d.createdAt;
    const plan = x.plans.get(d.data.sessionId);
    const slot = plan?.slots[d.data.slot];
    // Closing the Summary means every bubble has popped: whatever is still alone then stays alone.
    const gone = plan
      ? plan.closed?.[x.me] === true || (slot !== undefined && (slot.drifted === true || slot.cardId !== d.data.cardId))
      : age >= SETTLE_MS;
    if (gone || age >= ORPHAN_TTL_MS) answers.add(d.id);
  }
  const drafts = x.drafts.filter((d) => {
    const sid = slotKeyOf(slotKeyOf(d.id));
    const plan = x.plans.get(sid);
    return plan ? plan.closed?.[x.me] === true : x.now - d.updatedAt >= SETTLE_MS;
  }).map((d) => d.id);
  return { answers: [...answers], drafts };
}
