// React side of the Compass's documents, plus the imperative suggest().
import { useCallback, useEffect, useMemo, useState } from 'react';
import { localDay } from '@/core/days';
import { getPref, usePref } from '@/core/prefs';
import { db, now, session, useCollection, useDoc, useMe, usePartner, usePresence, useSession, useSpace, type Doc } from '@/core/sdk';
import {
  ANSWERS_PREF, INVITES, INVITES_PER_DAY, MAX_PINS, ME, NO_ANSWERS, OPENED, PINS, REINVITE_MS,
  answerInvite, isShown, noteOurShelf, ownId, pinView, recentIds, sendInvite, sentOn, writePins, type PinView, type StoredInvite,
} from './data';
import { featuredFor } from './featured';
import { filterFeatures } from './filter';
import { getHubFeature, listFeatures, useVisible } from './features';
import { useWaitingTurns } from './ports';
import { isAtSea, useAtSea } from './sea';
import { isNew, rankFeatures } from './suggest';
import type {
  Favorites, FeatureFilter, Featured, HubFeature, HubInvite, HubMe, HubOpened, HubPin, InviteState, InviteWhen,
  QueuedAnswers, RankSignals, SuggestCtx, TileBadges,
} from './types';

// ---- small helpers ---------------------------------------------------------------------------------------

/** Server time that moves with the screen: refreshed twice a minute and when the app comes back. */
export function useClock(everyMs = 30_000): number {
  const [at, setAt] = useState(() => now());
  useEffect(() => {
    const tick = (): void => setAt(now());
    const timer = window.setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [everyMs]);
  return at;
}

const idSets = new WeakMap<readonly HubFeature[], ReadonlySet<string>>();
function idsOf(features: readonly HubFeature[]): ReadonlySet<string> {
  let set = idSets.get(features);
  if (!set) idSets.set(features, (set = new Set(features.map((f) => f.id))));
  return set;
}

/** Every tile reads the same few collections; each view is worked out once per change, not once per tile. */
function oncePer<K extends object, V>(make: (docs: K, features: readonly HubFeature[], meId: string, partnerId: string | null) => V) {
  const seen = new WeakMap<K, { features: readonly HubFeature[]; meId: string; partnerId: string | null; value: V }>();
  return (docs: K, features: readonly HubFeature[], meId: string, partnerId: string | null): V => {
    const hit = seen.get(docs);
    if (hit && hit.features === features && hit.meId === meId && hit.partnerId === partnerId) return hit.value;
    const value = make(docs, features, meId, partnerId);
    seen.set(docs, { features, meId, partnerId, value });
    return value;
  };
}
const pinsOnce = oncePer<readonly Doc<HubPin>[], PinView>((docs, features, me, partner) => pinView(docs, me, partner, idsOf(features)));
const openedOnce = oncePer<readonly Doc<HubOpened>[], ReadonlyMap<string, HubOpened>>(
  (docs) => new Map(docs.flatMap((d) => (d.data?.featureId ? [[d.data.featureId, d.data] as const] : []))),
);
const openedIdsOnce = oncePer<ReadonlyMap<string, HubOpened>, ReadonlySet<string>>((map) => new Set(map.keys()));

// ---- features --------------------------------------------------------------------------------------------

/** Visible features that match, A to Z; with a query, best match first. Unlisted ones only by their exact title. */
export function useFeatures(f: FeatureFilter = {}): HubFeature[] {
  const { features } = useVisible();
  const { ours } = usePins();
  const key = JSON.stringify(f);
  return useMemo(() => {
    const filter = JSON.parse(key) as FeatureFilter;
    return filterFeatures(features, filter, ours).filter((x) => x.listed || Boolean(filter.query));
  }, [features, key, ours]);
}

export function useFeature(id: string): HubFeature | undefined {
  return useVisible().features.find((f) => f.id === id);
}

// ---- pins, opens, me -------------------------------------------------------------------------------------

export function usePins(): PinView {
  const me = useMe();
  const partner = usePartner();
  const { features } = useVisible();
  const { docs } = useCollection<HubPin>(PINS);
  return pinsOnce(docs, features, me.id, partner?.id ?? null);
}

export function useFavorites(): Favorites {
  const view = usePins();
  return useMemo(() => {
    const full = view.ids.length >= MAX_PINS;
    const write = (add: string | null, remove: string[]): void => {
      const ours = view.ours.filter((id) => !remove.includes(id)).length + (add && view.partner.includes(add) ? 1 : 0);
      void writePins(add, [...remove, ...view.extra])
        .then(() => noteOurShelf(ours))
        .catch(() => undefined);
    };
    return {
      ids: view.ids,
      ours: view.ours,
      partner: view.partner,
      full,
      toggle: (id) => {
        if (view.ids.includes(id)) write(null, [id]);
        else if (!full) write(id, []);
      },
      swap: (outId, inId) => {
        if (view.ids.includes(outId) && !view.ids.includes(inId)) write(inId, [outId]);
      },
    };
  }, [view]);
}

/** feature id → my private open record. */
export function useOpened(): { opened: ReadonlyMap<string, HubOpened>; ready: boolean } {
  const me = useMe();
  const { features } = useVisible();
  const { docs, loading } = useCollection<HubOpened>(OPENED);
  return { opened: openedOnce(docs, features, me.id, null), ready: !loading };
}

const NO_ME: HubMe = { seen: {} };
export function useHubMe(): HubMe {
  const me = useMe();
  const data = useDoc<HubMe>(ME, me.id).data;
  return useMemo(() => (data ? { ...data, seen: data.seen ?? {} } : NO_ME), [data]);
}

export function useRecents(): string[] {
  const { features } = useVisible();
  const { docs } = useCollection<HubOpened>(OPENED);
  const { hiddenBefore = 0 } = useHubMe();
  return useMemo(() => recentIds(docs, hiddenBefore, idsOf(features)), [docs, hiddenBefore, features]);
}

/** New to me, latest arrival first, then A to Z. */
export function useNewIds(): string[] {
  const { features } = useVisible();
  const { opened } = useOpened();
  const me = useHubMe();
  const at = useClock();
  return useMemo(() => {
    const ids = new Set(opened.keys());
    return features
      .filter((f) => f.listed && isNew(f.id, me, ids, at))
      .sort((a, b) => me.seen[b.id] - me.seen[a.id])
      .map((f) => f.id);
  }, [features, opened, me, at]);
}

/** Hidden by the Locker's "Being here" level, or by a quiet tide on the Float. The same rule as the shell's Home. */
const UNSEEN = 'unseen';

/**
 * Whether my partner is aboard, as far as they want it known: someone who chose not to be seen counts as not here.
 * While their quiet-tide document is still loading the answer is no, so a hidden partner never flashes up.
 */
export function usePartnerHere(): boolean {
  const partner = usePartner();
  const { online, at } = usePresence();
  const float = useDoc<{ veil?: boolean }>('meta-home.float', partner?.id ?? null);
  return partner !== null && online && at !== UNSEEN && !float.loading && float.data?.veil !== true;
}

// ---- featured and suggestions ----------------------------------------------------------------------------

export function useFeatured(): Featured {
  const space = useSpace();
  const { features } = useVisible();
  const at = useClock();
  const { week, game, together } = featuredFor(at, space.id, features);
  return useMemo(() => ({ week, game, together }), [week, game, together]);
}

/** `${raft}|${me}|${day}`: today's suggestions and spins stay put, tomorrow's differ. */
export function useDaySeed(): { seed: string; day: string } {
  const space = useSpace();
  const me = useMe();
  useClock();
  const day = localDay();
  return { seed: `${space.id}|${me.id}|${day}`, day };
}

/** Ranked ideas from what this phone has loaded so far; whatever is missing counts as empty. Not a hook. */
export function suggest(ctx: SuggestCtx): HubFeature[] {
  const { me, partner, space } = session.get();
  const all = listFeatures();
  if (!me || !space) return [];
  const pins = pinView(db.list<HubPin>(PINS), me.id, partner?.id ?? null, idsOf(all));
  const { game, together } = featuredFor(now(), space.id, all);
  return rankFeatures(all, {
    opened: Object.fromEntries(db.list<HubOpened>(OPENED).filter((d) => d.data?.featureId).map((d) => [d.data.featureId, d.data])),
    myPins: pins.ids,
    ourPins: pins.ours,
    featured: [game, together].filter((id): id is string => id !== null),
    online: !isAtSea(),
    nowMs: now(),
  }, ctx);
}

/** Everything the ranking looks at, live. */
export function useSignals(): RankSignals {
  const { opened } = useOpened();
  const { ids, ours } = usePins();
  const { game, together } = useFeatured();
  const online = !useAtSea();
  const nowMs = useClock();
  return useMemo(
    () => ({
      opened: Object.fromEntries(opened),
      myPins: ids,
      ourPins: ours,
      featured: [game, together].filter((id): id is string => id !== null),
      online,
      nowMs,
    }),
    [opened, ids, ours, game, together, online, nowMs],
  );
}

export function useSuggestions(ctx: Partial<SuggestCtx> = {}): HubFeature[] {
  const { features } = useVisible();
  const signals = useSignals();
  const here = usePartnerHere();
  const { seed: daySeed } = useDaySeed();
  const { partnerHere = here, minutes, seed = daySeed, pillar, limit } = ctx;
  return useMemo(
    () => rankFeatures(features, signals, { partnerHere, minutes, seed, pillar, limit }),
    [features, signals, partnerHere, minutes, seed, pillar, limit],
  );
}

// ---- badges ----------------------------------------------------------------------------------------------

export function useTileBadges(id: string): TileBadges {
  const me = useMe();
  const feature = useFeature(id);
  const { features } = useVisible();
  const { opened } = useOpened();
  const hubMe = useHubMe();
  const pins = usePins();
  const turn = useWaitingTurns().find((w) => w.featureId === id)?.count ?? 0;
  const invited = useIncoming(id) !== null;
  const sea = useAtSea();
  const at = useClock(60_000);
  const fresh = isNew(id, hubMe, openedIdsOnce(opened, features, me.id, null), at);
  const pin = pins.ours.includes(id) ? 'ours' : pins.ids.includes(id) ? 'mine' : null;
  const atSea = !sea || !feature ? null : feature.offlineSolo ? 'ok' : 'needs-signal';
  return useMemo(() => ({ turn, invited, isNew: fresh, fresh: false, pin, atSea }), [turn, invited, fresh, pin, atSea]);
}

// ---- invites ---------------------------------------------------------------------------------------------

function useIncoming(featureId: string): HubInvite | null {
  const me = useMe();
  const { docs } = useCollection<StoredInvite>(INVITES);
  const [answers] = usePref<QueuedAnswers>(ANSWERS_PREF, NO_ANSWERS);
  const invite = docs.find((d) => d.data?.featureId === featureId && d.data.to === me.id)?.data;
  return invite && isShown(invite, me.id, answers, localDay()) ? invite : null;
}

export function useInvite(featureId: string): InviteState {
  const me = useMe();
  const { partner } = useSession();
  const incoming = useIncoming(featureId);
  const { docs } = useCollection<StoredInvite>(INVITES);
  const at = useClock(10_000);
  const outgoing = docs.find((d) => d.id === ownId(me.id, featureId))?.data ?? null;
  const restingToday = sentOn(docs, me.id, localDay(undefined, at)) >= INVITES_PER_DAY;
  const canSend = partner !== null && !restingToday && !(outgoing && at - outgoing.at < REINVITE_MS);

  const send = useCallback(
    async (when: InviteWhen): Promise<void> => {
      const feature = getHubFeature(featureId);
      if (feature) await sendInvite(feature, when);
    },
    [featureId],
  );
  const answer = useCallback(
    async (how: 'joined' | 'later'): Promise<void> => {
      if (incoming) await answerInvite(incoming, how);
    },
    [incoming],
  );
  return useMemo(
    () => ({ incoming, outgoing, canSend, restingToday, send, answer }),
    [incoming, outgoing, canSend, restingToday, send, answer],
  );
}

/** What Surprise has done today on this device: a counter, and what each opening of the sheet showed first. */
export const SURPRISE_PREF = 'hub.surprise';
export interface SurpriseDay {
  day: string;
  roll: number;
  firsts: string[];
}
export function readSurprise(day: string): SurpriseDay {
  const saved = getPref<Partial<SurpriseDay> | null>(SURPRISE_PREF, null);
  return saved?.day === day ? { day, roll: saved.roll ?? 0, firsts: saved.firsts ?? [] } : { day, roll: 0, firsts: [] };
}
