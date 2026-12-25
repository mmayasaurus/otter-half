// The quiet housekeeping every open screen and the home widget do: notice returns, count care along the way, finish
// what another moment started. All of it is safe to run on both phones at once.
import { useEffect, useMemo, useRef } from 'react';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { useCareRange } from '@/kits/pet-cove-kit';
import { loadWorldPack, useFacts, useStoryInputs } from '@/kits/pet-world-kit';
import type { Traits } from '@/kits/pet-otter-kit';
import { VOYAGE } from '../logic/config';
import { careWhileAboard } from '../logic/loot';
import { crewIds } from '../logic/phase';
import { replyWindow, standInReply, standInSeed } from '../logic/reveal';
import type { MemberId, StandIn, Voyage } from '../types';
import {
  claimSideFinds, completePostcard, finishLoot, finishPaying, noticeReturn, openReplies, quietly, setSideCare, writePostcard,
} from './actions';
import type { ArriveInputs } from './actions';
import { discoveryOf } from './places';
import { useDock, useMyVoyages, useNow, useOtters } from './store';

const EVEN: Traits = { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 };
/** Trips this old no longer change: their side finds are what they are. */
const CARE_TAIL_MS = 3 * 86_400_000;

/** Everything `arrive` needs, once the kits have it. */
export function useArriveInputs(): { ready: boolean; input: ArriveInputs } {
  const story = useStoryInputs();
  const facts = useFacts();
  const otters = useOtters();
  const me = useMe()?.id;
  const partner = usePartner()?.id;
  const input = useMemo<ArriveInputs>(() => ({
    story, facts, otters: Object.fromEntries([me, partner].filter((id): id is string => id !== undefined).map((id) => [id, otters.named(id)])),
  }), [story, facts, otters, me, partner]);
  return { ready: story.ready && me !== undefined, input };
}

function useSideCare(voyages: readonly Voyage[], me: MemberId | undefined): void {
  const open = useMemo(
    () => voyages.filter((v) => me && v.data.crew[me] && (v.data.sideGranted ?? 0) < VOYAGE.sideFindMax && now() - v.data.returnsAt < CARE_TAIL_MS),
    [voyages, me],
  );
  const today = day.today();
  const from = open.reduce((d, v) => { const k = day.key(v.data.crew[me ?? '']?.joinedAt ?? v.data.departedAt); return k < d ? k : d; }, today);
  const entries = useCareRange(from, today);
  // An empty list may only mean that the log is still loading, so it never takes a count down on its own.
  const seen = useRef(false);
  useEffect(() => {
    if (!me) return;
    const times = entries.filter((e) => e.by === me).map((e) => e.at);
    if (times.length > 0) seen.current = true;
    for (const { id, data } of open) {
      const seat = data.crew[me];
      if (!seat) continue;
      const care = careWhileAboard(times, seat.joinedAt, data.returnsAt);
      if (care > seat.care || (care < seat.care && seen.current && !data.story)) setSideCare(id, care);
      if (data.lootDone) quietly(claimSideFinds(id));
    }
  }, [entries, open, me]);
}

export function useVoyageUpkeep(): void {
  const { online } = useConnection();
  const { dock } = useDock();
  const me = useMe()?.id;
  const next = Object.values(dock?.berths ?? {}).reduce((n, b) => (b && b.returnsAt > now() ? Math.min(n, b.returnsAt) : n), Infinity);
  const at = useNow(30_000, Number.isFinite(next) ? next : undefined);
  const { voyages, replies } = useMyVoyages(at);
  const { input } = useArriveInputs();
  const otters = useOtters();
  useSideCare(voyages, me);

  useEffect(() => {
    if (!online) return;
    for (const b of Object.values(dock?.berths ?? {})) {
      if (b && at >= b.returnsAt && now() - b.returnsAt < CARE_TAIL_MS) quietly(noticeReturn(b.voyageId));
    }
  }, [dock, at, online]);

  useEffect(() => {
    if (!online || !me) return;
    for (const { id, data } of voyages) {
      const seat = data.crew[me];
      if (!seat) continue;
      if (seat.role === 'paddling' && seat.paidAt === undefined && at - seat.joinedAt > VOYAGE.unpaidMs) quietly(finishPaying(id));
      if (!data.story) continue;
      if (!data.lootDone && at - (data.settledAt ?? at) > VOYAGE.takeoverMs) quietly(finishLoot(id, input));

      const list = replies.get(id) ?? [];
      const mine = list.find((r) => r.memberId === me);
      const other = crewIds(data).find((m) => m !== me);
      const theirs = list.find((r) => r.memberId === other);
      if (!data.reveal && mine) {
        const ready = other === undefined || (theirs ? !theirs.locked : at >= mine.createdAt + replyWindow(data));
        if (ready) quietly(open(id, data, (m) => (m === other ? otters.theirs?.traits : otters.mine?.traits) ?? EVEN));
      }
      if (data.reveal) {
        const card = data.postcard;
        const stuck = !card ? at - data.reveal.at > VOYAGE.takeoverMs : !card.ownedId && !card.none && at - card.at > VOYAGE.takeoverMs;
        if (stuck) quietly(writePostcard(id));
        if (data.reveal.standIns?.[me] && mine && theirs && !theirs.locked && card?.ownedId) quietly(completePostcard(id));
      }
    }
  }, [voyages, replies, at, online, me, input, otters]);
}

async function open(id: string, data: Voyage['data'], traitsOf: (m: MemberId) => Traits): Promise<void> {
  const pack = await loadWorldPack();
  const found = discoveryOf(data.story?.discoveryId, pack);
  await openReplies(id, (m): StandIn | null => (found ? standInReply(found, traitsOf(m), standInSeed(id, m)) : null));
}
