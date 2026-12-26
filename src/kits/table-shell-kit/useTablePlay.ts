// The play controller (spec 4.6 to 4.9): session calls, timers, sound and captions around the pure reducer in
// playMachine.ts. Core does the compare-and-set, the retries, the ghost's pace, forced moves and the three seconds of
// a live undo; none of that is repeated here.
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { MESSAGES, TABLE_CAPS, canonicalJson, confirmPolicy, otherSeat, useComfort, useLearnerHints } from '@/kits/table-core-kit';
import type { CatchUpRun, Seat, TableEvent, TableGame, TableSession, TurnRecord } from '@/kits/table-core-kit';
import { ACTIONS, CAPTIONS, COACH, STATUS, TIDE_HINT, fill, notYourTurn } from './copy';
import { barPrimary, barSecondary, barStatus, onlyMineIn } from './bars';
import type { BarInput, OwnCommit } from './bars';
import { planCatchUp, unseenRecords } from './catchup';
import { initialPlay, isIdle, nextDeadline, playReducer, samePosition } from './playMachine';
import type { Batch, Hold, PlayAction, PlayState, Postcard, Proposal, Shown, Timing } from './playMachine';
import { resultHeadline } from './result';
import type {
  BarAction, Caption, ConfirmPolicy, Mover, PlayPhase, ProposeOptions, ShellBotHandle, TableGameDef, UndoChip, ViewProps,
} from './types';

const LINE_MS = 3500;
const SAY_MS = 6000;
const AWAY_LINES_MS = 2500;
const HISTORY_WAIT_MS = 1200;
const DOUBLE_TAP_MS = 350;
const SLOW_MS = 250;
const HESITATE_MS = 6000;
const COACH_MAX = 3;
const REVEALED_MS = 4000;
const LIVE_UNDO_MS = 3000;
const LOG_KEPT = 200;

export interface TablePlay<S, M, E> {
  viewProps: ViewProps<S, M, E>;
  phase: PlayPhase;
  /** The turn bar line; '' while loading. */
  status: string;
  primary: BarAction | null;
  secondary: BarAction | null;
  undoChip: UndoChip | null;
  catchUp: {
    active: boolean; step: number; total: number; lines: string[]; note?: string; earlier: number; by: Mover | null;
    skip(): void; replay(): void; canReplay: boolean;
  };
  caption: Caption | null;
  askHint: (() => void) | null;
  hold: Hold;
  /** Lines announced so far, newest last (the live region). */
  logLines: string[];
  // additions to the spec, for layouts that draw their own chrome
  /** The postcard on the table, if any. */
  postcard: { text: string; by: Mover } | null;
  putAwayPostcard(): void;
  /** Writing a line to go with my previewed move; null when there is nothing to attach one to. */
  draftNote: { text: string; set(text: string): void } | null;
  /** Running score of the position on the board, not of the newest one. */
  scores?: [number, number];
  /** Goes up whenever the board should cross-fade to a position nobody animated. */
  fades: number;
  /** The queue has drained and the end of the match was played in front of me: celebrate. */
  sawFinal: boolean;
  /** The match is over and everything has been shown. */
  settled: boolean;
}

export function moveKey<M>(game: Pick<TableGame<any, M, any, any>, 'encode'>, m: M): string {
  return game.encode ? game.encode(m) : canonicalJson(m);
}

function inTime<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('too slow')), ms);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

const NO_LEGAL: never[] = [];
const isSolo = (mode: string): boolean => mode === 'solo' || mode === 'tabletop';

export function useTablePlay<S, M, E extends TableEvent, O>(
  def: TableGameDef<S, M, E, O>, session: TableSession<S, M, E>, o: { bot?: ShellBotHandle<S, M> } = {},
): TablePlay<S, M, E> {
  const { partner } = useSession();
  const [comfort] = useComfort();
  const hints = useLearnerHints(def.game.id);
  const reduced = useReducedMotion();
  const [st, dispatch] = useReducer(playReducer as (s: PlayState<S, M, E>, a: PlayAction<S, M, E>) => PlayState<S, M, E>, undefined, initialPlay<S, M, E>);
  const [logLines, setLog] = useState<string[]>([]);
  const [hint, setHint] = useState<{ move: M; n: number } | null>(null);
  const [sending, setSending] = useState<{ bar: boolean; slow: boolean } | null>(null);
  /** My last commit in this visit: how it was made, and whether it showed something new. */
  const [mine, setMine] = useState<(OwnCommit & { at: number; chip: boolean }) | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [, nudge] = useReducer((n: number) => n + 1, 0);

  const timing = useMemo<Timing>(() => ({ speed: comfort.speed, reduced }), [comfort.speed, reduced]);
  const names = useMemo<[string, string]>(() => [session.seats[0].name, session.seats[1].name], [session.seats[0].name, session.seats[1].name]);
  const layout = def.layout;
  const me = session.me;
  const other = otherSeat(me);
  const tideSeat: Seat | undefined = session.seats[0].who === 'tide' ? 0 : session.seats[1].who === 'tide' ? 1 : undefined;

  // Everything the callbacks and effects read: always the newest render, never a stale closure.
  const now = { def, session, st, comfort, timing, names, bot: o.bot, hints };
  const ref = useRef(now);
  useLayoutEffect(() => {
    ref.current = now;
  });
  const io = useRef({
    epoch: 0, fetching: null as string | null, notice: '', quietUntil: 0, committing: false, gate: false, online: session.online,
    toMove: null as unknown, myTurn: false, taps: 0, coached: 0, coachedAt: -1, told: false, marked: false, jumped: false, card: '', sound: '', alive: true,
  });

  const log = useCallback((lines: string[]) => {
    if (lines.length) setLog((old) => [...old, ...lines].slice(-LOG_KEPT));
  }, []);
  const caption = useCallback((text: string, kind: Caption['kind'], ms: number | null = LINE_MS) => {
    dispatch({ t: 'caption', caption: { text, kind }, now: Date.now(), for: ms });
  }, []);
  const moverOf = useCallback(
    (by: string): Mover => {
      const s = ref.current.session;
      const seat = s.seats.find((x) => x.who === by) ?? s.seats[otherSeat(s.me)];
      return by === 'tide' || seat.who === 'tide' ? { name: seat.who === 'tide' ? seat.name : 'The Tide', tide: true } : { name: seat.name, ...(seat.otter ? { look: seat.otter } : {}) };
    },
    [],
  );

  /** The postcard of a run nobody animates. The note belongs to the whole run, so it can come by more than once. */
  const showNote = useCallback((run: Pick<CatchUpRun<E>, 'key' | 'note' | 'by'>) => {
    if (!run.note || io.current.card === run.note) return;
    io.current.card = run.note;
    dispatch({ t: 'postcard', key: run.key, text: run.note, by: run.by, now: Date.now() });
  }, []);

  // ---- what the session has that the board has not shown yet ---------------------------------------------------

  const readable = session.phase === 'active' || session.phase === 'over' || session.phase === 'shelved';
  const newOwn = readable && session.justPlayed && !st.doneKeys.includes(session.justPlayed.key) ? session.justPlayed : null;
  const newRun = readable && session.phase !== 'shelved' && session.catchUp && !st.doneKeys.includes(session.catchUp.key) ? session.catchUp : null;
  const inPlace = useMemo(() => st.shown !== null && readable && samePosition(st.shown.view, session.view), [st.shown, session.view, readable]);
  const idle = isIdle(st);

  /** Reads the commits of a run and queues them; on a slow or empty answer jumps ahead and lists the lines instead. */
  const fetchRun = useCallback(
    async (run: CatchUpRun<E>, first: boolean) => {
      const io_ = io.current;
      const epoch = ++io_.epoch;
      io_.fetching = run.key;
      const s = ref.current.session;
      const myId = s.seats[s.me].who;
      const keys = [run.key, ...(first && s.justPlayed ? [s.justPlayed.key] : [])];
      const seen = first ? -1 : ref.current.st.lastQueuedN;
      let done: PlayAction<S, M, E> | null = null;
      try {
        const load = async (): Promise<PlayAction<S, M, E> | null> => {
          const records = unseenRecords(await s.history(), myId, run).filter((r) => r.n > seen);
          if (!records.length) return first ? null : { t: 'known', keys, unseen: true };
          const { play, earlier } = planCatchUp(records);
          if (!play.length) return null; // everything in it is hidden from me: simply show where things stand
          const needBase = first || earlier > 0;
          const [base, ...after] = await Promise.all([
            needBase ? s.stateAt(play[0]!.n - 1) : null, ...play.map((r, i) => (i === play.length - 1 ? s.view : s.stateAt(r.n))),
          ]);
          const batches = play.map((r, i): Batch<S, E> => batchOf(r, after[i] as S, s));
          // a postcard whose own move is hidden from me, or too far back to be played, comes with their last move
          const noted = records.findLast((r) => r.note && r.by !== myId);
          const theirs = batches.findLast((b) => b.by !== myId);
          if (noted && theirs && !batches.some((b) => b.note)) theirs.note = noted.note;
          return {
            t: 'enqueue', keys, batches, pace: run.live ? 'live' : 'catchup', now: Date.now(), earlier,
            ...(needBase ? { base: { view: base as S, n: play[0]!.n - 1 } } : {}),
          };
        };
        done = await inTime(load(), HISTORY_WAIT_MS);
      } catch {
        done = null; // slow or unreadable: the match stays playable, the lines still tell what happened
      }
      if (epoch !== io_.epoch) return;
      io_.fetching = null;
      if (done) {
        dispatch(done);
        return;
      }
      const latest = ref.current.session;
      dispatch({ t: 'start', view: latest.view, n: latest.commitNo, keys, events: run.events });
      dispatch({ t: 'known', keys, unseen: true });
      showNote(run);
      io_.jumped = first; // Replay is offered as soon as the moves have arrived after all
      if (run.lines.length) {
        const some = run.lines.slice(0, 3).join(' · ');
        const more = run.lines.length > 3 ? ` · ${fill(CAPTIONS.more, { n: run.lines.length - 3 })}` : '';
        const text = fill(CAPTIONS.away, { lines: `${some}${more}` });
        caption(text, 'notice', AWAY_LINES_MS);
        log([text]);
      }
    },
    [caption, log, showNote],
  );

  // Session and queue meet here. One effect, in this order: retraction, start, my own move, theirs, and when all is
  // quiet a check that the board really shows what the session says.
  useEffect(() => {
    const s = session;
    const io_ = io.current;
    if (!readable) return;

    const bothOpen = io_.toMove === 'both' && io_.myTurn && s.myTurn;
    const resync = (fade: boolean): void => {
      if (st.proposed && !bothOpen && !inPlace) s.sendGhost(null);
      dispatch({ t: 'resync', view: s.view, n: s.commitNo, fade, ...(bothOpen ? { keep: true } : {}) });
    };

    const notice = s.notice;
    if (notice && notice.key !== io_.notice) {
      io_.notice = notice.key;
      const spoken = (notice.kind === 'stale' || notice.kind === 'offline') && (io_.committing || Date.now() < io_.quietUntil);
      if (!spoken) {
        caption(notice.text, 'notice');
        log([notice.text]);
      }
      if (notice.kind === 'forced') sfx.play('tick');
      s.dismissNotice();
      if (notice.kind === 'retracted' && st.shown) {
        io_.epoch += 1;
        io_.fetching = null;
        resync(true);
        sfx.play('whoosh');
        haptics.light();
        return;
      }
    }

    if (!st.shown) {
      if (io_.fetching) return;
      const run = s.phase === 'shelved' || isSolo(s.mode) ? null : s.catchUp;
      if (run) void fetchRun(run, true);
      else dispatch({ t: 'start', view: s.view, n: s.commitNo, keys: s.justPlayed ? [s.justPlayed.key] : [] });
      return;
    }

    if (newOwn) {
      if (newOwn.by === 'me') io_.card = ''; // what they write next is a new line, even with the same words
      const seat = newOwn.by === 'tide' ? otherSeat(s.me) : s.me;
      if (newOwn.by === 'tide' && bothOpen) {
        dispatch({ t: 'absorb', key: newOwn.key, view: s.view, n: s.commitNo, events: newOwn.events });
        sayLines(newOwn.events.map(s.describe));
      } else {
        const batch: Batch<S, E> = {
          key: newOwn.key, n: s.commitNo, seat, by: newOwn.by === 'tide' ? 'tide' : s.seats[s.me].who, mine: newOwn.by !== 'tide',
          ...(newOwn.by === 'auto' ? { auto: true } : {}), events: newOwn.events, lines: newOwn.events.map(s.describe), after: s.view,
          ...(newOwn.by === 'me' && io_.gate && s.busy ? { gated: true } : {}),
        };
        dispatch({ t: 'enqueue', keys: [newOwn.key], batches: [batch], pace: 'live', now: Date.now() });
      }
      remember();
      return;
    }
    if (io_.committing) return; // the answer to my own move sorts out the rest

    if (newRun) {
      if (io_.fetching === newRun.key) return;
      if (s.commitNo <= st.lastQueuedN) {
        io_.epoch += 1;
        io_.fetching = null;
        dispatch({ t: 'known', keys: [newRun.key], unseen: true });
      } else if (bothOpen || (idle && newRun.events.length === 0)) {
        dispatch({ t: 'absorb', key: newRun.key, view: s.view, n: s.commitNo, events: newRun.events });
        showNote(newRun);
        sayLines(newRun.lines);
      } else if (s.commitNo === st.lastQueuedN + 1 && !st.unseen && !newRun.truncated) {
        io_.epoch += 1;
        io_.fetching = null;
        const batch: Batch<S, E> = {
          key: newRun.key, n: s.commitNo, seat: newRun.seat, by: newRun.by, mine: false, events: newRun.events, lines: newRun.lines,
          ...(newRun.note ? { note: newRun.note } : {}), after: s.view,
        };
        dispatch({ t: 'enqueue', keys: [newRun.key], batches: [batch], pace: newRun.live ? 'live' : 'catchup', now: Date.now() });
      } else {
        void fetchRun(newRun, false);
        return; // `toMove` before the run stays remembered until it has been dealt with
      }
      remember();
      return;
    }

    if (idle && !s.busy && !io_.fetching) {
      if (!inPlace) {
        resync(true);
        if (io_.sound) {
          sfx.play('whoosh');
          haptics.light();
          io_.sound = '';
        }
      } else if (st.shown.view !== s.view || st.lastQueuedN !== s.commitNo) {
        resync(false);
      } else if (st.unseen) {
        if (!isSolo(s.mode)) s.markSeen();
        dispatch({ t: 'seen' });
      }
    }
    remember();

    function remember(): void {
      io_.toMove = s.toMove;
      io_.myTurn = s.myTurn;
    }
    function sayLines(lines: string[]): void {
      if (lines.length) caption(lines.join(' '), 'say', SAY_MS);
      log(lines);
    }
  }, [session, st, idle, inPlace, readable, newOwn, newRun, fetchRun, showNote, caption, log]);

  useEffect(() => {
    const io_ = io.current;
    io_.alive = true;
    return () => {
      io_.alive = false;
      io_.epoch += 1;
      io_.fetching = null;
      ref.current.session.sendGhost(null);
    };
  }, []);

  // ---- the clock of the queue ----------------------------------------------------------------------------------

  const tick = useCallback(() => dispatch({ t: 'tick', now: Date.now(), timing: ref.current.timing }), []);
  useLayoutEffect(() => {
    const at = nextDeadline(st, timing);
    if (at === null) return;
    const wait = at - Date.now();
    if (wait <= 0) {
      tick();
      return;
    }
    const timer = setTimeout(tick, wait + 1);
    return () => clearTimeout(timer);
  }, [st, timing, tick]);
  useEffect(() => {
    // timers stall while the phone is locked: whatever is overdue ends at once on return
    const back = (): void => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [tick]);

  // sound and the live region, once per batch
  const playing = st.playing;
  const long = st.run !== null && st.run.total > 4;
  const preface = st.run?.preface === true;
  useEffect(() => {
    if (!playing) return;
    if (!playing.mine && !layout?.ownSounds) sfx.play('slide', { volume: 0.6 });
    if (playing.note) io.current.card = playing.note;
    if (st.run?.replay) return;
    if (playing.auto && !playing.mine && playing.seat === ref.current.session.me) {
      caption(MESSAGES.forced, 'notice');
      log([MESSAGES.forced]);
    }
    if (!long) log(playing.lines);
    else if (st.run?.step === 1) log([[...playing.lines, ...st.queue.flatMap((b) => b.lines)].join(' ')]);
    // the lines of a batch never change: once per batch is the point
  }, [playing?.key, st.run?.replay]);

  // ---- marks and Replay after opening a match nobody moved in ----------------------------------------------------

  useEffect(() => {
    if (io.current.marked || !idle || st.lastPlayedN >= 0 || (st.lastEvents && !io.current.jumped) || session.commitNo === 0 || !inPlace) return;
    io.current.marked = true;
    const s = session;
    const myId = s.seats[s.me].who;
    void s.history().then(
      async (all) => {
        const last = all[all.length - 1];
        if (!last || !io.current.alive) return;
        const theirs = planCatchUp(unseenRecords(all, myId, { events: [], truncated: true })).play;
        let run: { base: Shown<S>; batches: Batch<S, E>[] } | null = null;
        if (theirs.length) {
          const [base, ...after] = await Promise.all([s.stateAt(theirs[0]!.n - 1), ...theirs.map((r) => s.stateAt(r.n))]);
          run = { base: { view: base, n: theirs[0]!.n - 1 }, batches: theirs.map((r, i) => batchOf(r, after[i]!, s)) };
        }
        if (io.current.alive) dispatch({ t: 'marks', n: s.commitNo, events: last.events, run });
      },
      () => undefined, // no marks and no Replay then; the match itself is fine
    );
  }, [idle, inPlace, session, st.lastPlayedN, st.lastEvents]);

  // ---- phase -----------------------------------------------------------------------------------------------------

  const replaying = st.run?.replay === true;
  const phase: PlayPhase =
    !readable || !st.shown ? 'loading'
    : session.phase === 'shelved' ? 'shelved'
    : st.run ? 'catchup'
    : session.phase === 'over' && idle && !newOwn && !newRun ? 'over'
    : session.phase === 'active' && session.myTurn && idle && !newOwn && !newRun && inPlace ? 'play'
    : 'waiting';
  const interactive = phase === 'play' && st.hold !== 'committing' && !session.busy;
  const nowInteractive = useRef(interactive);
  useLayoutEffect(() => {
    nowInteractive.current = interactive;
  });
  const settled = phase === 'over' && !session.busy;
  const sawFinal = settled && st.lastPlayedN >= 0 && st.lastPlayedN >= session.commitNo && !(session.outcome?.kind === 'win' && session.outcome.reason === 'called');

  // the turn arrives
  const before = useRef<PlayPhase>('loading');
  useEffect(() => {
    if (phase === 'play' && before.current !== 'play' && before.current !== 'loading') {
      log([STATUS.mine]);
      if (session.mode === 'partner' && session.partnerHere) {
        sfx.play('notify', { volume: 0.4 });
        haptics.light();
      }
    }
    if (phase !== before.current && phase !== 'play') dispatch({ t: 'uncaption', kinds: ['coach'] });
    before.current = phase;
  }, [phase, log, session.mode, session.partnerHere]);

  // ---- proposing and committing ----------------------------------------------------------------------------------

  const legalKeys = useMemo(() => new Set(session.legal.map((m) => moveKey(def.game, m))), [session.legal, def.game]);
  const keysRef = useRef(legalKeys);
  keysRef.current = legalKeys;

  const reveals = useCallback((m: M): boolean => {
    const { def: d, st: q } = ref.current;
    try {
      return q.shown !== null && (d.game.reveals?.(q.shown.view, m) ?? false);
    } catch {
      return false; // a half-built move has nothing to show yet
    }
  }, []);
  const policyFor = useCallback(
    (m: M): ConfirmPolicy => {
      const { def: d, session: s, comfort: c } = ref.current;
      return confirmPolicy({
        live: isSolo(s.mode) || s.partnerHere, cellPx: d.layout?.cellPx, reveals: reveals(m), multiStep: d.layout?.multiStep === true, comfort: c,
      });
    },
    [reveals],
  );

  const why = useCallback(
    (line: string) => {
      const showing = ref.current.st.caption;
      if (showing?.kind === 'why' && showing.text === line && Date.now() - showing.at < 1000) return;
      caption(line, 'why');
      haptics.light();
      sfx.play('tap', { pitch: 0.8 });
      log([line]);
    },
    [caption, log],
  );
  const say = useCallback(
    (line: string) => {
      const showing = ref.current.st.caption;
      if (showing?.kind === 'say' && showing.text === line && Date.now() - showing.at < 1000) return;
      caption(line, 'say', SAY_MS);
      log([line]);
    },
    [caption, log],
  );
  const cancel = useCallback(() => {
    ref.current.session.sendGhost(null);
    dispatch({ t: 'cancel' });
  }, []);

  const stillLegal = useCallback((m: M) => ref.current.def.layout?.multiStep === true || keysRef.current.has(moveKey(ref.current.def.game, m)), []);

  const commit = useCallback(
    async (move: M, how: { note?: string; bar?: boolean; policy: ConfirmPolicy; held?: boolean }) => {
      const io_ = io.current;
      if (io_.committing) return;
      const { def: d, session: s } = ref.current;
      const shows = reveals(move);
      const view = s.view;
      io_.committing = true;
      io_.gate = shows && !isSolo(s.mode);
      setHint(null);
      setRevealed(false);
      dispatch({ t: 'commit' });
      setSending({ bar: how.bar === true, slow: false });
      const slow = setTimeout(() => setSending((x) => (x ? { ...x, slow: true } : x)), SLOW_MS);
      const at = Date.now();
      setMine({ at, chip: how.policy === 'instant-undo', both: s.toMove === 'both', from: s.commitNo });
      const r = await s.play(move, how.note ? { note: how.note } : undefined).catch(() => null);
      clearTimeout(slow);
      if (!r?.ok) {
        io_.quietUntil = Date.now() + 500;
        await new Promise((resolve) => setTimeout(resolve, 0)); // let the rolled-back session reach the screen first
      }
      io_.committing = false;
      io_.gate = false;
      if (!io_.alive) return;
      setSending(null);
      const latest = ref.current.session;
      if (r?.ok) {
        dispatch({ t: 'committed', n: r.commitNo });
        setMine((m) => m && { ...m, n: r.commitNo });
        haptics.light();
        if (!d.layout?.ownSounds) sfx.play('place');
        if (how.held) {
          caption(CAPTIONS.backOnline, 'notice');
          log([CAPTIONS.backOnline]);
        }
        if (shows) {
          setRevealed(true);
          setTimeout(() => io_.alive && setRevealed(false), REVEALED_MS);
        }
        if (ref.current.hints && !io_.told && s.mode === 'partner' && !s.partnerHere && !how.held && !r.finished) {
          io_.told = true;
          caption(COACH.sent[0], 'say', SAY_MS);
        }
        return;
      }
      setMine(null);
      if (r?.reason === 'busy') {
        dispatch({ t: 'committed', n: latest.commitNo });
        return;
      }
      if (r?.reason === 'offline') {
        const proposal: Proposal<M> = { move, key: moveKey(d.game, move), at: Date.now(), reveals: shows, ...(how.note ? { note: how.note } : {}) };
        dispatch({ t: 'held', view: latest.view, n: latest.commitNo, proposal });
        return;
      }
      dispatch({ t: 'refused', view: latest.view, n: latest.commitNo });
      const reason = r && r.reason !== 'stale' ? d.game.explainIllegal?.(view, move, s.me) : null;
      const line = reason ?? r?.message ?? CAPTIONS.changed;
      caption(line, 'notice');
      log([line]);
    },
    [caption, log, reveals],
  );

  const propose = useCallback(
    (move: M, opts: ProposeOptions = {}) => {
      const io_ = io.current;
      const { def: d, session: s, st: q } = ref.current;
      if (!nowInteractive.current) {
        if (io_.committing || q.run || q.playing || q.queue.length || s.phase !== 'active' || s.myTurn) return;
        const away = s.seats[otherSeat(s.me)];
        const line = notYourTurn({ taps: io_.taps++, name: away.name, tide: s.toMove !== s.me && away.who === 'tide', canReplay: q.lastRun !== null });
        why(line);
        return;
      }
      nudge();
      const key = moveKey(d.game, move);
      if (!d.layout?.multiStep && !keysRef.current.has(key)) {
        why(d.game.explainIllegal?.(q.shown!.view, move, s.me) ?? CAPTIONS.illegal);
        return;
      }
      const policy = policyFor(move);
      const note = opts.note ?? q.proposed?.note; // a written postcard survives a change of mind
      if (opts.direct || policy === 'instant' || policy === 'instant-undo') {
        s.sendGhost(null);
        void commit(move, { note, policy });
        return;
      }
      const again = q.proposed?.key === key && opts.note === undefined;
      const repeats = !d.layout?.multiStep || opts.repeat === 'commit';
      if (again && policy === 'preview' && repeats && ref.current.comfort.confirm !== 'always' && q.hold === 'none') {
        if (Date.now() - q.proposed!.at < DOUBLE_TAP_MS) return;
        s.sendGhost(null);
        void commit(move, { note, policy });
        return;
      }
      setHint(null);
      s.sendGhost(move);
      const shows = policy === 'explicit';
      dispatch({ t: 'propose', move, key, reveals: shows, now: Date.now(), ...(note ? { note } : {}) });
      if (shows && ref.current.hints) caption(COACH.explicit[0], 'coach', null);
      if (!q.proposed) log([`${STATUS.proposal} ${labelOf(d, q.shown!.view, s.me) ?? (d.layout?.multiStep ? ACTIONS.endTurn : ACTIONS.play)} or ${ACTIONS.undo}.`]);
    },
    [commit, policyFor, why, log],
  );
  const playProposed = useCallback(() => {
    const p = ref.current.st.proposed;
    if (!p || !nowInteractive.current) return;
    ref.current.session.sendGhost(null);
    void commit(p.move, { note: p.note, bar: true, policy: p.reveals ? 'explicit' : 'preview' });
  }, [commit]);

  // a held move goes out by itself when the connection returns, if the table is as it was
  useEffect(() => {
    const io_ = io.current;
    const returned = session.online && !io_.online;
    if (st.hold !== 'offline') {
      io_.online = session.online;
      return;
    }
    const p = st.proposed;
    if (session.commitNo !== st.heldAt || !session.myTurn) {
      io_.online = session.online;
      if (p && session.myTurn && stillLegal(p.move)) dispatch({ t: 'release' });
      else if (!newOwn) {
        dispatch({ t: 'cancel' });
        caption(CAPTIONS.changed, 'notice');
        log([CAPTIONS.changed]);
      }
      return;
    }
    if (!session.online) io_.online = false;
    if (!returned || !interactive || !p) return;
    io_.online = true;
    void commit(p.move, { note: p.note, policy: 'instant', held: true });
  }, [session.online, session.commitNo, session.myTurn, st.hold, st.heldAt, st.proposed, interactive, newOwn, commit, stillLegal, caption, log]);

  // a preview that no longer fits the table goes away by itself, and so does one whose turn is over
  const turnOver = readable && session.phase !== 'shelved' && !session.myTurn;
  useEffect(() => {
    if (st.proposed && st.hold === 'none' && (turnOver || (phase === 'play' && !stillLegal(st.proposed.move)))) cancel();
  }, [st.proposed, st.hold, phase, turnOver, legalKeys, stillLegal, cancel]);

  // ---- undo ------------------------------------------------------------------------------------------------------

  const undo = useCallback(async () => {
    const s = ref.current.session;
    io.current.sound = 'undo';
    const done = await s.undo().catch(() => false);
    if (!io.current.alive) return;
    const line = done
      ? isSolo(s.mode) ? CAPTIONS.takenBackSolo : CAPTIONS.takenBack
      : fill(CAPTIONS.undoTooLate, { name: s.seats[otherSeat(s.me)].name });
    if (done) setMine(null);
    else io.current.sound = '';
    // core has its own sentence for a lost connection; do not talk over it
    if (!done && !ref.current.session.online) return;
    caption(line, 'notice');
    log([line]);
  }, [caption, log]);

  // a take-back that was granted: the board steps back by itself on both phones, the words come from here
  const asked = useRef<'me' | 'them' | null>(null);
  useEffect(() => {
    const by = session.asking?.kind === 'takeback' ? (session.asking.mine ? 'me' : 'them') : null;
    const was = asked.current;
    asked.current = by;
    if (by || !was || session.phase !== 'active' || session.catchUp || inPlace || session.myTurn !== (was === 'me')) return;
    sfx.play('whoosh');
    haptics.light();
    if (session.notice) return; // core has already said it
    const line = fill(was === 'me' ? CAPTIONS.granted : CAPTIONS.gaveBack, { name: names[other] });
    caption(line, 'notice');
    log([line]);
  }, [session, inPlace, names, other, caption, log]);

  // ---- hints -----------------------------------------------------------------------------------------------------

  const { bot } = o;
  const canHint = session.mode === 'solo' && interactive && bot?.hint !== undefined;
  const askHint = useMemo(() => {
    if (!canHint) return null;
    return () => {
      const { session: s, st: q, bot: b, def: d } = ref.current;
      if (!b?.hint || !q.shown) return;
      const { n } = q.shown;
      const lines = d.bot?.lines?.hint;
      b.hint(q.shown.view, s.me).then(
        (move) => {
          if (!io.current.alive || ref.current.st.shown?.n !== n || !nowInteractive.current) return;
          if (move === null) {
            caption(CAPTIONS.noHint, 'say', SAY_MS);
            return;
          }
          setHint({ move, n });
          const line = lines?.length ? lines[n % lines.length]! : TIDE_HINT;
          caption(line, 'say', SAY_MS);
          log([line]);
        },
        (err: unknown) => {
          // an answer that comes after I moved, undid or left is nobody's business any more
          const late = !io.current.alive || ref.current.st.shown?.n !== n || !nowInteractive.current;
          if (!late && (err as Error | null)?.name !== 'BotCancelled') caption(CAPTIONS.noHint, 'say', SAY_MS);
        },
      );
    };
  }, [canHint, caption, log]);
  useEffect(() => {
    bot?.setPace?.(comfort.speed === 'off' ? 0 : 1 / comfort.speed);
  }, [bot, comfort.speed]);

  // the learner's line, when I hesitate
  const hesitating = hints && interactive && !st.proposed && !st.caption;
  const position = st.shown?.n ?? 0;
  useEffect(() => {
    const io_ = io.current;
    if (!hesitating || io_.coached >= COACH_MAX || io_.coachedAt === position) return;
    const timer = setTimeout(() => {
      const { def: d, st: q, session: s } = ref.current;
      if (!q.shown) return;
      io_.coached += 1;
      io_.coachedAt = position;
      const general =
        s.mode === 'solo' && position === 0 && bot?.hint ? COACH.practice
        : d.layout?.multiStep ? COACH.multiStep
        : s.partnerHere ? COACH.live
        : d.game.viewFor && position < 2 ? COACH.hidden
        : COACH.tap;
      const line = d.coach?.(q.shown.view, s.me) ?? general[position % general.length]!;
      caption(line, 'coach', null);
      log([line]);
    }, HESITATE_MS);
    return () => clearTimeout(timer);
  }, [hesitating, position, bot, caption, log]);

  // ---- the bar ---------------------------------------------------------------------------------------------------

  const shownView = st.shown?.view;
  const custom = shownView === undefined ? undefined : labelOf(def, shownView, me);
  const words = useMemo(
    () => resultHeadline({
      matchId: session.matchId, mode: session.mode, outcome: session.outcome, calledOff: session.calledOff, names, scores: session.scores, tideSeat,
      botLevel: session.botLevel,
    }),
    [session.matchId, session.mode, session.outcome, session.calledOff, session.scores, session.botLevel, names, tideSeat],
  );
  const bar: BarInput = {
    phase: phase === 'catchup' ? 'waiting' : phase, mode: session.mode, hold: st.hold, toMove: session.toMove, me, commitNo: session.commitNo,
    mineIn: onlyMineIn(mine, session.commitNo, session.myTurn), tideSeat, botLevel: session.botLevel, lines: def.bot?.lines, otherName: session.mode === 'team' ? (partner?.name ?? 'Your partner') : names[other],
    partnerHere: session.partnerHere, resultShort: words.short,
    proposal: !st.proposed || st.hold !== 'none' ? 'none' : st.proposed.reveals ? 'explicit' : 'preview', layout, customLabel: custom,
    canUndo: session.canUndo, asking: session.asking !== null, chip: mine?.chip === true, revealed, sending: sending?.bar === true, slow: sending?.slow === true,
  };
  const first = barPrimary(bar);
  const second = barSecondary(bar);
  const primary: BarAction | null = first && {
    label: first.label, ...(first.disabled ? { disabled: true } : {}), ...(first.loading ? { loading: true } : {}), ...(first.note ? { note: first.note } : {}),
    onPress: () => {
      if (first.id === 'unshelve') void session.unshelve();
      else if (first.id === 'play' || first.id === 'retry') playProposed();
    },
  };
  const secondary: BarAction | null =
    !second || second.id === 'chip' || phase === 'catchup'
      ? null
      : {
          label: second.label, ...(second.disabled ? { disabled: true } : {}),
          onPress: () => {
            if (second.id === 'cancel') cancel();
            else if (second.id === 'undo') void undo();
            else if (second.id === 'ask') void session.askTakeback().catch(() => undefined);
          },
        };
  const undoChip: UndoChip | null =
    second?.id === 'chip' && mine ? { msLeft: Math.max(0, mine.at + LIVE_UNDO_MS - Date.now()), onPress: () => void undo() } : null;

  // ---- what goes out ---------------------------------------------------------------------------------------------

  const playedKey = playing?.key;
  const onPlayed = useCallback(() => {
    if (playedKey !== undefined) dispatch({ t: 'played', key: playedKey });
  }, [playedKey]);
  const viewProps = useMemo<ViewProps<S, M, E>>(
    () => ({
      session, view: shownView as S, me, legal: interactive ? session.legal : NO_LEGAL, interactive, playing: playing?.events ?? null, onPlayed, propose,
      proposed: st.proposed?.move ?? null, ghost: session.ghost, comfort, hints, why, cancel, phase, names, lastEvents: st.lastEvents, say, policyFor,
      hint: hint && hint.n === st.shown?.n ? hint.move : null,
    }),
    [session, shownView, me, interactive, playing, onPlayed, propose, st.proposed, comfort, hints, why, cancel, phase, names, st.lastEvents, say, policyFor, hint, st.shown],
  );

  const putAwayPostcard = useCallback(() => dispatch({ t: 'putAwayPostcard' }), []);
  const draftNote = useMemo(
    () => (st.proposed && session.mode === 'partner' && !session.partnerHere && st.hold !== 'committing' && TABLE_CAPS.notes
      ? { text: st.proposed.note ?? '', set: (text: string) => dispatch({ t: 'note', note: text.trim() || undefined }) }
      : null),
    [st.proposed, st.hold, session.mode, session.partnerHere],
  );
  const skip = useCallback(() => {
    const s = ref.current.session;
    dispatch({ t: 'skip', view: s.view, n: s.commitNo });
  }, []);
  const canReplay = st.lastRun !== null && idle && st.hold !== 'committing' && (phase === 'play' || phase === 'waiting' || phase === 'over');
  const replay = useCallback(() => {
    if (!ref.current.st.lastRun) {
      caption(CAPTIONS.nothingToReplay, 'say');
      return;
    }
    ref.current.session.sendGhost(null);
    dispatch({ t: 'replay' });
  }, [caption]);

  const step = playing ?? (st.run ? (st.queue[0] ?? null) : null);
  const runLines = preface
    ? [st.earlier === 1 ? CAPTIONS.earlierOne : fill(CAPTIONS.earlier, { n: st.earlier })]
    : (step?.lines ?? (st.lastRun?.batches[st.lastRun.batches.length - 1]?.lines ?? []));
  const waitingFor = phase === 'loading' && readable && session.catchUp ? moverOf(session.catchUp.by).name : null;
  const by = st.run ? moverOf((step ?? st.lastRun?.batches[0])?.by ?? '') : null;
  const shownScores = shownView === undefined || !def.game.scores ? undefined : safeScores(def.game, shownView);

  return {
    viewProps, phase, status: replaying ? '' : barStatus(bar), primary: phase === 'catchup' ? null : primary, secondary, undoChip,
    catchUp: {
      active: st.run !== null, step: Math.max(0, (st.run?.step ?? 1) - 1), total: st.run?.total ?? 0, lines: runLines,
      ...(playing?.note ? { note: playing.note } : {}), earlier: preface ? st.earlier : 0, by, skip, replay, canReplay,
    },
    caption: waitingFor ? { text: fill(CAPTIONS.preparing, { name: waitingFor }), kind: 'notice' } : st.caption && { text: st.caption.text, kind: st.caption.kind },
    askHint, hold: st.hold, logLines,
    postcard: st.postcard && cardOf(st.postcard, moverOf), putAwayPostcard,
    draftNote,
    ...(shownScores ? { scores: shownScores } : {}),
    fades: st.fades, sawFinal, settled,
  };
}

function batchOf<S, M, E extends TableEvent>(r: TurnRecord<M, E>, after: S, s: TableSession<S, M, E>): Batch<S, E> {
  return {
    key: `${s.matchId}#${r.n}`, n: r.n, seat: r.seat, by: r.by, mine: false, events: r.events, lines: r.events.map(s.describe), after,
    ...(r.auto ? { auto: true } : {}), ...(r.note ? { note: r.note } : {}),
  };
}

const cardOf = (p: Postcard, moverOf: (by: string) => Mover): { text: string; by: Mover } => ({ text: p.text, by: moverOf(p.by) });

function labelOf(def: Pick<TableGameDef<any, any, any, any>, 'layout'>, view: unknown, me: Seat): string | undefined {
  const label = def.layout?.primaryLabel;
  return typeof label === 'function' ? label(view, me) : label;
}

function safeScores<S>(game: TableGame<S, any, any, any>, view: S): [number, number] | undefined {
  try {
    return game.scores?.(view);
  } catch {
    return undefined; // a masked view may not have what the sum needs; the bar then shows no numbers
  }
}
