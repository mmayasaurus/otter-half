// Everything that writes (spec 4.3, 4.5, 4.6, 7). Screens call these; nothing here renders.
// Topic documents are read only through useTopic, which applies the "opens with the rest" rule.
import { useCallback, useMemo } from 'react';
import { OfflineError, db, newId, now, useCollection, useDoc } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { notify } from '@/core/services';
import { toast } from '@/core/ui';
import { moment } from '@/kits/us-common-kit';
import { sealErrorMessage, useSealedPair } from '@/kits/us-seal-kit';
import type { SealedPair } from '@/kits/us-seal-kit';
import { bodyOf, draftFrom, putBack, topicOf } from './logic/half';
import { nextRoomId, parseId, topicIdOf } from './logic/ids';
import { newRoom, roomPatch, roomReduce } from './logic/room';
import type { RoomAction } from './logic/room';
import { activeRoom } from './logic/state';
import { FEATURE, HALVES, PREP, SESSIONS, TOPICS, checkPath, halfKey, readyKey, report } from './model';
import { useRaft } from './raft';
import type { Raft } from './raft';
import type { Check, CheckDoc, Draft, HalfBody, MemberId, PrepDoc, PrepTag, Side, TopicDoc, V1Length } from './types';

const merge = (id: string, patch: Record<string, unknown>): Promise<unknown> => db.merge(SESSIONS, id, patch as Json);

// ── my half ──────────────────────────────────────────────────────────────────────────────────────────────

export interface HalfActions {
  pair: SealedPair<HalfBody>;
  /** Seals the draft into this check. Rejects with the kit's error; the words stay in the draft. */
  tuckIn(draft: Draft): Promise<void>;
  saveEdit(draft: Draft): Promise<void>;
  /** Opens the sealed words in the draft again, for Edit. */
  startEdit(): boolean;
  takeBack(): Promise<void>;
  sendNow(): Promise<void>;
  takeWordsOut(): Promise<void>;
}

export function useHalf(checkId: string): HalfActions {
  const raft = useRaft();
  const pair = useSealedPair<HalfBody>(HALVES, checkId);
  const { data: myTopic } = useDoc<TopicDoc>(TOPICS, topicIdOf(checkId, raft.me.id));
  return useMemo(() => {
    const { me, partner, draft: current, setDraft } = raft;
    const topicId = topicIdOf(checkId, me.id);
    const check = raft.checks.find((c) => c.id === checkId);
    const putTopic = (draft: Draft): Promise<unknown> => {
      const words = topicOf(draft);
      return words ? db.set<TopicDoc>(TOPICS, topicId, { v: 1, by: me.id, checkId, ...words, at: now() }) : myTopic ? db.del(TOPICS, topicId) : Promise.resolve();
    };
    const asDraft = (editing?: string): Draft | null => (pair.state.mine?.body ? draftFrom(pair.state.mine.body, myTopic ?? null, now(), editing) : null);
    return {
      pair,
      async tuckIn(draft) {
        const id = parseId(checkId);
        if (!id) return;
        await putTopic(draft);
        try {
          await pair.seal(bodyOf(draft));
        } catch (e) {
          if (topicOf(draft) && !pair.state.mine) await db.del(TOPICS, topicId);
          throw e;
        }
        await merge(checkId, { v: 1, week: id.week, n: id.n, mode: 'own', at: { [me.id]: now() } });
        for (const note of draft.usedPrep) if (db.get(PREP, note)) await db.merge(PREP, note, { usedIn: checkId });
        setDraft(null);
        moment('raft-check.half', { key: checkId });
        if (!partner) return;
        const both = !!pair.state.theirs || check?.data.at?.[partner.id] !== undefined;
        if (both) notify.clear(halfKey(checkId)).catch(report('clearing a notice'));
        await notify.partner({
          feature: FEATURE, kind: 'gift', link: checkPath(checkId), key: both ? readyKey(checkId) : halfKey(checkId),
          title: both ? 'Both halves are in' : `${me.name} left their half of the Raft Check`,
          body: both ? 'Open your Raft Check together, or in your own time.' : 'Add yours whenever you like and both open.',
        });
      },
      async saveEdit(draft) {
        await pair.editBeforeReveal(bodyOf(draft));
        await putTopic(draft);
        setDraft(null);
      },
      startEdit() {
        const draft = asDraft(checkId);
        if (draft) setDraft(draft);
        return !!draft;
      },
      async takeBack() {
        const back = asDraft();
        await pair.unsend();
        if (back) setDraft(putBack(current, back));
        await merge(checkId, { at: { [me.id]: null } });
        if (myTopic) await db.del(TOPICS, topicId);
        notify.clear(halfKey(checkId)).catch(report('clearing a notice'));
      },
      async sendNow() {
        await pair.sendMineNow();
        await notify.partner({
          feature: FEATURE, kind: 'gift', link: checkPath(checkId), key: halfKey(checkId),
          title: `${me.name} sent their half ahead`, body: 'Read it any time. No need to match it.',
        });
      },
      async takeWordsOut() {
        await pair.removeMine();
        if (myTopic) await db.del(TOPICS, topicId);
        // With nobody else's half in it there is no check left to look at.
        if (!pair.state.theirs) await merge(checkId, { deletedAt: now() });
      },
    };
  }, [raft, pair, checkId, myTopic]);
}

/** Takes the whole check away for both. My half empties here, the partner's on their own phone (Collector). */
export async function removeCheck(check: Check, topicMembers: readonly MemberId[]): Promise<void> {
  await merge(check.id, { deletedAt: now(), ...(check.data.mode === 'room' ? { sides: null, shared: null } : {}) });
  await db.load(TOPICS);
  for (const m of topicMembers) if (db.get(TOPICS, topicIdOf(check.id, m))) await db.del(TOPICS, topicIdOf(check.id, m));
}

// ── topics ───────────────────────────────────────────────────────────────────────────────────────────────

export type TopicView = { status: 'loading' | 'closed' | 'gone' } | { status: 'open'; topic: TopicDoc; mine: boolean };

/** A topic is mine to read when it is mine, or once the half it came with is readable to me. */
export function useTopic(checkId: string, member: MemberId): TopicView {
  const { me, pairs, loaded, checks } = useRaft();
  const { data, loading } = useDoc<TopicDoc>(TOPICS, topicIdOf(checkId, member));
  const pair = pairs.get(checkId);
  const removed = !!checks.find((c) => c.id === checkId)?.data.deletedAt;
  return useMemo(() => {
    if (!loaded || (loading && !data)) return { status: 'loading' };
    const mine = member === me.id;
    if (!mine && !pair?.theirs?.body) return { status: pair?.theirs && !pair.theirs.removed ? 'closed' : 'gone' };
    if (!data || removed || (!mine && !pair?.theirs?.body?.hasTopic)) return { status: 'gone' };
    return { status: 'open', topic: data, mine };
  }, [loaded, loading, data, member, me.id, pair, removed]);
}
export const removeTopic = (id: string): Promise<void> => db.del(TOPICS, id);

// ── notes for next time ──────────────────────────────────────────────────────────────────────────────────

export type PrepNote = PrepDoc & { id: string };
export interface Prep {
  /** not used in a check yet, newest first */
  notes: PrepNote[];
  loading: boolean;
  /** false when the pocket is full */
  add(text: string, tag?: PrepTag): boolean;
  save(id: string, text: string, tag?: PrepTag): void;
  remove(note: PrepNote): void;
  restore(note: PrepNote): void;
}
export function usePrep(max: number): Prep {
  const { docs, loading } = useCollection<PrepDoc>(PREP);
  const notes = useMemo(() => docs.filter((d) => d.data && !d.data.usedIn).map((d) => ({ ...d.data, id: d.id })).sort((a, b) => b.at - a.at), [docs]);
  return useMemo(() => {
    const put = (id: string, note: PrepDoc): void => void db.set<PrepDoc>(PREP, id, note, { private: true }).catch(report('saving a note'));
    return {
      notes, loading,
      add(text, tag) {
        if (notes.length >= max) return false;
        put(newId(), { v: 1, text: text.trim(), at: now(), ...(tag ? { tag } : {}) });
        return true;
      },
      save(id, text, tag) {
        db.merge(PREP, id, { text: text.trim(), tag: tag ?? null }, { private: true }).catch(report('saving a note'));
      },
      remove: (note) => void db.del(PREP, note.id).catch(report('removing a note')),
      restore: ({ id, ...note }) => put(id, note),
    };
  }, [notes, loading, max]);
}

// ── side by side ─────────────────────────────────────────────────────────────────────────────────────────

/** Makes the session and returns its id. An older one still running on this phone is set aside first. */
export function startRoom(raft: Raft, partner: MemberId, firstUp: MemberId, length: V1Length): string {
  const before = activeRoom(raft.checks, now());
  if (before?.data.room?.host === raft.me.id) act(before, { type: 'setAside' }, [raft.me.id, partner]);
  const id = nextRoomId(raft.checks, raft.week);
  const p = parseId(id);
  const doc: CheckDoc = { v: 1, week: raft.week, n: p?.n ?? 1, mode: 'room', room: newRoom(raft.me.id, firstUp, length, now()) };
  db.set<CheckDoc>(SESSIONS, id, doc).catch(report('starting a session'));
  return id;
}

/** One tap on a session, written as the smallest merge that says it. */
export function act(check: Check, action: RoomAction, members: readonly [MemberId, MemberId]): void {
  const room = check.data.room;
  if (!room) return;
  const next = roomReduce(room, action, now(), members);
  if (next !== room) merge(check.id, { room: roomPatch(room, next) }).catch(report('saving a session'));
}

export interface RoomSession {
  act(action: RoomAction): void;
  saveSide(who: MemberId, patch: { [K in keyof Side]?: Side[K] | null }): void;
  saveShared(patch: { week?: string | null; plan?: string | null }): void;
  /** Moves the controls to this phone. Needs a connection. */
  takeOver(): Promise<boolean>;
}
export function useRoomSession(check: Check): RoomSession {
  const { me, partner } = useRaft();
  const other = partner?.id ?? '';
  const act_ = useCallback((action: RoomAction) => act(check, action, [me.id, other]), [check, me.id, other]);
  return useMemo(() => ({
    act: act_,
    saveSide: (who, patch) => void merge(check.id, { sides: { [who]: patch }, room: { lastAt: now() } }).catch(report('saving a note')),
    saveShared: (patch) => void merge(check.id, { shared: patch, room: { lastAt: now() } }).catch(report('saving a note')),
    takeOver: () => takeOver(check.id, me.id),
  }), [act_, check.id, me.id]);
}

export async function takeOver(id: string, me: MemberId): Promise<boolean> {
  try {
    await db.update<CheckDoc>(SESSIONS, id, (c) => (c?.room ? { ...c, room: { ...c.room, host: me } } : undefined));
    return true;
  } catch (e) {
    toast(e instanceof OfflineError ? 'You need a connection to move it across.' : sealErrorMessage(e), { tone: 'warn' });
    return false;
  }
}

/** Takes one person's notes out of a session that is over. */
export const clearSide = (id: string, who: MemberId): Promise<unknown> => merge(id, { sides: { [who]: null } });
