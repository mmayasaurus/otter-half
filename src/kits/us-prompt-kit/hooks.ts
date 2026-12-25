// Consent, the couple's own questions and the "not for us" list as hooks (spec sections 3.3-3.5). No hook returns the
// partner's dial, switch or unread question text: only what the two of you may know together.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Doc } from '@/core/sdk';
import { db, newId, now } from '@/core/sdk';
import { mySwitch } from './consent';
import { packIdsFor } from './content';
import { isLocalDay } from './days';
import { memberTag, pactId, resolveDeal, shardOf } from './deals';
import type { DealDoc } from './deals';
import type { CustomDoc, DialDoc, MutesDoc, RetiredDoc, SwitchesDoc } from './store';
import { COLL, loadCollections, loadSettled, readKit, report, useContent, useKit } from './store';
import { renderText } from './text';
import type { CustomPrompt, DialDepth, PackKind, PromptWho, TopicTag } from './types';

export const CUSTOM_MIN = 8;
export const CUSTOM_MAX = 200;
export const CUSTOM_CAP = 50;           // unused prompts per author

export function useReady(what: PackKind | PackKind[] | string[]): boolean {
  const kit = useKit();
  const { ready } = useContent(packIdsFor(what));
  return ready && kit.ready;
}

export function useDepthDial(): { mine: DialDepth; setMine(d: DialDepth): void; effective: DialDepth } {
  const kit = useKit();
  const setMine = useCallback((depth: DialDepth) => {
    const id = readKit().me?.id;
    if (id) db.set<DialDoc>(COLL.dials, id, { depth, at: now() }).catch(report('moving the dial'));
  }, []);
  return useMemo(() => ({ mine: kit.myDial, setMine, effective: kit.effective }), [kit.myDial, kit.effective, setMine]);
}

export function useTopicSwitches(): {
  isOn(tag: TopicTag): boolean; mine(tag: TopicTag): boolean; setMine(tag: TopicTag, on: boolean): void;
  isMuted(tag: TopicTag): boolean; muteQuietly(tag: TopicTag, on: boolean): void;
} {
  const kit = useKit();
  return useMemo(() => ({
    isOn: (tag) => kit.topicsOn.includes(tag),
    mine: (tag) => mySwitch(tag, kit.mySwitches),
    setMine: (tag, on) => {
      const id = readKit().me?.id;
      if (id) db.merge<SwitchesDoc>(COLL.switches, id, { on: { [tag]: on }, at: now() }).catch(report('switching a topic'));
    },
    isMuted: (tag) => kit.mutes.includes(tag),
    muteQuietly: (tag, on) => {
      const id = readKit().me?.id;
      if (!id) return;
      // private on every write: the flag counts only when the document is created, and must never be forgotten then
      db.merge<MutesDoc>(COLL.mutes, id, { tags: { [tag]: on ? true : null } }, { private: true }).catch(report('muting a topic'));
    },
  }), [kit]);
}

/** One collection, or nothing at all when `coll` is null. `settled` = the server has been asked as well. */
export function useShard(coll: string | null): { docs: Doc<DealDoc>[]; loading: boolean; settled: boolean } {
  const subscribe = useCallback((cb: () => void) => (coll ? db.subscribe(coll, cb) : () => {}), [coll]);
  const docs = useSyncExternalStore(subscribe, () => (coll ? db.list<DealDoc>(coll) : NONE), () => NONE);
  const loading = useSyncExternalStore(subscribe, () => (coll ? db.isLoading(coll) : false), () => true);
  const [settledColl, setSettled] = useState<string | null>(null);
  useEffect(() => {
    if (!coll) return undefined;
    let live = true;
    void loadSettled(coll).then(() => {
      if (live) setSettled(coll);
    });
    return () => {
      live = false;
    };
  }, [coll]);
  return { docs, loading, settled: coll !== null && settledColl === coll };
}
const NONE: Doc<DealDoc>[] = [];

/** The day inside a slot id made by slotOf(): `<scope>.<YYYY-MM-DD>[.<n>]`. */
export function dayOfSlot(slot: string): string | null {
  const day = /\.(\d{4}-\d{2}-\d{2})(?:\.|$)/.exec(slot)?.[1];
  return day && isLocalDay(day) ? day : null;
}

export function useDivePact(slot: string | null, mode: 'two-phones' | 'one-phone'): {
  mine: boolean; setMine(on: boolean): void; confirmBoth(): void; agreed: boolean; clear(): void;
} {
  const kit = useKit();
  const day = slot ? dayOfSlot(slot) : null;
  const coll = day ? shardOf({ day }) : null;
  const { docs } = useShard(coll);
  const pact = useMemo(() => (slot ? resolveDeal(slot, docs).pact : null), [slot, docs]);
  const tag = kit.me ? memberTag(kit.me.id, kit.members) : null;
  const agreed = pact?.agreed ?? false;
  const mine = mode === 'one-phone' ? agreed : tag !== null && (pact?.tags.includes(tag) ?? false);
  return useMemo(() => {
    const write = (both: boolean): void => {
      if (!slot || !coll || !tag) return;
      db.set<DealDoc>(coll, pactId(slot, tag), { k: 'pact', slot, at: now(), ...(both ? { both: true as const } : {}) })
        .catch(report('agreeing to a Dive'));
    };
    const clear = (): void => {
      if (slot && coll && tag) db.del(coll, pactId(slot, tag)).catch(report('withdrawing from a Dive'));
    };
    return { mine, agreed, clear, confirmBoth: () => write(true), setMine: (on: boolean) => (on ? write(false) : clear()) };
  }, [mine, agreed, slot, coll, tag]);
}

export function useRetired(): { id: string; text: string }[] {
  const kit = useKit();
  return useMemo(() => kit.retired
    .map((id) => ({ id, doc: db.get<RetiredDoc>(COLL.retired, id)?.data }))
    .sort((a, b) => (b.doc?.at ?? 0) - (a.doc?.at ?? 0))
    .map(({ id, doc }) => ({
      id, text: renderText(doc?.text ?? '', { me: kit.me?.name ?? '', partner: kit.partner?.name ?? '' }),
    })), [kit]);
}

function checkText(text: string): string {
  const clean = text.trim();
  if (clean.length < CUSTOM_MIN || clean.length > CUSTOM_MAX) throw new Error(`A written question has ${CUSTOM_MIN}-${CUSTOM_MAX} characters`);
  return clean;
}

export function useCustomPrompts(): {
  mine: CustomPrompt[]; theirsWaiting: number;
  add(text: string, o: { for: PromptWho; depth: DialDepth; topics?: TopicTag[] }): Promise<string>;
  edit(id: string, patch: { text?: string; depth?: DialDepth; topics?: TopicTag[]; for?: PromptWho }): Promise<void>;
  remove(id: string): Promise<void>;
} {
  const kit = useKit();
  const lists = useMemo(() => ({
    mine: kit.custom.filter((c) => c.by === kit.me?.id).sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1)),
    theirsWaiting: kit.custom.filter((c) => c.by !== kit.me?.id && c.usedAt === undefined).length,
  }), [kit]);
  const actions = useMemo(() => {
    const whoFor = (who: PromptWho): PromptWho => (who === readKit().partner?.id ? who : 'both');   // never just the author
    const unused = async (id: string): Promise<void> => {
      await loadCollections();
      const { custom, me } = readKit();
      const c = custom.find((x) => x.id === id);
      if (!c || c.by !== me?.id) throw new Error('Only its author can change a written question');
      if (c.usedAt !== undefined) throw new Error('This question has already been dealt');
    };
    return {
      add: async (text: string, o: { for: PromptWho; depth: DialDepth; topics?: TopicTag[] }): Promise<string> => {
        const clean = checkText(text);
        const { me, custom } = readKit();
        if (!me) throw new Error('Writing a question needs a signed-in Raft');
        if (custom.filter((c) => c.by === me.id && c.usedAt === undefined).length >= CUSTOM_CAP) throw new Error('The tide is full');
        const id = newId();
        await db.set<CustomDoc>(COLL.custom, id, {
          text: clean, by: me.id, for: whoFor(o.for), depth: o.depth, topics: (o.topics ?? []).slice(0, 2), createdAt: now(),
        });
        return id;
      },
      edit: async (id: string, patch: { text?: string; depth?: DialDepth; topics?: TopicTag[]; for?: PromptWho }): Promise<void> => {
        await unused(id);
        await db.merge<CustomDoc>(COLL.custom, id, {
          ...(patch.text !== undefined ? { text: checkText(patch.text) } : {}),
          ...(patch.depth !== undefined ? { depth: patch.depth } : {}),
          ...(patch.topics !== undefined ? { topics: patch.topics.slice(0, 2) } : {}),
          ...(patch.for !== undefined ? { for: whoFor(patch.for) } : {}),
        });
      },
      remove: async (id: string): Promise<void> => {
        await unused(id);
        await db.merge<CustomDoc>(COLL.custom, id, { deletedAt: now() });
      },
    };
  }, []);
  return useMemo(() => ({ ...lists, ...actions }), [lists, actions]);
}
