// Dealing without a synced slot, and the small one-line actions: all synchronous, all from the cache
// (spec sections 3.2-3.5). Call prepare() first.
import { db, now } from '@/core/sdk';
import { allowed, dealCap } from './consent';
import { PACKS, packIdsFor } from './content';
import { FALLBACK_DECK, dealBase, packIdsOf, pickSession, pickSwap } from './dealer';
import { pickEchoFrom } from './echo';
import type { CustomDoc, RetiredDoc } from './store';
import { COLL, dealInput, getPrompt, poolOf, readKit, recordSeen, report } from './store';
import type { DealOptions, Depth, EchoSource, LocalDay, Pack, PackKind, Prompt, SessionOptions } from './types';

export function listPacks(kind?: PackKind): Pack[] {
  return kind ? PACKS.filter((p) => p.kind === kind) : PACKS.slice();
}

/** Every card of a pack, whatever the two of you may see of it; empty until its content is loaded (`useReady`, `prepare`). */
export function listPrompts(packId: string): readonly Prompt[] {
  return poolOf([packId]).prompts;
}

/** Chunks a deal needs: its own packs, plus the general deck that stands in when a `needs` deck is closed to me. */
export function chunksFor(opts: Pick<DealOptions, 'kind' | 'packs'>): string[] {
  const ids = packIdsFor(packIdsOf(opts, PACKS));
  const needs = ids.some((id) => PACKS.find((p) => p.id === id)?.needs);
  return needs && !ids.includes(FALLBACK_DECK) ? [...ids, FALLBACK_DECK] : ids;
}

export function allowedForMe(p: Prompt, o?: { cap?: Depth }): boolean {
  const kit = readKit();
  return allowed(p, { cap: o?.cap ?? kit.effective, topicsOn: kit.topicsOn, mutes: kit.mutes, retired: kit.retired });
}

export function packAvailability(pack: Pack): { open: boolean; reason?: 'topic' | 'depth'; playable: number } {
  const kit = readKit();
  const playable = poolOf([pack.id]).prompts.filter((p) => allowedForMe(p)).length;
  if (pack.needs && (!kit.topicsOn.includes(pack.needs) || kit.mutes.includes(pack.needs))) return { open: false, reason: 'topic', playable };
  if (pack.depths[0] > kit.effective) return { open: false, reason: 'depth', playable };
  return { open: true, playable };
}

export function dealOne(opts: DealOptions): Prompt | null {
  const { minutes: _m, ...single } = opts as Partial<SessionOptions> & DealOptions;
  return dealBase(poolOf(chunksFor(opts)), single, dealInput(readKit(), false)).cards[0]?.prompt ?? null;
}

export function dealSession(opts: SessionOptions): Prompt[] {
  return pickSession(poolOf(chunksFor(opts)), opts, dealInput(readKit(), false)).cards.map((c) => c.prompt);
}

/** A replacement for `current`: never deeper, never one of `opts.exclude`, preferably another form. */
export function swap(current: Prompt, opts: DealOptions): Prompt | null {
  const input = dealInput(readKit(), false);
  const hit = pickSwap(poolOf(chunksFor(opts)), opts, input, {
    replaced: { prompt: current, source: 'pack' }, index: 0, generation: 1, dealSeed: `${opts.seed}/${current.id}`,
    cap: dealCap(opts, input), everInSlot: [current.id, ...(opts.exclude ?? [])], day: input.today,
  });
  return hit?.card.prompt ?? null;
}

export function markSeen(promptId: string, scope: string, kind: 'shown' | 'passed' = 'shown'): void {
  const at = now();
  recordSeen(promptId, at, kind, scope);
  if (!promptId.startsWith('cu.')) return;
  const id = promptId.slice(3);
  if (!db.get<CustomDoc>(COLL.custom, id)) return;
  db.merge(COLL.custom, id, kind === 'shown' ? { usedAt: at } : { usedAt: null, usedSlot: null, passedAt: at })
    .catch(report('updating a written question'));
}

export function retire(promptId: string): void {
  retireWithText(promptId, getPrompt(promptId)?.text ?? '');
}

export function retireWithText(promptId: string, text: string): void {
  if (promptId.startsWith('cu.') || db.get(COLL.retired, promptId)) return;     // written questions are never retired
  db.set<RetiredDoc>(COLL.retired, promptId, { at: now(), text }).catch(report('retiring a card'));
}

export function unretire(promptId: string): void {
  db.del(COLL.retired, promptId).catch(report('bringing a card back'));
}

export function pickEcho<T extends EchoSource>(answered: T[], today: LocalDay, seed: string): T | null {
  const kit = readKit();
  return pickEchoFrom(answered, today, seed, {
    now: now(), seen: kit.seen, retired: kit.retired, topicsOn: kit.topicsOn, mutes: kit.mutes, getPrompt,
  });
}
