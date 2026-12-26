// Everything the screens share: my private doc, the Cove doc, the clock, names, and the one care toast.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { go, link } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { db, now, useDoc, useMe, usePartner, useSpace } from '@/core/sdk';
import type { Json, Member, Space } from '@/core/sdk';
import { day, useActivity, useInbox } from '@/core/services';
import { useCareToast, useCoveSettings } from '@/kits/pet-cove-kit';
import type { CareResult, CoveSettings } from '@/kits/pet-cove-kit';
import { playOtterCall, useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import type { OtterCall, OtterProfile } from '@/kits/pet-otter-kit';
import { shownTime } from './devClock';
import { NEW_FIRST_RUN, firstRunPatch, firstRunReducer, roleOf } from './first/firstRun';
import type { FirstEvent, Role } from './first/firstRun';
import { homecoming, settledVoyage } from './homecoming';
import type { Homecoming, HomecomingInput, StoredWhere } from './homecoming';
import { links } from './links';
import type { Installed } from './links';
import { paddlePhase } from './quick';
import { S } from './strings';
import { COVE_COLL, COVE_ID, ME_COLL } from './types';
import type { CoveDoc, FirstRun, MyCoveDoc } from './types';

/** Say what went wrong in the console and carry on: for extras nobody is waiting for (a feed line, a reward). */
export function aside(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn(`[pet-cove] ${what} did not go through`, error));
}

export interface Clock {
  /** the real time, for anything stored */
  at: number;
  /** what my phone's clock shows (only a dev build can make the two differ) */
  shown: Date;
  day: string;
  hour: number;
}

function clockAt(at: number): Clock {
  const shown = new Date(shownTime(at));
  return { at, shown, day: day.key(shown.getTime()), hour: shown.getHours() };
}

/** Ticks on every `stepMs` boundary and exactly at each wake time; stands still while the page is hidden. */
export function useClock(stepMs: number, wakeA?: number, wakeB?: number): Clock {
  const [clock, setClock] = useState(() => clockAt(now()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const plan = (): void => {
      clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      const at = now();
      const next = stepMs - (at % stepMs);
      const wakes = [wakeA, wakeB].map((w) => (w !== undefined && w > at ? w - at : Infinity));
      timer = setTimeout(tick, Math.min(next, ...wakes) + 15);
    };
    const tick = (): void => {
      setClock(clockAt(now()));
      plan();
    };
    const seen = (): void => { if (document.visibilityState !== 'hidden') tick(); else clearTimeout(timer); };
    plan();
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [stepMs, wakeA, wakeB]);
  return clock;
}

/** True once the cache and (when there is a signal) the server have both answered for a collection. */
function useAnswered(coll: string): boolean {
  const [answered, setAnswered] = useState(false);
  useEffect(() => {
    let live = true;
    db.load(coll).catch(() => undefined).finally(() => { if (live) setAnswered(true); });
    return () => { live = false; };
  }, [coll]);
  return answered;
}

type MyPatch = Omit<Partial<MyCoveDoc>, 'firstRun' | 'v'>;

function mergeMine(meId: string, patch: Record<string, unknown>): void {
  const fresh = db.get<MyCoveDoc>(ME_COLL, meId) ? {} : { firstRun: { state: 'new' } };
  aside('a private note', db.merge(ME_COLL, meId, { v: 1, ...fresh, ...patch } as unknown as Json, { private: true }));
}

/** Move first run on from whatever is stored right now, and return where it stands. */
function stepFirstRun(meId: string, ev: FirstEvent): FirstRun {
  const before = db.get<MyCoveDoc>(ME_COLL, meId)?.data?.firstRun ?? NEW_FIRST_RUN;
  const next = firstRunReducer(before, ev);
  if (next !== before) mergeMine(meId, { firstRun: firstRunPatch(next) });
  return next;
}

export interface CoveState {
  me: Member;
  partner: Member | null;
  space: Space;
  myOtter: OtterProfile | undefined;
  partnerOtter: OtterProfile | undefined;
  /** the otter's name once it has one, otherwise the person's */
  myName: string;
  partnerName: string;
  cove: CoveDoc | undefined;
  my: MyCoveDoc | undefined;
  firstRun: FirstRun;
  role: Role;
  /** both documents have answered: until then only the water is drawn */
  ready: boolean;
  clock: Clock;
  settings: CoveSettings;
  saveSettings(patch: Partial<CoveSettings>): Promise<void>;
  has: Installed;
  patchMe(patch: MyPatch): void;
  step(ev: FirstEvent): FirstRun;
  /** shows the kit's toast, wherever the person goes next, and lets my otter cheer */
  showCare(result: CareResult): void;
  /** keeps a toast for the Float: first run has its own words, and its buttons sit where the toast would */
  holdCare(result: CareResult): void;
  releaseCare(): void;
  /** my otter is out, back with something, or neither; the First Paddle comes before a real voyage */
  trip: Trip;
  /** look at what a real voyage brought home */
  openVoyage(): void;
  cheering: boolean;
  call(call: OtterCall): void;
}

export type Trip = 'first-out' | 'first-back' | 'out' | 'back' | 'none';

/** Where pet-cove-kit keeps the shared part of a member. Read only, and only my own (spec 5). */
const MEMBERS = 'pet-cove-kit.members';

const CoveContext = createContext<CoveState | null>(null);

export function useCove(): CoveState {
  const value = useContext(CoveContext);
  if (!value) throw new Error('useCove() works only inside <CoveProvider>');
  return value;
}

export const named = (o: OtterProfile | undefined): boolean => o !== undefined && o.provisional !== true;

export function CoveProvider({ children }: { children: ReactNode }): ReactNode {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const reduced = useReducedMotion();
  const myOtter = useMyOtter();
  const partnerOtter = usePartnerOtter();
  const { data: cove } = useDoc<CoveDoc>(COVE_COLL, COVE_ID);
  const { data: my } = useDoc<MyCoveDoc>(ME_COLL, me.id);
  const coveAnswered = useAnswered(COVE_COLL);
  const mineAnswered = useAnswered(ME_COLL);
  const [settings, saveSettings] = useCoveSettings();
  const { features } = useFeatures();
  const { toastNode, show } = useCareToast();
  const [cheering, setCheering] = useState(false);
  const cheer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(cheer.current), []);

  const firstRun = my?.firstRun ?? NEW_FIRST_RUN;
  const { data: member } = useDoc<{ where?: StoredWhere }>(MEMBERS, me.id);
  const where = member?.where;
  const clock = useClock(reduced ? 60_000 : 20_000, firstRun.paddle?.backAt, where?.until ?? undefined);

  const installed = useMemo(() => new Set(features.filter((f) => f.status !== 'hidden').map((f) => f.id)), [features]);
  const has = useCallback((id: string) => installed.has(id), [installed]);
  const patchMe = useCallback((patch: MyPatch) => mergeMine(me.id, patch), [me.id]);
  const step = useCallback((ev: FirstEvent) => stepFirstRun(me.id, ev), [me.id]);
  const showCare = useCallback((r: CareResult) => {
    show(r);
    setCheering(true);
    clearTimeout(cheer.current);
    cheer.current = setTimeout(() => setCheering(false), 2000);
  }, [show]);
  const held = useRef<CareResult | null>(null);
  const holdCare = useCallback((r: CareResult) => { held.current = r; }, []);
  const releaseCare = useCallback(() => {
    if (held.current) showCare(held.current);
    held.current = null;
  }, [showCare]);

  const inbox = useInbox();
  const feed = useActivity(60);
  const sails = has('pet-voyages');
  const paddle = paddlePhase(firstRun, clock.at);
  const answered = mineAnswered || my !== undefined;
  const news: HomecomingInput = {
    meId: me.id, nowMs: clock.at, where, paddleLabel: S.firstPaddleLabel, seenUntil: my?.voyageSeen,
    inbox: inbox.loading ? undefined : inbox.items, feed: feed.loading ? undefined : feed.items,
  };
  const home: Homecoming | null = sails && answered ? homecoming(news) : null;
  const homeLink = home?.link;
  const homeUntil = home?.until;
  const over = sails && answered ? settledVoyage(news) : null;
  useEffect(() => { if (over !== null) patchMe({ voyageSeen: over }); }, [over, patchMe]);
  const openVoyage = useCallback(() => {
    if (homeUntil) patchMe({ voyageSeen: homeUntil });
    const door = links.voyages(has);
    if (homeLink) go(homeLink);
    else if (door) go(link(door.feature, door.sub));
  }, [homeLink, homeUntil, has, patchMe]);
  const out = where?.state === 'voyage' && (where.until ?? 0) > clock.at;
  const trip: Trip = paddle !== 'none' ? `first-${paddle}` : out ? 'out' : home ? 'back' : 'none';

  const quiet = settings.quietCalls;
  const call = useCallback((c: OtterCall) => { if (!quiet) playOtterCall(c, { memberId: me.id }); }, [quiet, me.id]);

  const value = useMemo<CoveState>(() => ({
    me, partner, space, myOtter, partnerOtter,
    myName: named(myOtter) ? myOtter!.name : me.name,
    partnerName: named(partnerOtter) ? partnerOtter!.name : partner?.name ?? '',
    cove, my, firstRun,
    role: roleOf(cove, me.id),
    ready: (cove !== undefined || coveAnswered) && (my !== undefined || mineAnswered),
    clock, settings, saveSettings, has, patchMe, step, showCare, holdCare, releaseCare, trip, openVoyage, cheering, call,
  }), [me, partner, space, myOtter, partnerOtter, cove, my, firstRun, coveAnswered, mineAnswered, clock, settings, saveSettings, has, patchMe, step, showCare, holdCare, releaseCare, trip, openVoyage, cheering, call]);

  return <CoveContext.Provider value={value}>{children}{toastNode}</CoveContext.Provider>;
}
