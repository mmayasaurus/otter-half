// The reel: my partner's calls, performed one after another on the home screen (spec 4.2, "Receiving").
// Calls arrive twice, as a live message and as a document; the cursor makes each one play once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptics } from '@/core/fx';
import { notify, useInbox } from '@/core/services';
import { channel, now } from '@/core/sdk';
import { chirpKey } from '../act/chirp';
import { C, LIVE, mergeMe, useChirps, useLoaded, useMeDoc } from '../data';
import { ANSWER_CHEER_MS, CAPTION_LINGER_MS, REEL_GAP_MS, REEL_MAX } from '../limits';
import { answersMine, isCall, pendingChirps, wasLive } from '../logic/chirps';
import type { HeardLive, PendingChirp } from '../logic/chirps';
import type { ChirpDoc, LiveChirp, Row } from '../types';

const SAVE_AFTER_MS = 500;
const COLLS = [C.me, C.chirps];

export function useVisible(): boolean {
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    const seen = (): void => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, []);
  return visible;
}

export interface Reel {
  /** the call being performed right now */
  playing: PendingChirp | null;
  /** what the caption shows: this run's calls, the newest last */
  captions: PendingChirp[];
  /** calls are here, but Quiet water keeps them */
  waiting: boolean;
  /** both otters cheer after an answered call */
  cheering: boolean;
  /** the last call I heard live */
  heardLive(): HeardLive | null;
  onPlayed(): void;
  playWaiting(): void;
  /** also used when my own call was the answer */
  cheer(): void;
}

export function useReel(input: { meId: string; partnerId: string | null; quiet: boolean; paused: boolean }): Reel {
  const { meId, partnerId, quiet, paused } = input;
  const chirps = useChirps();
  const mine = useMeDoc().data;
  const loaded = useLoaded(COLLS);
  const visible = useVisible();
  const [live, setLive] = useState<Row<ChirpDoc>[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [playing, setPlaying] = useState<PendingChirp | null>(null);
  const [captions, setCaptions] = useState<PendingChirp[]>([]);
  const [cheering, setCheering] = useState(false);
  /** Quiet water: the calls that were waiting when the chip was tapped may play */
  const [upTo, setUpTo] = useState('');
  const heard = useRef<HeardLive | null>(null);
  const startedAt = useRef(0);

  useEffect(() => channel<LiveChirp>(LIVE).on((msg) => {
    if (msg?.t !== 'chirp' || typeof msg.id !== 'string' || typeof msg.at !== 'number' || !isCall(msg.call) || !partnerId) return;
    const data: ChirpDoc = { from: partnerId, to: meId, call: msg.call, at: msg.at, ...(typeof msg.re === 'string' ? { re: msg.re } : {}) };
    setLive((prev) => (prev.some((c) => c.id === msg.id) ? prev : [...prev, { id: msg.id, data }].slice(-REEL_MAX)));
  }), [meId, partnerId]);

  const stored = mine?.heard;
  const from = cursor === undefined || (stored !== undefined && stored > cursor) ? stored : cursor;
  // A phone that has not read my cursor from the server yet waits (offline: from its cache), so it never replays what
  // another device already played.
  const ready = partnerId !== null && loaded;
  const pending = useMemo(() => {
    if (!ready) return [];
    const known = new Set(chirps.map((c) => c.id));
    return pendingChirps([...chirps, ...live.filter((c) => !known.has(c.id))], meId, from, now());
  }, [ready, chirps, live, meId, from]);
  const next = pending[0];
  const allowed = next !== undefined && (!quiet || next.id <= upTo);
  const busy = playing !== null || cheering;

  useEffect(() => {
    if (!allowed || !next || busy || !visible || paused) return;
    const timer = setTimeout(() => {
      startedAt.current = now();
      setCursor(next.id);
      setPlaying(next);
      setCaptions((prev) => [...prev, next].slice(-REEL_MAX));
      haptics.tap();
    }, REEL_GAP_MS);
    return () => clearTimeout(timer);
  }, [allowed, next, busy, visible, paused]);

  // The cursor is written half a second after the last call, and at once when I leave.
  const unsaved = useRef<string | null>(null);
  const save = useCallback(() => {
    const id = unsaved.current;
    unsaved.current = null;
    if (id) mergeMe(meId, { heard: id }).catch((e: unknown) => console.warn('pet-pockets: heard cursor', e));
  }, [meId]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { clearTimeout(timer.current); save(); }, [save]);

  const cheerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(cheerTimer.current), []);
  const cheer = useCallback(() => {
    setCheering(true);
    clearTimeout(cheerTimer.current);
    cheerTimer.current = setTimeout(() => setCheering(false), ANSWER_CHEER_MS);
  }, []);

  const onPlayed = useCallback(() => {
    if (!playing) return;
    const done = playing;
    if (wasLive(done.at, startedAt.current)) heard.current = { id: done.id, finishedAt: now() };
    unsaved.current = done.id;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER_MS);
    setPlaying(null);
    if (answersMine(done.re, chirps, meId, startedAt.current)) cheer();
  }, [playing, chirps, meId, save, cheer]);

  // Idle: let the caption go, then tidy the bundled notification away. It travels behind the call and may land after
  // everything has played, so this follows the inbox instead of clearing once.
  const { items } = useInbox();
  const noticed = partnerId !== null && items.some((i) => i.key === chirpKey(partnerId));
  const idle = ready && !busy && !allowed;
  useEffect(() => {
    if (!idle || !visible) return;
    const t = setTimeout(() => {
      setCaptions((prev) => (prev.length ? [] : prev));
      if (!noticed || !partnerId || next) return;
      notify.clear(chirpKey(partnerId), { who: 'me' }).catch((e: unknown) => console.warn('pet-pockets: clearing the notice', e));
    }, CAPTION_LINGER_MS);
    return () => clearTimeout(t);
  }, [idle, visible, partnerId, next, noticed]);

  const last = pending.at(-1)?.id;
  return {
    playing, captions, cheering, cheer, onPlayed,
    waiting: quiet && next !== undefined && next.id > upTo && !busy,
    heardLive: useCallback(() => heard.current, []),
    playWaiting: useCallback(() => { if (last) setUpTo(last); }, [last]),
  };
}
