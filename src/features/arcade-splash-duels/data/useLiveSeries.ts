// The live best of five on top of the kit's link (spec 4.5): lineup, my rounds, my half document, wash-outs.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { newId, useMe, usePartner } from '@/core/sdk';
import { activity, useToday } from '@/core/services';
import { link as pathTo } from '@/core/nav';
import { useComfort, usePartnerComfort, useVersusLink } from '@/kits/arcade-kit';
import type { ComfortLevel, VersusLink } from '@/kits/arcade-kit';
import { COPY, fill } from '../content/copy';
import { liveSeed, pickSeries, readLineup, seriesSplash } from '../logic/lineup';
import type { LineupEvent } from '../logic/lineup';
import type { HalfRound, SeriesView } from '../logic/series';
import { GAME_ID, RULES_VERSION, VARIANT_ID } from '../logic/types';
import type { SplashId, SplashProgress, SplashScore } from '../logic/types';
import { myHalf, usePrefs, useSeriesDocs } from './useSeriesDocs';
import { useSplashRecords } from './useSplashRecords';

export interface SplashView extends SplashProgress { round: number }
/** A start this late means the lineup came after "go": give the player a moment. */
const LATE_START_MS = 1500;
/** The shell un-pauses a round in the same moment it starts; a pause that lasts longer is a real one. */
const PAUSE_SETTLE_MS = 150;

/** One attempt at the current splash. */
export interface Attempt { base: string; n: number; zero: number }

export interface LiveSeriesModel {
  link: VersusLink<LineupEvent, SplashView>;
  /** Index of the round being played. */
  round: number;
  splash: SplashId | undefined;
  attempt: Attempt | null;
  seed: number;
  level: ComfortLevel;
  partnerLevel: ComfortLevel;
  /** My finished rounds of this visit, by round index. */
  results: Readonly<Record<number, HalfRound>>;
  view: SeriesView | undefined;
  paused: boolean;
  onPausedChange: (next: boolean) => void;
  onProgress: (progress: SplashProgress) => void;
  onStarted: () => void;
  onDone: (score: SplashScore) => void;
}

export function useLiveSeries(): LiveSeriesModel {
  const me = useMe();
  const partner = usePartner();
  const raftDay = useToday();
  const [level] = useComfort(GAME_ID);
  const partnerLevel = usePartnerComfort(GAME_ID);
  const link = useVersusLink<LineupEvent, SplashView>({ gameId: GAME_ID, variantId: VARIANT_ID, bestOf: 5, rulesVersion: RULES_VERSION });
  const docs = useSeriesDocs();
  const prefs = usePrefs();
  const records = useSplashRecords();
  const latest = useRef(link);
  useEffect(() => {
    latest.current = link;
  });

  const inRound = link.status === 'countdown' || link.status === 'playing' || link.status === 'partner-away';
  const round = link.rounds.length;

  // ---- the lineup: the member whose id sorts first calls it, in every round
  const [heard, setHeard] = useState<unknown>(null);
  const { onEvent } = link;
  useEffect(() => onEvent((event) => {
    if (event.k === 'lineup') setHeard(event);
  }), [onEvent]);
  const lineup = useMemo(() => readLineup(heard, link.seed), [heard, link.seed]);
  const caller = !!partner && me.id < partner.id;
  const known = useRef<{ sid: string; order: SplashId[] } | null>(null);
  const loading = docs.loading || prefs.loading;
  useEffect(() => {
    if (!caller || loading || lineup || (link.status !== 'countdown' && link.status !== 'playing')) return;
    const open = docs.mine.filter((h) => !h.closed && h.order.length > 0).sort((x, y) => y.startedAt - x.startedAt)[0];
    const kept = round === 0 ? null : known.current ?? open ?? null;
    const event: LineupEvent = {
      k: 'lineup', seed: link.seed, sid: kept?.sid ?? newId(), order: kept ? [...kept.order] : pickSeries(link.seed, prefs.pool),
    };
    link.send(event);
    setHeard(event);
  }, [caller, loading, lineup, link, round, docs.mine, prefs.pool]);
  const levelRef = useRef(level);
  useEffect(() => {
    levelRef.current = level;
  }, [level]);
  useEffect(() => {
    if (!lineup || docs.loading) return;
    known.current = { sid: lineup.sid, order: lineup.order };
    myHalf.open(me.id, lineup.sid, lineup.order, levelRef.current);
  }, [lineup, docs.loading, me.id]);

  // ---- attempts: a moved start time is a new splash, a wash-out on this phone another set of prompts
  const base = `${link.seed}:${link.startAt ?? 0}`;
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [washed, setWashed] = useState(false);
  const [results, setResults] = useState<Record<number, HalfRound>>({});
  const restarts = useRef<{ round: number; count: number }>({ round: -1, count: 0 });
  const begun = useRef(false);
  const mineIn = results[round] !== undefined;
  const { startAt, sharedNow } = link;
  const ready = !!lineup && (link.status === 'countdown' || link.status === 'playing') && startAt !== undefined && !mineIn;
  const countRestart = useCallback(() => {
    if (!begun.current) return;
    begun.current = false;
    restarts.current.count += 1;
  }, []);
  useEffect(() => {
    if (!ready || startAt === undefined || attempt?.base === base) return;
    if (restarts.current.round !== round) {
      restarts.current = { round, count: 0 };
      begun.current = false;
    } else countRestart();
    const go = performance.now() + (startAt - sharedNow());
    setWashed(false);
    setAttempt({ base, n: 0, zero: go < performance.now() ? performance.now() + LATE_START_MS : go });
  }, [ready, base, attempt, startAt, sharedNow, round, countRestart]);

  const [paused, setPaused] = useState(false);
  const wash = useCallback(() => {
    setWashed(true);
    countRestart();
  }, [countRestart]);
  const playing = link.status === 'playing' && !mineIn;
  useEffect(() => {
    if (!paused || !playing || washed) return undefined;
    const timer = setTimeout(wash, PAUSE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [paused, playing, washed, wash]);
  const onPausedChange = useCallback((next: boolean) => {
    setPaused(next);
    if (next || !washed) return;
    setWashed(false);
    setAttempt((a) => (a ? { ...a, n: a.n + 1, zero: performance.now() } : a));
  }, [washed]);

  // ---- my result
  const splash = lineup ? seriesSplash(lineup.order, round) : undefined;
  const onDone = useCallback((score: SplashScore) => {
    if (!lineup || !splash) return;
    const again = restarts.current.count;
    const mine: HalfRound = { splash, points: score.points, raw: score.raw, line: score.line, ...(again > 0 ? { again } : {}) };
    setResults((all) => ({ ...all, [round]: mine }));
    myHalf.round(me.id, lineup.sid, round, mine, level);
    records.record(splash, score, level);
    latest.current.finishRound({ score: score.points, survived: true });
  }, [lineup, splash, round, me.id, level, records]);
  const onProgress = useCallback((progress: SplashProgress) => latest.current.publishView({ round, ...progress }), [round]);
  const onStarted = useCallback(() => {
    begun.current = true;
  }, []);

  // ---- the end of a series
  const winner = link.status === 'ended' ? link.series.winner : undefined;
  const { myWins, partnerWins } = link.series;
  useEffect(() => {
    const sid = known.current?.sid;
    if (!winner || !sid || !partner) return;
    myHalf.close(me.id, sid);
    known.current = null;
    const text = winner === 'tie' ? fill(COPY.feed.even, { a: myWins })
      : fill(COPY.feed.won, { winner: winner === me.id ? me.name : partner.name, a: Math.max(myWins, partnerWins), b: Math.min(myWins, partnerWins) });
    void activity.post({ feature: GAME_ID, text, icon: '💦', link: pathTo(GAME_ID, '/'), together: true, key: `${GAME_ID}:series:${raftDay}` });
  }, [winner, partner, me.id, me.name, myWins, partnerWins, raftDay]);

  // A new series starts with a clean slate.
  useEffect(() => {
    if (round === 0 && inRound) setResults((all) => (Object.keys(all).length > 0 && all[0] === undefined ? {} : all));
  }, [round, inRound]);
  const sid = lineup?.sid;
  const [shownSid, setShownSid] = useState<string>();
  useEffect(() => {
    if (!sid || sid === shownSid) return;
    setShownSid(sid);
    if (shownSid) setResults({});
  }, [sid, shownSid]);
  const view = docs.views.find((v) => v.sid === (sid ?? shownSid));

  return {
    link, round, splash, attempt: washed || attempt?.base !== base ? null : attempt, seed: attempt ? liveSeed(link.seed, startAt ?? 0, attempt.n) : 0,
    level, partnerLevel, results, view, paused, onPausedChange, onProgress, onStarted, onDone,
  };
}
