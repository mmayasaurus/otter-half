// Mounted once above the whole app, draws nothing. It keeps the engine's live inputs current and decides when the
// engine looks whether something is due: on start, on reconnect, on a new day and after a longer pause.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAlmanacSettings, useRaftDay } from '@/core/almanac';
import { useLocalDay, usePawHold, useTideChart } from '@/core/days';
import { useStat, useTriedModules } from '@/core/keepsakes';
import { SEALED } from '@/core/copy';
import { useWakeTotals } from '@/core/feed';
import { useInbox } from '@/core/notify';
import { ShellBlocks } from '@/core/registry';
import { useBond, useUnlock } from '@/core/rewards';
import { useConnection, useSession } from '@/core/sdk';
import { useRecentlyPlayed } from '@/core/services';
import type { FavouriteQuestionFn, FreshItem, RecapSourceProps, RecapWiring, SuggestionCandidate } from '../types';
import { MODULE_ID, RECAP_CONFIG } from '../config';
import { useEngine } from '../hooks';
import { setConnection, shiftClock } from '../platform';
import { useWiring } from '../wiring';

/** Without a connection after this long, the report is made from what this phone has. */
const OFFLINE_GRACE_MS = 5_000;
const RECHECK_MS = 30 * 60_000;

export function RecapHost() {
  const { status, space, me } = useSession();
  const { wiring, version } = useWiring();
  if (status !== 'ready' || !space || !me) return null;
  // The wiring holds hooks: another set of them needs a fresh component.
  return <Host key={`${space.id}|${me.id}|${version}`} wiring={wiring} />;
}

/** A wired hook that throws contributes nothing. */
function safely<T>(what: string, read: (() => T) | undefined, fallback: T): T {
  if (!read) return fallback;
  try {
    return read();
  } catch (error) {
    console.error(`[meta-recap] ${what} was left out`, error);
    return fallback;
  }
}

interface Offers {
  suggestions: Readonly<Record<string, readonly SuggestionCandidate[]>>;
  fresh: Readonly<Record<string, readonly FreshItem[]>>;
  favourite: { fn?: FavouriteQuestionFn };
}
const NO_OFFERS: Offers = { suggestions: {}, fresh: {}, favourite: {} };
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function useOffers(): { offers: Offers; props: RecapSourceProps } {
  const [offers, setOffers] = useState(NO_OFFERS);
  const props = useMemo<RecapSourceProps>(
    () => ({
      offerSuggestions: (id, list) =>
        setOffers((o) => (same(o.suggestions[id], list) ? o : { ...o, suggestions: { ...o.suggestions, [id]: [...list] } })),
      offerFresh: (id, list) => setOffers((o) => (same(o.fresh[id], list) ? o : { ...o, fresh: { ...o.fresh, [id]: [...list] } })),
      offerPairedAt: () => {},
      offerFavouriteQuestion: (fn) => setOffers((o) => (o.favourite.fn === fn ? o : { ...o, favourite: { fn } })),
    }),
    [],
  );
  return { offers, props };
}

function Host({ wiring }: { wiring: RecapWiring }) {
  const { store } = useEngine();
  const { online, syncing } = useConnection();
  const { offers, props } = useOffers();
  const chart = useTideChart();
  const { holds } = usePawHold();
  const { level } = useBond();
  const unlock = useUnlock(RECAP_CONFIG.firstSeason.unlockId);
  const { waiting } = useInbox();
  const today = useLocalDay();
  const raftDay = useRaftDay();
  const [almanac] = useAlmanacSettings();
  const wake = useWakeTotals();
  const played = useRecentlyPlayed(1000);
  const tried = useTriedModules();
  const stats = {
    'meta.pairs.question': useStat('meta.pairs.question'),
    'meta.together': useStat('meta.together'),
    'meta.wake.moments': wake.moments,
    'meta.wake.reactions': wake.reactions,
  };
  const features = safely('the feature list', wiring.useFeatures, []);
  const hiddenModules = safely('the hidden list', wiring.useHiddenModules, []);
  const wiredFresh = safely('fresh things', wiring.useFresh, []);
  const season = safely('the season', wiring.useSeason, null);
  const wiredSuggestions = (wiring.suggestionProviders ?? []).flatMap((read) => [...safely('a suggestion source', read, [])]);

  const top = waiting.find((n) => n.moduleId !== MODULE_ID);
  // An unlock nobody defined reads as open; only a real rule counts.
  const firstSeasonOpen = unlock.open && (unlock.rule.level > 0 || unlock.rule.day > 0);
  const ready = !chart.loading;

  useEffect(() => {
    store.setLive({
      ready,
      togetherDays: chart.togetherDays,
      pawHolds: holds,
      bondLevel: level,
      firstSeasonOpen,
      stats,
      waiting: top ? { title: top.sealed ? SEALED.title : top.displayTitle, link: top.sealed ? '/inbox' : top.link } : null,
      features,
      tried: [...new Set([...played.map((x) => x.feature), ...tried])],
      hiddenModules,
      suggestions: [...wiredSuggestions, ...Object.values(offers.suggestions).flat()],
      fresh: [...wiredFresh, ...Object.values(offers.fresh).flat()],
      season,
      raftDay: raftDay && { n: raftDay.n, date: raftDay.date, question: raftDay.question },
      pairedDay: almanac.pairedDay ?? null,
      favouriteQuestion: offers.favourite.fn ?? wiring.favouriteQuestion,
      links: wiring.links,
    });
  });
  useEffect(() => setConnection({ online, syncing }), [online, syncing]);

  const run = useCallback(() => void store.ensureCurrent(), [store]);
  const mountedAt = useRef(0);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);

  useEffect(() => {
    if (!ready || (online && syncing)) return;
    const grace = online ? RECAP_CONFIG.sourcesGraceMs : OFFLINE_GRACE_MS;
    const timer = setTimeout(run, Math.max(0, mountedAt.current + grace - performance.now()));
    return () => clearTimeout(timer);
  }, [run, ready, online, syncing, today, firstSeasonOpen, raftDay?.date]);

  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt > 0 && Date.now() - hiddenAt > RECAP_CONFIG.resumeAfterMs) run();
    };
    // The Raft's day may turn at another hour than mine.
    const timer = setInterval(() => document.visibilityState === 'visible' && run(), RECHECK_MS);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [run]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const dev = { shiftClock, run: () => store.ensureCurrent() };
    Object.assign(window, { __recapDev: dev });
  }, [store]);

  return <ShellBlocks slot="meta-recap.sources" props={{ ...props }} />;
}
