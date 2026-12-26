// Keepsakes, stories owed and stamps (spec 4.15). All shared, all many small documents.
import { useCallback, useMemo } from 'react';
import { gameTitle } from './catalog-data';
import { COLL, PARTY_STATS_ID, STORY_MAX, STORY_QUEUE_MAX } from './config';
import { assertId, stampId } from './ids';
import { getPorts } from './ports';
import type { Doc } from './ports';
import { asPartyError, ensureLoaded, membersOf, runtime } from './runtime';
import type { Runtime } from './runtime';
import { bumpStats } from './stats-docs';
import { FEED, QUIET_STAMP_LABEL } from './strings';
import { PartyError } from './types';
import type {
  Keepsake, KeepsakeKind, MemberId, ModuleId, NewKeepsake, Stamp, StampDoc, StampGiven, StoryOwed, StoryQueue,
} from './types';

export const clip = (text: string, max: number): string => Array.from(text.trim()).slice(0, max).join('').trim();
const length = (text: string): number => Array.from(text).length;

// ---- Keepsakes --------------------------------------------------------------------------------------------

type KeepsakeDoc = Omit<Keepsake, 'id'>;

export function validateKeepsake(k: NewKeepsake, members: readonly MemberId[]): void {
  const bad = (what: string): never => { throw new PartyError('invalid', `keepsake ${what}`); };
  if (typeof k.title !== 'string' || !k.title.trim() || length(k.title) > 60) bad('title');
  if (length(k.preview.text ?? '') > 140) bad('preview.text');
  if ((k.preview.drawing ?? '').length > 2048) bad('preview.drawing');
  if ((k.preview.glyph ?? '').length > 16) bad('preview.glyph');
  if (k.by.length < 1 || k.by.length > 2 || new Set(k.by).size !== k.by.length || k.by.some((m) => !members.includes(m))) bad('by');
  if (!k.link.startsWith('/f/')) bad('link');
}

const toKeepsake = (doc: Doc<KeepsakeDoc>): Keepsake => ({ ...doc.data, id: doc.id });

export async function saveKeepsakeOn(rt: Runtime, k: NewKeepsake,
  opts: { id?: string; announce?: boolean; quiet?: boolean } = {}): Promise<Keepsake> {
  const { ports, me } = rt;
  validateKeepsake(k, membersOf(rt));
  const id = assertId(opts.id ?? ports.newId(), 'keepsake id');
  if (opts.id) {
    await ensureLoaded(rt, COLL.keepsakes);
    const known = ports.docs.get<KeepsakeDoc>(COLL.keepsakes, id);
    if (known) return toKeepsake(known);
  }
  const data: KeepsakeDoc = {
    moduleId: k.moduleId, kind: k.kind, title: k.title.trim(), createdAt: ports.now(), by: [...k.by], preview: { ...k.preview }, link: k.link,
  };
  let doc: Doc<KeepsakeDoc> | undefined;
  if (opts.id && rt.online()) {
    // Both phones often save the same moment at once. Only the one that really created it counts it and tells.
    try {
      doc = await ports.docs.set<KeepsakeDoc>(COLL.keepsakes, id, data, { ifRev: 0 });
    } catch (err) {
      const known = asPartyError(err);
      const code = known instanceof PartyError ? known.code : null;
      const theirs = ports.docs.get<KeepsakeDoc>(COLL.keepsakes, id);
      if (code === 'too-late' && theirs) return toKeepsake(theirs);
      if (code !== 'offline') throw known;
    }
  }
  // Queued writes with a fixed id merge: should the partner's phone have been first, their heart survives.
  doc ??= opts.id
    ? await ports.docs.merge<KeepsakeDoc>(COLL.keepsakes, id, data)
    : await ports.docs.set<KeepsakeDoc>(COLL.keepsakes, id, data);
  await bumpStats(rt, PARTY_STATS_ID, { keepsakes: 1 });
  if (opts.announce !== false && !opts.quiet) {
    await ports.post({
      feature: k.moduleId, text: FEED.keepsake(data.title), link: k.link, together: k.by.length === 2,
      key: `party:keepfeed:${k.moduleId}:${ports.today()}`,
    });
  }
  return toKeepsake(doc);
}

export async function saveKeepsake(k: NewKeepsake, opts?: { id?: string; announce?: boolean; quiet?: boolean }): Promise<Keepsake> {
  return saveKeepsakeOn(runtime(), k, opts);
}

export function useKeepsakes(filter?: { moduleId?: ModuleId; kind?: KeepsakeKind; limit?: number }): Keepsake[] {
  const { docs } = getPorts().hooks.useCollection<KeepsakeDoc>(COLL.keepsakes);
  const moduleId = filter?.moduleId;
  const kind = filter?.kind;
  const limit = filter?.limit ?? 200;
  return useMemo(() => docs
    .filter((d) => d.data && (!moduleId || d.data.moduleId === moduleId) && (!kind || d.data.kind === kind))
    .map(toKeepsake)
    .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
    .slice(0, limit), [docs, moduleId, kind, limit]);
}

async function needKeepsake(rt: Runtime, id: string): Promise<boolean> {
  const { docs } = rt.ports;
  if (!docs.get(COLL.keepsakes, id)) await ensureLoaded(rt, COLL.keepsakes);
  return Boolean(docs.get(COLL.keepsakes, id));
}

export async function heartKeepsakeOn(rt: Runtime, id: string, on: boolean): Promise<void> {
  if (!await needKeepsake(rt, id)) throw new PartyError('missing', id); // a merge would create half a keepsake
  await rt.ports.docs.merge(COLL.keepsakes, id, { hearts: { [rt.me]: on ? true : null } });
}
export async function heartKeepsake(id: string, on: boolean): Promise<void> {
  return heartKeepsakeOn(runtime(), id, on);
}

export async function removeKeepsake(id: string): Promise<void> {
  const rt = runtime();
  if (await needKeepsake(rt, id)) await rt.ports.docs.del(COLL.keepsakes, id);
}

// ---- Stories owed -----------------------------------------------------------------------------------------

type StoryDoc = Omit<StoryOwed, 'id'>;

export async function addStoryOn(rt: Runtime, text: string, from: { moduleId: ModuleId; owedBy?: MemberId }): Promise<void> {
  const { ports } = rt;
  const clean = clip(text, STORY_MAX);
  if (!clean) throw new PartyError('invalid', 'an empty story');
  await ensureLoaded(rt, COLL.storyQueue);
  const untold = ports.docs.list<StoryDoc>(COLL.storyQueue).filter((d) => d.data && d.data.toldAt === undefined);
  if (untold.some((d) => d.data.text === clean && d.data.moduleId === from.moduleId)) return;
  if (untold.length >= STORY_QUEUE_MAX) throw new PartyError('queue-full');
  const story: StoryDoc = { text: clean, moduleId: from.moduleId, createdAt: ports.now() };
  if (from.owedBy) story.owedBy = from.owedBy;
  await ports.docs.set<StoryDoc>(COLL.storyQueue, ports.newId(), story);
}

export async function markToldOn(rt: Runtime, id: string): Promise<void> {
  const doc = rt.ports.docs.get<StoryDoc>(COLL.storyQueue, id);
  if (!doc || doc.data.toldAt !== undefined) return;
  await rt.ports.docs.merge(COLL.storyQueue, id, { toldAt: rt.ports.now() });
}

export function sortStories(items: readonly StoryOwed[]): StoryOwed[] {
  const untold = items.filter((s) => s.toldAt === undefined).sort((a, b) => a.createdAt - b.createdAt);
  const told = items.filter((s) => s.toldAt !== undefined).sort((a, b) => b.toldAt! - a.toldAt!);
  return [...untold, ...told];
}

export function useStoryQueue(): StoryQueue {
  const { docs } = getPorts().hooks.useCollection<StoryDoc>(COLL.storyQueue);
  const items = useMemo(() => sortStories(docs.filter((d) => d.data).map((d) => ({ ...d.data, id: d.id }))), [docs]);
  const add = useCallback<StoryQueue['add']>(async (text, from) => addStoryOn(runtime(), text, from), []);
  const markTold = useCallback<StoryQueue['markTold']>(async (id) => markToldOn(runtime(), id), []);
  const remove = useCallback<StoryQueue['remove']>(async (id) => {
    const { docs: d } = runtime().ports;
    if (d.get(COLL.storyQueue, id)) await d.del(COLL.storyQueue, id);
  }, []);
  return useMemo(() => ({ items, add, markTold, remove }), [items, add, markTold, remove]);
}

// ---- Stamps -----------------------------------------------------------------------------------------------

export async function giveStampOn(rt: Runtime, to: MemberId, stamp: Stamp,
  ctx: { moduleId: ModuleId; label: string; roundKey?: string; quiet?: boolean }): Promise<void> {
  const { ports, me, partner } = rt;
  if (!partner || to !== partner) throw new PartyError('invalid', 'stamps go to your partner');
  const id = assertId(stampId(ctx.roundKey ?? ports.newId(), me), 'roundKey');
  const label = ctx.quiet ? QUIET_STAMP_LABEL(gameTitle(ctx.moduleId)) : clip(ctx.label, 60);
  await ports.docs.set<StampDoc>(COLL.stamps, id, { to, from: me, stamp, label, moduleId: ctx.moduleId, at: ports.now() });
}
export async function giveStamp(to: MemberId, stamp: Stamp,
  ctx: { moduleId: ModuleId; label: string; roundKey?: string; quiet?: boolean }): Promise<void> {
  return giveStampOn(runtime(), to, stamp, ctx);
}

export async function removeStampOn(rt: Runtime, roundKey: string): Promise<void> {
  const id = assertId(stampId(roundKey, rt.me), 'roundKey');
  if (!rt.ports.docs.get(COLL.stamps, id)) await ensureLoaded(rt, COLL.stamps);
  if (rt.ports.docs.get(COLL.stamps, id)) await rt.ports.docs.del(COLL.stamps, id);
}
export async function removeStamp(roundKey: string): Promise<void> {
  return removeStampOn(runtime(), roundKey);
}

export function useStamps(): StampGiven[] {
  const { docs } = getPorts().hooks.useCollection<StampDoc>(COLL.stamps);
  return useMemo(() => docs.filter((d) => d.data)
    .map(({ data: { to, stamp, label, moduleId, at } }) => ({ to, stamp, label, moduleId, at }))
    .sort((a, b) => b.at - a.at), [docs]);
}
