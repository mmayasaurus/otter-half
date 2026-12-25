// Hint gifts (spec 4.5): a wrapped hint from the partner who already knows. The kit decides nothing about who
// may send one or what is in it, and never charges for them.
import { useCallback, useMemo } from 'react';
import { useCollection, useSession } from '@/core/sdk';
import type { Doc, Json } from '@/core/sdk';
import { HINT_MAX_PER_PUZZLE, HINT_NOTE_MAX, HINT_PAYLOAD_MAX, KIND_MAX } from './config';
import { cached, realIO, type DuoIO } from './io';
import { clearMyNotice, sendNotice } from './notices';
import { DuoError, type DuoNotice, type HintGift, type HintGiftsHandle, type JsonLike, type MemberId } from './types';
import { checkBytes, checkId, checkKind, checkText, isRecord } from './validate';

export const hintColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.hints`;

export function readGift(doc: Doc<unknown>): HintGift | null {
  const d = doc.data;
  if (!isRecord(d) || typeof d.from !== 'string' || typeof d.to !== 'string') return null;
  if (typeof d.puzzleKey !== 'string' || typeof d.kind !== 'string') return null;
  const gift: HintGift = {
    id: doc.id, from: d.from, to: d.to, puzzleKey: d.puzzleKey, kind: d.kind,
    payload: (d.payload ?? null) as Json,
    sentAt: typeof d.sentAt === 'number' ? d.sentAt : doc.createdAt,
  };
  if (typeof d.note === 'string') gift.note = d.note;
  if (typeof d.openedAt === 'number') gift.openedAt = d.openedAt;
  return gift;
}

/** Every gift for one puzzle, oldest first. */
export function giftsFor(docs: readonly Doc<unknown>[], puzzleKey: string): HintGift[] {
  return docs
    .map(readGift)
    .filter((g): g is HintGift => g !== null && g.puzzleKey === puzzleKey)
    .sort((a, b) => a.sentAt - b.sentAt || (a.id < b.id ? -1 : 1));
}

export async function sendHintCore(
  io: DuoIO, moduleId: string, puzzleKey: string, kind: string, payload: JsonLike,
  opts: { note?: string; notify?: DuoNotice | false } = {},
): Promise<string> {
  const coll = hintColl(moduleId);
  checkId(puzzleKey, 'puzzle key');
  checkKind(kind, KIND_MAX);
  checkBytes(payload, 'The hint', HINT_PAYLOAD_MAX);
  const note = checkText(opts.note, 'The note', HINT_NOTE_MAX);
  const from = io.me.id;
  const to = io.partner?.id;
  if (!to) throw new DuoError('forbidden', 'There is no partner to send a hint to yet');
  await cached(io, coll);
  const mine = giftsFor(io.db.list(coll), puzzleKey).filter((g) => g.from === from);
  if (mine.length >= HINT_MAX_PER_PUZZLE) throw new DuoError('limit', `At most ${HINT_MAX_PER_PUZZLE} hints per puzzle`);
  const id = io.newId();
  await io.db.set(coll, id, { v: 1, from, to, puzzleKey, kind, payload, ...(note ? { note } : {}), sentAt: io.now() });
  await sendNotice(io, moduleId, 'hint', puzzleKey, opts.notify);
  return id;
}

export async function openHintCore(io: DuoIO, moduleId: string, id: string): Promise<void> {
  const coll = hintColl(moduleId);
  await cached(io, coll);
  const doc = io.db.get<unknown>(coll, id);
  const gift = doc ? readGift(doc) : null;
  if (!gift) throw new DuoError('invalid', `There is no hint "${id}"`);
  const meId: MemberId = io.me.id;
  if (gift.to !== meId) throw new DuoError('forbidden', 'Only the recipient can unwrap a hint');
  if (gift.openedAt === undefined) await io.db.merge(coll, id, { openedAt: io.now() });
  const left = giftsFor(io.db.list(coll), gift.puzzleKey).some((g) => g.to === meId && g.openedAt === undefined);
  if (!left) await clearMyNotice(io, moduleId, 'hint', gift.puzzleKey);
}

export function useHintGifts(moduleId: string, puzzleKey: string): HintGiftsHandle {
  const { me, partner } = useSession();
  const { docs } = useCollection<unknown>(hintColl(moduleId));
  const meId = me?.id;
  const paired = partner !== null;
  const lists = useMemo(() => {
    const all = giftsFor(docs, puzzleKey);
    const incoming = all.filter((g) => g.to === meId);
    const sent = all.filter((g) => g.from === meId);
    const openedCount = incoming.filter((g) => g.openedAt !== undefined).length;
    return { incoming, sent, openedCount, unopened: incoming.length - openedCount, canSend: paired && sent.length < HINT_MAX_PER_PUZZLE };
  }, [docs, puzzleKey, meId, paired]);
  const send = useCallback<HintGiftsHandle['send']>(
    async (kind, payload, opts) => sendHintCore(realIO(), moduleId, puzzleKey, kind, payload, opts),
    [moduleId, puzzleKey],
  );
  const open = useCallback(async (id: string) => openHintCore(realIO(), moduleId, id), [moduleId]);
  return useMemo(() => ({ ...lists, send, open }), [lists, send, open]);
}
