// Everything the Float's sections read, computed once per render of HomeScreen and shared through a context.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getPref, setPref, usePref } from '@/core/prefs';
import type { TodayItem } from '@/core/registry';
import { HOME, HOME_PREF } from '../config';
import {
  defaultSeason, isComplete, nextCoach, nextRollover, partnerView, pillarOf, sceneTint, selectTodaySet, tuckDecision,
} from '../logic';
import { port } from '../port';
import type { Person } from '../port';
import { stage } from '../touch/stage';
import { playTuckChime } from '../touch/touchSound';
import type { CoachId, DayKey, FloatDoc, MeDoc, PartnerView, SceneTint, SeasonId, TuckReason } from '../types';
import { freezeWiring } from '../wiring';
import { report } from '../touch/sendTouch';
import { todayProbes } from './probes';
import { napUntil, useDeviceHour, useFloats, useGlow, useHeld, useNow } from './useFloat';
import { patchMe, readMe, useMeDoc } from './useMe';
import { useStable } from './useStable';
import { welcomeDay } from './welcome';

export type SheetId = 'wheel' | 'myday' | 'dock' | 'tide';

export interface HomeModel {
  me: Person;
  partner: Person | null;
  raft: string;
  day: DayKey;
  /** My private document has been read; sections below the touches may show. */
  ready: boolean;
  meDoc: MeDoc;
  firstDay: boolean;
  tint: SceneTint;
  view: PartnerView;
  sky: { badge: React.ReactElement; label: string } | null;
  myFloat: FloatDoc | null;
  iAmAshore: boolean;
  quiet: boolean;
  /** Both of us are on the Float itself. */
  bothHere: boolean;
  tucked: boolean;
  /** Tucked in during this visit: animate the way there. */
  justTucked: boolean;
  tuckReason: TuckReason;
  dimmed: boolean;
  lightsUp(): void;
  tuckMeIn(napAnswer?: boolean): void;
  welcome: { active: boolean; slot: (() => React.ReactElement) | null; dismissFallback(): void };
  today: readonly TodayItem[];
  todaySettled: boolean;
  coach: CoachId | null;
  clearCoach(id: CoachId): void;
  sheet: SheetId | null;
  open(sheet: SheetId): void;
  close(): void;
  /** The one-time napping question is on MyDaySheet because of this (4.8, 4.17). */
  asking: NapAsk | null;
  setAsking(ask: NapAsk | null): void;
  /** "That's me for today", from anywhere: asks the napping question first if it was never answered. */
  callItADay(): void;
}
/** Tucking in, or the hours of the quiet tide about to start. */
export type NapAsk = 'tuck' | 1 | 4 | 24;

const Context = createContext<HomeModel | null>(null);
export const HomeModelProvider = Context.Provider;
/** Null outside HomeScreen: OtterPair, TodayRow and QuickDock then draw nothing (spec 3.1). */
export function useHomeModel(): HomeModel | null {
  return useContext(Context);
}

const noSky = (): null => null;
const noWelcome = (): null => null;

function useBuiltInSeason(): SeasonId {
  const { month } = useDeviceHour();
  const [hemisphere] = usePref<'north' | 'south'>(HOME_PREF.hemisphere, 'north');
  return defaultSeason(month, hemisphere);
}

function tally(field: 'days' | 'tucked', day: DayKey): void {
  type Health = { days: number; tucked: number; lastDay?: DayKey };
  const h = getPref<Health>(HOME_PREF.health, { days: 0, tucked: 0 });
  if (field === 'days' && h.lastDay === day) return;
  setPref<Health>(HOME_PREF.health, { ...h, [field]: h[field] + 1, ...(field === 'days' ? { lastDay: day } : {}) });
}

export function useBuildHomeModel(me: Person): HomeModel {
  const p = port();
  const wiring = freezeWiring();
  const partner = p.usePartner();
  const raft = p.useRaftName();
  const day = p.useDay();
  const { me: meDoc, ready } = useMeDoc();
  const floats = useFloats();
  const nowMs = useNow();
  const { hour } = useDeviceHour();
  const season = (wiring.useSeason ?? useBuiltInSeason)();
  const sky = (wiring.useSky ?? noSky)(partner?.id ?? '');
  const wiredWelcome = (wiring.useWelcomeBack ?? noWelcome)();
  const fallbackDay = welcomeDay.use();
  const mineAshore = p.useAshore();
  const theirAshore = p.useAshore(partner?.id);
  const quietUntil = p.useQuietTide().until;
  const presence = p.usePresence();
  const glowReady = useGlow(floats.theirs);
  const reacting = stage.usePart((s) => s.theirs);
  const { tuckedIn, tuckIn } = p.useTuckedIn();
  const { resting } = p.useWallet();
  const [pace] = p.usePace();
  const { features, loading: featuresLoading } = p.useFeatures();
  const probed = todayProbes.use();
  const [dimPref] = usePref<boolean>(HOME_PREF.dimWhenTucked, true);
  const [lit, setLit] = useState(false);
  const [justTuckedDay, setJustTucked] = useState<DayKey | null>(null);
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [asking, setAsking] = useState<NapAsk | null>(null);

  // ---- first day ----------------------------------------------------------------------------------------
  const firstDay = ready && (meDoc.firstDay === null || meDoc.firstDay === day);
  const { online } = p.useConnection();
  useEffect(() => {
    // offline on a new device an empty cache says nothing about whether this really is the first day
    if (ready && online && meDoc.firstDay === null) patchMe({ firstDay: day });
  }, [ready, online, meDoc.firstDay, day]);
  useEffect(() => tally('days', day), [day]);

  // ---- today --------------------------------------------------------------------------------------------
  const today = useMemo(
    () =>
      selectTodaySet({
        items: [...probed.values()].map((item) => ({ item, pillar: pillarOf(item, features) })),
        pace, day, firstDay,
      }),
    [probed, features, pace, day, firstDay],
  );
  const settled = useHeld(ready && !featuresLoading, HOME.SETTLE_MS);

  // ---- tucked in ----------------------------------------------------------------------------------------
  const act = useCallback(
    (reason: TuckReason, nap: boolean) => {
      setJustTucked(day);
      playTuckChime();
      tuckIn(reason === 'chosen' ? 'manual' : reason).catch(report('tucking in'));
      patchMe({ tuck: { day, reason } });
      if (nap) napUntil(nextRollover(p.now()));
      tally('tucked', day);
    },
    [day, tuckIn, p],
  );
  const automatic = tuckDecision({
    settled, alreadyTucked: tuckedIn, setSize: today.length, completeCount: today.filter(isComplete).length,
    walletResting: resting, chose: false,
  });
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    if (!automatic) return undefined;
    const timer = setTimeout(() => actRef.current(automatic, false), HOME.AUTOTUCK_HOLD_MS);
    return () => clearTimeout(timer);
  }, [automatic]);
  const tuckMeIn = useCallback(
    (napAnswer?: boolean) => {
      if (napAnswer !== undefined) patchMe({ napShare: napAnswer });
      if (!tuckedIn) act('chosen', napAnswer ?? meDoc.napShare === true);
    },
    [act, tuckedIn, meDoc.napShare],
  );

  const mustAsk = partner !== null && meDoc.napShare === null;
  const callItADay = useCallback(() => {
    if (!mustAsk) {
      setSheet(null);
      tuckMeIn();
      return;
    }
    setAsking('tuck');
    setSheet('myday');
  }, [mustAsk, tuckMeIn]);

  const view = useStable(partnerView({
    hasPartner: partner !== null, iAmTucked: tuckedIn, ashore: partner ? theirAshore : { ashore: false },
    float: floats.theirs, nowMs, reacting: reacting?.touch ?? null, sky: partner ? sky : null, glowReady,
  }));
  const tint = useMemo(() => sceneTint(hour, season, { tucked: tuckedIn }), [hour, season, tuckedIn]);

  const clearCoach = useCallback(
    (id: CoachId) => {
      // the lines belong to the first day: later taps have nothing to write down
      if (firstDay && readMe().coach[id] === undefined) patchMe({ coach: { [id]: day } });
    },
    [day, firstDay],
  );
  const coach = nextCoach({ firstDay, cleared: meDoc.coach, hasPartner: partner !== null, hasToday: today.length > 0 });
  const usesFallback = !wiring.useWelcomeBack;
  const welcome = useStable({
    active: usesFallback ? fallbackDay === day : wiredWelcome !== null,
    slot: wiredWelcome ? wiredWelcome.render : null,
    dismissFallback: useCallback(() => welcomeDay.set(null), []),
  });

  return useStable({
    me, partner, raft, day, ready, meDoc, firstDay, tint, view, sky: partner ? sky : null,
    myFloat: floats.mine,
    iAmAshore: mineAshore.ashore,
    quiet: quietUntil !== null && quietUntil > nowMs,
    bothHere: view.glow && presence.route === '/',
    tucked: tuckedIn,
    justTucked: justTuckedDay === day,
    tuckReason: meDoc.tuck?.day === day ? meDoc.tuck.reason : 'chosen',
    dimmed: tuckedIn && dimPref && !lit,
    lightsUp: useCallback(() => setLit(true), []),
    tuckMeIn,
    welcome,
    today, todaySettled: settled,
    coach, clearCoach,
    sheet,
    open: useCallback((s: SheetId) => setSheet(s), []),
    close: useCallback(() => {
      setSheet(null);
      setAsking(null);
    }, []),
    asking, setAsking, callItADay,
  });
}
