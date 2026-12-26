// What the hub needs from rpg-save (and three read contracts of sibling features) beyond the kit's own hooks (spec 11.4).
// Pure readers first, the hooks around them below. RpgGate watches for documents of a newer build, so a document that cannot
// be read here is simply left out.
import { useMemo } from 'react';
import { useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { useToday } from '@/core/services';
import type { ChapterDef, ContentIndex, EncounterDef, Id, MemberId, NodeKind, OddJobDef } from '@/kits/rpg-engine';
import { COLLECTIONS, NewerThanMe, RpgError, migrate, rpgLinks, useQuests } from '@/kits/rpg-save';
import type { Campaign, CollectionKey, ExpeditionDoc, HeroDoc, OrdersDoc, QuestDoc, RunDoc, SealDoc } from '@/kits/rpg-save';
import { fmt } from '@/kits/rpg-ui';
import type { HubInput } from './resolve';
import { AND_FRIENDS } from './strings';

export function readDocs<T>(key: CollectionKey, docs: readonly Pick<Doc<unknown>, 'data'>[]): T[] {
  const out: T[] = [];
  for (const { data } of docs) {
    if (!data) continue; // sealed: known to exist, nothing to read
    try {
      out.push(migrate<T>(key, data));
    } catch (err) {
      if (!(err instanceof NewerThanMe || err instanceof RpgError)) throw err;
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ names of things (6.2)

/** What a run or a node is called. undefined: use the generic word for its kind. */
export function titleOf(index: ContentIndex | null, kind: NodeKind, defId: Id | undefined): string | undefined {
  if (!index || !defId) return undefined;
  if (kind === 'scene' || kind === 'tieup') return index.get<{ title: string }>('scene', defId)?.title;
  if (kind === 'snarl' || kind === 'untangle' || kind === 'knotty') {
    const encounter = index.get<EncounterDef>('encounter', defId);
    if (kind === 'snarl') return index.get<{ name: string }>('snarl', encounter?.snarl ?? defId)?.name;
    const first = encounter?.foes[0];
    const name = first && index.get<{ name: string }>('looseEnd', first)?.name;
    return name && encounter!.foes.length > 1 ? fmt(AND_FRIENDS, { name }, { maxLen: 40 }) : name || undefined;
  }
  return undefined;
}

const LABEL_KINDS = ['skill', 'looseEnd', 'encounter', 'snarl', 'scene', 'item', 'chapter', 'recipe', 'knack', 'npc'] as const;
/** The display name behind a content id, for Dabble's sentences. */
export function contentLabel(index: ContentIndex | null, id: Id): string | undefined {
  if (!index) return undefined;
  for (const kind of LABEL_KINDS) {
    const def = index.get<{ name?: string; title?: string }>(kind, id);
    const text = def?.name ?? def?.title;
    if (text) return text;
  }
  return titleOf(index, 'untangle', id);
}

// ------------------------------------------------------------------------------------------------ the second half of a stop (4.4 rule 6)

export interface FollowUp { nodeId: string; kind: NodeKind; defId: Id; openRunId?: string }
const UNFINISHED = ['regroup', 'withdrew'];

export function pendingFollowUp(i: {
  expedition: Pick<ExpeditionDoc, 'id' | 'map' | 'path'> | undefined;
  runs: readonly RunDoc[];
  /** `rpg-expedition.trips/{expId}.follow`: node id to run id. */
  follow: Readonly<Record<string, string>>;
  tieupSceneId: Id | undefined; lineTied: boolean;
  /** Where a follow-up run of this expedition returns to. */
  returnTo: string;
}): FollowUp | null {
  const node = i.expedition?.map.nodes.find((n) => n.id === i.expedition!.path.at(-1));
  if (!node) return null;
  const tag = /^then:([a-z]+):(.+)$/.exec(node.tags?.find((t) => t.startsWith('then:')) ?? '');
  const next = tag ? { kind: tag[1] as NodeKind, defId: tag[2]! }
    : node.kind === 'snarl' && i.tieupSceneId ? { kind: 'tieup' as const, defId: i.tieupSceneId } : null;
  if (!next || (next.kind === 'tieup' && i.lineTied)) return null;

  const known = i.follow[node.id];
  const first = i.runs.find((r) => r.id === known);
  const theirs = i.runs.filter((r) => r === first
    || ('free' in r.origin && r.defId === next.defId && r.returnTo === (first?.returnTo ?? i.returnTo) && r.openedAt >= (first?.openedAt ?? 0)));
  const open = theirs.find((r) => r.status === 'open');
  const at = { nodeId: node.id, ...next, ...(open ? { openRunId: open.id } : {}) };
  if (next.kind === 'tieup') return at;
  if (known !== undefined && !first) return null; // swept long ago, so it was finished
  return theirs.some((r) => r.status === 'done' && !UNFINISHED.includes(r.outcome?.result ?? '')) ? null : at;
}

// ------------------------------------------------------------------------------------------------ halves that are mine to add

const WHAT: Partial<Record<NodeKind, HubInput['waitingOnMe'][number]['what']>> =
  { untangle: 'plan', knotty: 'plan', snarl: 'plan', scene: 'vote', tieup: 'vote', camp: 'kettle' };
export interface MyHalf { runId: string; kind: NodeKind; defId?: Id; what: HubInput['waitingOnMe'][number]['what']; openedAt: number }

export function halvesForMe(i: {
  seals: readonly SealDoc[]; runs: readonly RunDoc[]; meId: MemberId; partnerId: MemberId | null;
  /** `rpg-campfire.answers`: a Kettle question outlives its run. */
  answers?: readonly { runId: string; memberId: MemberId; sealedAt: number }[];
}): MyHalf[] {
  if (!i.partnerId) return [];
  const out = new Map<string, MyHalf>();
  const mine = new Map(i.seals.filter((s) => s.memberId === i.meId).map((s) => [s.ctx, s]));
  for (const s of i.seals) {
    if (s.memberId !== i.partnerId || !s.locked || s.by === 'fray' || !s.runId || out.has(s.runId)) continue;
    const run = i.runs.find((r) => r.id === s.runId);
    if (run?.status !== 'open' || (run.battle && s.epoch !== run.battle.round)) continue;
    const m = mine.get(s.ctx);
    if (m?.locked && m.epoch === s.epoch) continue;
    out.set(run.id, { runId: run.id, kind: run.kind, defId: run.defId, what: WHAT[run.kind] ?? 'pick', openedAt: run.openedAt });
  }
  const answers = i.answers ?? [];
  const answered = new Set(answers.filter((a) => a.memberId === i.meId).map((a) => a.runId));
  // I have answered, whatever the marker seal of that run says
  for (const id of answered) if (out.get(id)?.what === 'kettle') out.delete(id);
  const newest = answers.filter((a) => a.memberId === i.partnerId && !answered.has(a.runId)).sort((a, b) => b.sealedAt - a.sealedAt)[0];
  if (newest) out.set(newest.runId, { runId: newest.runId, kind: 'camp', what: 'kettle', openedAt: newest.sealedAt });
  return [...out.values()];
}

// ------------------------------------------------------------------------------------------------ the Slate

export interface Board { day: string; jobs: readonly { jobId: Id }[] }
export function slateItems(i: { quests: readonly QuestDoc[]; board: Board | undefined; index: ContentIndex | null; today: string }): {
  flags: Id[]; jobs: { id: Id; title: string }[];
} {
  const flags = i.quests.filter((q) => q.questId.startsWith('tend.') && q.state === 'active')
    .sort((a, b) => a.startedAt - b.startedAt).slice(0, 2).map((q) => q.questId.split('.')[1] ?? '').filter(Boolean);
  const jobs = (i.board?.jobs ?? []).flatMap(({ jobId }) => {
    const title = i.index?.get<OddJobDef>('oddJob', jobId)?.title;
    return title ? [{ id: jobId, title }] : [];
  });
  // nobody has drawn today's jobs so far: the Slate does that when it is opened
  if (!i.board || i.board.day < i.today) jobs.unshift({ id: 'fresh', title: 'fresh chalk on the Slate' });
  return { flags: [...new Set(flags)], jobs };
}

// ------------------------------------------------------------------------------------------------ hooks

export function useRuns(): RunDoc[] {
  const { docs } = useCollection<unknown>(COLLECTIONS.runs);
  return useMemo(() => readDocs<RunDoc>('runs', docs), [docs]);
}

export function usePendingFollowUp(campaign: Campaign | null, chapter: ChapterDef | undefined, runs: readonly RunDoc[]): FollowUp | null {
  const { docs } = useCollection<unknown>(COLLECTIONS.expeditions);
  const chapterId = campaign?.chapterId ?? '';
  const id = campaign?.expeditionId ?? `x-${chapterId}-${(campaign?.expeditionsDone[chapterId] ?? 0) - 1}`;
  const trip = useDoc<{ follow?: Record<string, string> }>('rpg-expedition.trips', id);
  const lineTied = campaign?.linesTied.includes(chapterId) ?? true;
  return useMemo(() => pendingFollowUp({
    expedition: readDocs<ExpeditionDoc>('expeditions', docs).find((e) => e.id === id), runs, follow: trip.data?.follow ?? {},
    tieupSceneId: chapter?.tieupSceneId, lineTied, returnTo: rpgLinks.expedition(id),
  }), [docs, id, runs, trip.data, chapter, lineTied]);
}

type Answer = { runId: string; memberId: MemberId; sealedAt: number };
export function useHalvesForMe(runs: readonly RunDoc[], campfire: boolean): MyHalf[] {
  const meId = useMe().id;
  const partnerId = usePartner()?.id ?? null;
  const seals = useCollection<unknown>(COLLECTIONS.seals).docs;
  const answers = useCollection<Partial<Answer> | null>('rpg-campfire.answers').docs;
  return useMemo(() => {
    const isAnswer = (a: Partial<Answer> | null): a is Answer => Boolean(a?.runId && a.memberId && typeof a.sealedAt === 'number');
    return halvesForMe({ seals: readDocs<SealDoc>('seals', seals), runs, meId, partnerId, answers: campfire ? answers.map((d) => d.data).filter(isAnswer) : [] });
  }, [seals, answers, runs, meId, partnerId, campfire]);
}

export function useSlateItems(open: boolean, index: ContentIndex | null): ReturnType<typeof slateItems> {
  const quests = useQuests();
  const meId = useMe().id;
  const today = useToday();
  const { data: board } = useDoc<Board>('rpg-quests.board', meId);
  return useMemo(() => (open ? slateItems({ quests, board, index, today }) : { flags: [], jobs: [] }), [open, quests, board, index, today]);
}

const DEFAULTS_WINDOW_MS = 5000;
/** The swearing-in writes ready-made orders, so "I wrote some" means they changed later than that. */
export const wroteOrders = (heroAt: number | undefined, ordersAt: number | undefined): boolean =>
  heroAt === undefined || ordersAt === undefined || ordersAt - heroAt > DEFAULTS_WINDOW_MS;

export interface HeroFacts { mineAt?: number; theirsAt?: number; hasOrders: boolean }
export function useHeroFacts(): HeroFacts {
  const meId = useMe().id;
  const partnerId = usePartner()?.id;
  const heroes = useCollection<unknown>(COLLECTIONS.heroes).docs;
  const orders = useCollection<unknown>(COLLECTIONS.orders).docs;
  return useMemo(() => {
    const all = readDocs<HeroDoc>('heroes', heroes);
    const mineAt = all.find((h) => h.memberId === meId)?.createdAt;
    const theirsAt = all.find((h) => h.memberId === partnerId)?.createdAt;
    const written = readDocs<OrdersDoc>('orders', orders).find((o) => o.memberId === meId)?.updatedAt;
    return { ...(mineAt !== undefined ? { mineAt } : {}), ...(theirsAt !== undefined ? { theirsAt } : {}), hasOrders: wroteOrders(mineAt, written) };
  }, [heroes, orders, meId, partnerId]);
}
