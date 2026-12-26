// Hooks shared by the screens: the clock, the since date with its note, seen milestones and the numbers.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { db, now, useCollection, useDoc, useSpace } from '@/core/sdk';
import { notify, stats, useSpaceSetting, useStats, type NotifyOptions } from '@/core/services';
import { useTogetherProfile, useUs, useUsNumbers, type LocalDay, type Milestone } from '@/kits/us-common-kit';
import { COPY } from './content/copy';
import { seenId } from './milestoneView';
import { gamesPlayed, mergeSources, NUMBER_DEFS, type NumberKey } from './numbers';
import { CONTRACTS, FEATURE, SETTINGS, useGameIds, useInstalled, useLoaded, useSettled } from './platform';
import { noteFor, reconcileNote, type SinceNote } from './since';
import { longDay } from './words';

const MINUTE = 60_000;

/** The current time, moving on the minute and when the phone wakes. */
export function useMinute(): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = (): void => {
      clearTimeout(timer);
      setAt(now());
      timer = setTimeout(tick, MINUTE - (now() % MINUTE) + 50);
    };
    timer = setTimeout(tick, MINUTE - (now() % MINUTE) + 50);
    const wake = (): void => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  return at;
}

const FRESH_MS = 400;

/**
 * The second tap of a double tap lands on whatever the first one brought up. Wrapped in this, a control ignores taps until
 * the component that calls the hook has been on screen for a moment.
 */
export function useIgnoreDoubleTap(): (run: () => void) => () => void {
  const shownAt = useRef(Infinity);
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);
  return useCallback((run) => () => {
    if (performance.now() - shownAt.current >= FRESH_MS) run();
  }, []);
}

/** One line in the partner's inbox. Never worth interrupting anyone when it fails. */
export function tell(line: Omit<NotifyOptions, 'feature'>): void {
  notify.partner({ ...line, feature: FEATURE }).catch((error: unknown) => console.error('us-almanac: could not tell my partner', error));
}

// ── Together since ───────────────────────────────────────────────────────────────────────────────────────

export function useSinceNote(): [SinceNote | null, (note: SinceNote) => void] {
  const [note, set] = useSpaceSetting<SinceNote | null>('us-almanac.sinceNote', null);
  const save = useCallback((next: SinceNote) => void set(next).catch((error: unknown) => console.error('us-almanac: could not save the note', error)), [set]);
  return [note, save];
}

/** Save or clear the date: the shared field, the plain note beside it, and one line for the partner. */
export function useSaveSince(): (to: LocalDay | null) => void {
  const { me, partner, profile } = useUs();
  const [, patch] = useTogetherProfile();
  const [note, saveNote] = useSinceNote();
  const from = profile.togetherSince ?? null;
  return (to) => {
    if (to === from) return;
    saveNote(noteFor(from, to, me.id, note, now()));
    patch({ togetherSince: to });
    if (!partner) return;
    tell({
      kind: 'info',
      title: to ? COPY.since.noticeSet(me.name) : COPY.since.noticeCleared(me.name),
      ...(to ? { body: longDay(to) } : {}),
      link: link(FEATURE),
      key: 'us-almanac:since',
    });
  };
}

const RECONCILE_MS = 1500;

/**
 * The date can also be changed in the kit's profile sheet or in Calendar, which keep no note. When the two
 * disagree for a moment longer than a sync takes, write the note without a name.
 */
export function useSinceReconcile(): void {
  const current = useUs().profile.togetherSince ?? null;
  const [note, saveNote] = useSinceNote();
  const loaded = useLoaded(SETTINGS);
  const settled = useSettled();
  const differs = loaded && settled && reconcileNote(current, note, 0) !== null;
  useEffect(() => {
    if (!differs) return;
    const timer = setTimeout(() => {
      const next = reconcileNote(current, note, now());
      if (next) saveNote(next);
    }, RECONCILE_MS);
    return () => clearTimeout(timer);
  }, [differs, current, note, saveNote]);
}

// ── Seen milestones (private) ────────────────────────────────────────────────────────────────────────────

const SEEN = 'us-almanac.seenMilestones';
interface SeenMilestone {
  v: 1;
  since: LocalDay;
  milestone: string;
  at: number;
  cheered: boolean;
}

export interface SeenMarks {
  ready: boolean;
  has(m: Pick<Milestone, 'id'>): boolean;
  add(m: Pick<Milestone, 'id'>, cheered: boolean): void;
}

/** Which cards I have put away since this date was set. Nobody but me receives these documents. */
export function useSeenMilestones(since: LocalDay | undefined): SeenMarks {
  const { me } = useUs();
  const { docs } = useCollection<SeenMilestone>(SEEN);
  const ready = useLoaded([SEEN]);
  const ids = useMemo(() => new Set(docs.map((d) => d.id)), [docs]);
  return useMemo(
    () => ({
      ready,
      has: (m) => since !== undefined && ids.has(seenId(since, m.id, me.id)),
      add: (m, cheered) => {
        if (!since) return;
        const id = seenId(since, m.id, me.id);
        if (db.get(SEEN, id)) return;
        void db
          .set(SEEN, id, { v: 1, since, milestone: m.id, at: now(), cheered }, { private: true })
          .catch((error: unknown) => console.error('us-almanac: could not put a milestone away', error));
      },
    }),
    [ready, ids, since, me.id],
  );
}

const STALE_MS = 90 * 24 * 60 * MINUTE;

/** Marks that belong to an earlier together-since date go after 90 days, twenty at a time. */
export function useSweepSeen(since: LocalDay | undefined): void {
  useEffect(() => {
    let live = true;
    void db.load(SEEN).then(() => {
      if (!live) return;
      const stale = db.list<SeenMilestone>(SEEN).filter((d) => d.data && d.data.since !== since && now() - d.data.at > STALE_MS);
      for (const doc of stale.slice(0, 20)) {
        void db.del(SEEN, doc.id).catch((error: unknown) => console.warn('us-almanac: could not clear an old mark', error));
      }
    });
    return () => {
      live = false;
    };
  }, [since]);
}

// ── Our numbers ──────────────────────────────────────────────────────────────────────────────────────────

/** The highest each figure has been shown at in this session: a sync hiccup never counts down. */
const highest = new Map<string, number>();

interface RippleTotals {
  ripples?: number;
  squeezes?: number;
}

/** Everything `/` and `/numbers` show. `questions` comes from <QuestionDays>, which the caller renders. */
export function useOurNumbers(questions: number): Record<NumberKey, number> {
  const space = useSpace();
  const kit = useUsNumbers();
  const installed = useInstalled();
  const chat = useDoc<{ messages?: number }>(CONTRACTS.chatTotals[0], installed.has('us-chat') ? CONTRACTS.chatTotals[1] : null).data;
  const ripples = useDoc<RippleTotals>(CONTRACTS.rippleTotals[0], installed.has('us-ripples') ? CONTRACTS.rippleTotals[1] : null).data;
  const gameIds = useGameIds();
  // One subscription to the stats documents; each game is then read from them. Both sides' parts end here.
  const statsVersion = useStats(FEATURE);
  // `statsVersion` is listed because it is what changes when a play is recorded.
  const games = useMemo(() => gamesPlayed(gameIds.map((id) => stats.get(id))), [gameIds, statsVersion]);
  return useMemo(() => {
    const values = mergeSources(kit, {
      questionsTogether: questions,
      messagesSent: chat?.messages,
      ripplesSent: ripples?.ripples,
      squeezes: ripples?.squeezes,
      gamesPlayed: games,
    });
    for (const { key } of NUMBER_DEFS) {
      const id = `${space.id}|${key}`;
      values[key] = Math.max(values[key], highest.get(id) ?? 0);
      highest.set(id, values[key]);
    }
    return values;
  }, [kit, questions, chat, ripples, games, space.id]);
}

