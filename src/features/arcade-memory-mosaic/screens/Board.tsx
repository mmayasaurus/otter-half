// The shared table (spec 3.3): documents in, finger moves out, everything animated lives in render/stage.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookImage, Check, Eye, Frame, Maximize, Minus, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { GameCanvas, useThemeColors } from '@/core/gamekit';
import type { GameCanvasHandle } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { db, now, useCollection, useConnection, useDoc } from '@/core/sdk';
import { activity, day, notify, useMySetting } from '@/core/services';
import { Avatar, Button, Card, EmptyState, IconButton, ProgressBar, Screen, Sheet, Switch, confirmDialog, cx, toast } from '@/core/ui';
import { ArcadeShell, Hud, rewardMoment, useComfort, usePartnerComfort, useShellOtter } from '@/kits/arcade-kit';
import { HOW_TO, pieces } from '../content';
import {
  CLOCKS, NOTES, PUZZLES, SEEN, VISITS, addTime, boardOf, countOf, createPuzzle, doneKey, giftKey, markSeen, markVisit, newKey, openGift,
  perSeat, removePuzzle, setHelper, titleOf, useNote, usePuzzle, useSeats, writeDrop, undrawable,
} from '../data';
import type { Puzzle, Seats } from '../data';
import { useAtTable, useLiveBoard, usePartnerAt } from '../live';
import { hiddenByEdges, joinsSince, planFinish, readBoardDocs, resolveBoard } from '../logic/board';
import type { Board as BoardState } from '../logic/board';
import { owedTo } from '../logic/finish';
import { FLUSH_MS, IDLE_MS, clockStep, isActive, isCounting } from '../logic/clock';
import { makeCut } from '../logic/cut';
import { makeTable, scatterOffsets } from '../logic/table';
import { MemoryError, buildSprites } from '../render/sprites';
import type { Sprites } from '../render/sprites';
import { Stage } from '../render/stage';
import type { StageEvents } from '../render/stage';
import { useSettle } from '../settle';
import { FEATURE, RULES_VERSION } from '../types';
import type { ClockDoc, SeenDoc, VisitDoc } from '../types';
import { Parcel } from '../ui/Parcel';
import { Picture } from '../ui/Picture';
import { askToRemove } from '../ui/remove';
import { useSynced } from '../ui/useSynced';
import { Finish } from './Finish';

const TICK_MS = 250;
/** Below this the tool row folds into one button (large text on a small phone). */
const LOW_PLAYFIELD = 240;
type GuidePref = 'auto' | 'on' | 'off';
type Phase = { at: 'cutting'; done: number } | { at: 'ready' } | { at: 'lost' } | { at: 'memory' };
const COMFORT_WORD = { calm: 'Calm', rolling: 'Rolling', choppy: 'Choppy' } as const;

function Notice({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  return <Screen title="Memory Mosaic"><EmptyState icon="🧩" title={title} body={body} action={children} /></Screen>;
}

export function Board({ id }: { id: string }) {
  const nav = useNav();
  const seats = useSeats();
  const { puzzle } = usePuzzle(id);
  const synced = useSynced(PUZZLES, SEEN);
  const { data: seen, loading: seenLoading } = useDoc<SeenDoc>(SEEN, perSeat(id, seats.mySeat));
  // Decided once: writing the marker during the finish must not whisk the picture away.
  const [route, setRoute] = useState<'board' | 'gallery' | null>(null);
  const status = puzzle?.data.status;
  useEffect(() => {
    if (route || !status || seenLoading || (status === 'done' && !synced)) return;
    // The marker exists only after the finish was shown, also for one finished offline that is not marked done yet.
    setRoute(seen ? 'gallery' : 'board');
  }, [route, status, synced, seen, seenLoading]);
  useEffect(() => {
    if (route === 'gallery') nav.go(`/gallery/${id}`, { replace: true });
  }, [route, nav, id]);

  const toLobby = (): void => nav.go('/', { replace: true });
  if (!puzzle) {
    if (!synced) return <Screen title="Memory Mosaic">{null}</Screen>;
    return <Notice title="That mosaic was taken off the table."><Button onClick={toLobby}>Back to the table</Button></Notice>;
  }
  const { v, source, title, stopwatch, seed } = puzzle.data;
  if (v > RULES_VERSION) return <Notice title="Your partner's app is newer" body="Reload to keep puzzling."><Button onClick={() => window.location.reload()}>Reload</Button></Notice>;
  if (v < RULES_VERSION && status === 'active') {
    const recut = async (): Promise<void> => {
      if (!(await confirmDialog({ title: 'Re-cut it fresh?', body: 'Pieces you already joined start over.', confirmLabel: 'Re-cut it' }))) return;
      const n = countOf(puzzle.data) as 12 | 24 | 48 | 96;
      await removePuzzleKeepingPhoto(puzzle, () => createPuzzle({ source, title, stopwatch, count: n, replaces: puzzle.id }, seats), (next) => nav.go(`/p/${next}`, { replace: true }));
    };
    return (
      <Notice title="This mosaic was cut before an update.">
        <Button onClick={() => void recut().catch(() => toast("That didn't work. Try again?", { tone: 'warn' }))}>Re-cut it fresh</Button>
      </Notice>
    );
  }
  if (route !== 'board') return <Screen title="Memory Mosaic">{null}</Screen>;
  return <Tabletop key={seed} puzzle={puzzle} seats={seats} />;
}

/** The new puzzle is created first, so the photo they share is still in use when the old one goes. */
async function removePuzzleKeepingPhoto(old: Puzzle, create: () => Promise<string>, then: (id: string) => void): Promise<void> {
  const id = await create();
  then(id);
  await removePuzzle(old.id);
}

function useBoardState(puzzle: Puzzle) {
  const { cols, rows, ch, seed } = puzzle.data;
  const geometry = useMemo(() => {
    const cut = makeCut({ cols, rows, ch, seed });
    const table = makeTable(cut);
    return { cut, table, scatter: scatterOffsets(cut, table, seed) };
  }, [cols, rows, ch, seed]);
  const coll = boardOf(puzzle.id);
  const { docs } = useCollection(coll);
  const resolve = useCallback((list: ReadonlyArray<{ id: string; data: unknown }>): BoardState => {
    const { links, anchors } = readBoardDocs(geometry.cut, list);
    return resolveBoard(geometry.cut, geometry.scatter, links, anchors);
  }, [geometry]);
  const board = useMemo(() => resolve(docs), [resolve, docs]);
  const fresh = useCallback(() => resolve(db.list(coll)), [resolve, coll]);
  return { ...geometry, board, fresh };
}

function Tabletop({ puzzle, seats }: { puzzle: Puzzle; seats: Seats }) {
  const nav = useNav();
  const { id, data } = puzzle;
  const { mySeat, theirSeat, partner } = seats;
  const { cut, table, scatter, board, fresh } = useBoardState(puzzle);
  const n = cut.n;
  const synced = useSynced(boardOf(id), VISITS);
  const { online } = useConnection();
  const at = usePartnerAt(id);
  const calmMotion = useReducedMotion();
  const otter = useShellOtter();

  const [comfort] = useComfort(FEATURE);
  const theirComfort = usePartnerComfort(FEATURE);
  const [high, setHigh] = useMySetting<boolean>(`${FEATURE}.liftHigh`, false);
  const [guidePref, setGuidePref] = useMySetting<GuidePref>(`${FEATURE}.guide`, 'auto');
  const [showLines, setShowLines] = useMySetting<boolean>(`${FEATURE}.cutLines`, false);

  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>({ at: 'cutting', done: 0 });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(false);
  const [edgesOnly, setEdgesOnly] = useState(false);
  const [lid, setLid] = useState(false);
  const [low, setLow] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [showCard, setShowCard] = useState(false);
  const [unwrapping, setUnwrapping] = useState(false);
  const [awake, setAwake] = useState(true);
  const [bounce, setBounce] = useState(0);

  const gift = data.gift;
  const done = data.status === 'done';
  const secret = !!gift && !done;
  const watching = !!gift && data.by === mySeat && !gift.helper && !done;
  const peeking = comfort !== 'choppy' && !secret;
  const guideOn = peeking && (guidePref === 'on' || (guidePref === 'auto' && comfort === 'calm'));

  const tones = useThemeColors(['bg', 'shell-soft', 'surface-2', 'surface', 'line', 'line-strong', 'shell', 'ink', 'select', 'cove', 'cove-soft']);
  const mine = seats.me.color;
  const theirs = partner?.color ?? tones['line-strong'];
  const colors = useMemo(() => ({
    bg: tones['cove-soft'], water: tones.cove, sand: tones['surface-2'], tray: tones.bg, line: tones.line, rope: tones['shell-soft'], ropeDark: tones['line-strong'],
    glow: tones.select, ink: tones.ink, surface: tones.surface, mine, theirs,
  }), [tones, mine, theirs]);

  // ---- the stage and what it reports
  const handlers = useRef<StageEvents | null>(null);
  const [stage] = useState(() => {
    const call = <K extends keyof StageEvents>(key: K) => ((...args: unknown[]) => (handlers.current?.[key] as ((...a: unknown[]) => unknown) | undefined)?.(...args)) as StageEvents[K];
    return new Stage(cut, table, scatter, mySeat, board, colors, {
      send: call('send'), onDrop: call('onDrop'), onSelect: call('onSelect'), onTouch: call('onTouch'), onLocked: call('onLocked'), onYield: call('onYield'),
      onPartnerJoin: call('onPartnerJoin'), onEdgesDone: call('onEdgesDone'), onHalf: call('onHalf'), onMarker: call('onMarker'), now,
    });
  });
  const send = useLiveBoard(id, (msg) => stage.receive(msg, id));
  const marker = useRef<HTMLDivElement>(null);
  const lastTouch = useRef(performance.now());
  const visitJoins = useRef(0);
  const askedFirst = useRef(false);
  const name = partner?.name ?? 'Your partner';
  useEffect(() => {
    handlers.current = {
      send, now,
      onDrop: (plan) => {
        void writeDrop(id, plan.writes).catch(() => undefined);
        stage.setBoard(fresh());
        if (!plan.joins) return;
        visitJoins.current += plan.joins;
        otter.cheer();
        // Paid once a day whatever I do; asking once per visit is plenty, unless the server was out of reach.
        if (askedFirst.current) return;
        askedFirst.current = true;
        rewardMoment('run.first-of-day', { gameId: FEATURE }).catch(() => {
          askedFirst.current = false;
        });
      },
      onSelect: setSelected,
      onTouch: () => {
        lastTouch.current = performance.now();
        setAwake(true);
      },
      onLocked: () => setBounce((b) => b + 1),
      onYield: () => toast(`${name}'s got that one.`),
      onPartnerJoin: () => undefined,
      onEdgesDone: () => toast('Edges done.', { tone: 'good', key: `${FEATURE}:edges` }),
      onHalf: () => otter.cheer(1400),
      onMarker: (spot) => {
        const el = marker.current;
        if (!el) return;
        el.style.display = spot ? 'block' : 'none';
        if (spot) el.style.transform = `translate(${Math.round(spot.x - 16)}px, ${Math.round(spot.y - 16)}px)`;
      },
    };
  });
  useEffect(() => stage.setBoard(board, !synced), [stage, board, synced]);
  useEffect(() => {
    stage.configure({ comfort, readOnly: watching, paused, calm: calmMotion, high, guide: guideOn ? (comfort === 'calm' ? 0.22 : 0.12) : 0, colors, edgesOnly });
  }, [stage, comfort, watching, paused, calmMotion, high, guideOn, colors, edgesOnly]);
  useEffect(() => () => stage.dispose(), [stage]);

  // ---- cutting
  const { source, crop } = data;
  const picture = JSON.stringify([source, crop]);
  useEffect(() => {
    const stop = new AbortController();
    let built: Sprites | null = null;
    setPhase({ at: 'cutting', done: 0 });
    const [src, box] = JSON.parse(picture) as [typeof source, typeof crop];
    buildSprites({ source: src, crop: box, cut, signal: stop.signal, onProgress: (k) => !stop.signal.aborted && setPhase({ at: 'cutting', done: k }) }).then(
      (sprites) => {
        if (stop.signal.aborted) sprites.release();
        else {
          built = sprites;
          stage.setSprites(sprites);
          setPhase({ at: 'ready' });
        }
      },
      (err: unknown) => {
        if (!stop.signal.aborted) setPhase({ at: err instanceof MemoryError ? 'memory' : 'lost' });
      },
    );
    return () => {
      stop.abort();
      stage.setSprites(null);
      built?.release();
    };
  }, [cut, picture, stage, attempt]);
  const ready = phase.at === 'ready';

  // ---- opening: the parcel, the tumble, and what they joined while I was away
  const opened = useRef(false);
  const unopened = !!gift && gift.to === mySeat && !gift.openedAt && !done;
  useEffect(() => {
    if (!ready || !synced || opened.current) return undefined;
    opened.current = true;
    // Only my own: on the phone that started the mosaic, my partner's notice must stay.
    for (const key of [newKey(id), doneKey(id)]) void Promise.resolve(notify.clear(key, { who: 'me' })).catch(() => undefined);
    const now0 = stage.board;
    if (unopened && gift) {
      openGift(id, gift);
      void Promise.resolve(notify.clear(giftKey(id), { who: 'me' })).catch(() => undefined);
      setUnwrapping(true);
      sfx.play('whoosh');
    }
    if (now0.complete || done) return undefined;
    if (now0.joined === 0 && now0.groups.every((g) => g.t === 0)) stage.tumble();
    const since = db.get<VisitDoc>(VISITS, perSeat(id, mySeat))?.data?.t ?? 0;
    const news = joinsSince(now0, cut, theirSeat, since);
    if (news.count > 0) {
      stage.shine(news.groups);
      toast(`${name} joined ${pieces(news.count)} while you were away.`);
    }
    return undefined;
  }, [ready, synced, stage, unopened, gift, id, done, cut, theirSeat, mySeat, name]);
  // The note travels with the pieces, unseen, so that it can open even when the last one goes in offline.
  const isGift = !!gift;
  useEffect(() => {
    if (isGift) void db.load(NOTES).catch(() => undefined);
  }, [isGift]);
  useEffect(() => {
    if (!unwrapping) return undefined;
    const timer = setTimeout(() => setUnwrapping(false), 700);
    return () => clearTimeout(timer);
  }, [unwrapping]);

  // ---- presence, the pulse of the board, the stopwatch
  useAtTable(id, awake && !paused && !done);
  const clocks = useCollection<ClockDoc>(CLOCKS).docs;
  const [unsaved, setUnsaved] = useState(0);
  const timing = data.stopwatch && !done;
  const running = useRef({ ms: 0, last: performance.now(), flushed: performance.now() });
  const flushClock = useCallback(() => {
    const r = running.current;
    r.flushed = performance.now();
    if (r.ms < 1) return;
    addTime(id, mySeat, r.ms);
    r.ms = 0;
    setUnsaved(0);
  }, [id, mySeat]);
  const live = useRef({ paused, timing, partnerActive: at.active, finishing, complete: board.complete });
  useEffect(() => {
    live.current = { paused, timing, partnerActive: at.active, finishing, complete: board.complete };
  });
  useEffect(() => {
    const beat = setInterval(() => {
      stage.tick();
      const t = performance.now();
      const s = live.current;
      if (stage.held?.kind === 'drag') lastTouch.current = t;
      const here = t - lastTouch.current < IDLE_MS;
      setAwake(here);
      // A piece picked with a tap and then forgotten must not stay locked for the other phone.
      if (!here) stage.letGo(true);
      const r = running.current;
      const dt = t - r.last;
      r.last = t;
      if (!s.timing || s.complete) return;
      const active = isActive({ visible: !document.hidden, paused: s.paused, done: s.finishing, lastTouchMs: lastTouch.current, nowMs: t });
      r.ms += clockStep(isCounting(active, s.partnerActive, mySeat), dt);
      setUnsaved(r.ms);
      if (t - r.flushed >= FLUSH_MS) flushClock();
    }, TICK_MS);
    return () => clearInterval(beat);
  }, [stage, mySeat, flushClock]);
  useEffect(() => {
    if (!paused) return;
    flushClock();
    if (opened.current) markVisit(id, mySeat);
  }, [paused, flushClock, id, mySeat]);
  const clockMs = data.elapsedMs
    ?? clocks.reduce((sum, c) => (c.id === perSeat(id, 0) || c.id === perSeat(id, 1) ? sum + (c.data?.ms ?? 0) : sum), 0) + unsaved;

  // My otter perks up when they sit down.
  const arrived = at.here && ready;
  useEffect(() => {
    if (arrived) otter.cheer(900);
  }, [arrived, otter]);

  // ---- leaving
  const partnerHere = useRef(at.here);
  useEffect(() => {
    partnerHere.current = at.here;
  }, [at.here]);
  useEffect(() => {
    const leave = (): void => {
      flushClock();
      // Only a table that was really looked at counts as a visit; the news keeps until then.
      if (opened.current && db.get(PUZZLES, id)) markVisit(id, mySeat);
    };
    const hidden = (): void => {
      if (!document.hidden) return;
      stage.letGo(true);
      leave();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      leave();
      if (visitJoins.current >= 3 && !partnerHere.current && !live.current.complete && db.get(PUZZLES, id)) {
        void activity.post({ feature: FEATURE, text: 'added a few pieces to a mosaic', icon: '🧩', link: `/f/${FEATURE}/p/${id}`, key: `${FEATURE}:progress:${id}:${day.today()}` }).catch(() => undefined);
      }
    };
  }, [id, mySeat, flushClock, stage]);

  // ---- the finish: joy at once, paperwork when the server is there
  const over = done || board.complete;
  useEffect(() => {
    if (!ready || !over || finishing) return;
    setFinishing(true);
    setLid(false);
    setToolsOpen(false);
    stage.finish(showLines);
    celebrate('confetti');
    sfx.play('win');
    haptics.success();
    otter.cheer(4000);
  }, [ready, over, finishing, stage, showLines, otter]);
  // Personal Shells: each phone claims its own member's, however late it shows this.
  const owed = over ? owedTo(data, data.tally ?? planFinish(board)?.tally ?? [0, 0], mySeat) : undefined;
  const owes = useRef(owed);
  useEffect(() => {
    owes.current = owed;
  });
  useEffect(() => {
    if (!finishing) return undefined;
    const timer = setTimeout(() => {
      setShowCard(true);
      markSeen(id, mySeat, owes.current);
    }, calmMotion ? 200 : 1300);
    return () => clearTimeout(timer);
  }, [finishing, calmMotion, id, mySeat]);
  useSettle({ puzzle, board, seats, partnerHere: at.here, before: flushClock });
  // Finished, but the picture cannot be drawn here: no finish to play, so on to the gallery instead of a dead end.
  const stuck = done && (phase.at === 'lost' || phase.at === 'memory');
  useEffect(() => {
    if (!stuck) return;
    undrawable.add(id);
    if (online) markSeen(id, mySeat, owes.current);
    nav.go(`/gallery/${id}`, { replace: true });
  }, [stuck, online, id, mySeat, nav]);

  // ---- dev hook for the two-phone scenario
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const w = window as unknown as { __mosaic?: unknown };
    w.__mosaic = {
      ready, pieceCenter: (p: number) => stage.clientOf(p), homeCenter: (p: number) => stage.clientOf(p, true),
      joined: () => stage.board.joined, groups: () => stage.board.groups.length, moving: () => stage.view, layout: () => stage.board.groups.map((g) => [g.id, g.pieces.length, g.ox, g.oy]),
    };
    return () => {
      delete w.__mosaic;
    };
  }, [stage, ready]);

  // ---- words
  const tally = data.tally ?? board.tally;
  const joined = done ? n : board.joined;
  const spoken = `Mosaic, ${joined} of ${n} pieces joined. ${seats.me.name} ${tally[mySeat]}${partner ? `, ${partner.name} ${tally[theirSeat]}` : ''}.`;
  const title = titleOf(puzzle, seats);
  const quit = (): void => nav.back();
  const remove = (): void => void askToRemove(puzzle, seats, () => nav.go('/', { replace: true }));

  if (phase.at === 'lost') {
    return (
      <Screen title={title} back={quit}>
        <EmptyState
          icon="🌊" title="This picture has drifted off" body="We can't load it right now. If it was deleted, this mosaic can't be finished."
          action={(
            <div className="flex flex-col gap-2">
              <Button onClick={() => setAttempt((a) => a + 1)}>Try again</Button>
              <Button variant="ghost" onClick={remove}>Take it off the table</Button>
            </div>
          )}
        />
      </Screen>
    );
  }
  if (phase.at === 'memory') {
    return (
      <Screen title={title} back={quit}>
        <EmptyState icon="🧩" title="This phone couldn't cut that many pieces" body="Try it on the other phone, or start one with fewer pieces." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the table</Button>} />
      </Screen>
    );
  }

  const hiddenCount = edgesOnly ? hiddenByEdges(board, new Set()).size : 0;
  const tools = (
    <>
      <ToolToggle icon={Frame} label="Edges" note={edgesOnly ? `${hiddenCount} hidden` : undefined} on={edgesOnly} onChange={setEdgesOnly} />
      {peeking && <ToolToggle icon={Eye} label="Guide" on={guideOn} onChange={(on) => void setGuidePref(on ? 'on' : 'off')} />}
      {peeking && <LidButton open={lid} onOpen={setLid}><Picture picture={source} crop={crop} cover alt="" /></LidButton>}
      <span className="ml-auto flex items-center gap-1">
        <IconButton label="Fit the whole table" icon={Maximize} variant="soft" onClick={() => stage.fit('table')} />
        <IconButton label="Zoom out" icon={Minus} variant="soft" onClick={() => stage.zoom(-1)} />
        <IconButton label="Zoom in" icon={Plus} variant="soft" onClick={() => stage.zoom(1)} />
      </span>
    </>
  );
  const row = 'flex min-h-[3.25rem] flex-none flex-wrap items-center gap-1.5 border-t border-line bg-surface px-2 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]';
  return (
    <ArcadeShell
      gameId={FEATURE} paused={paused} onPausedChange={setPaused} onQuit={quit} howTo={HOW_TO} wakeLock saved
      hud={(
        <Hud
          timerMs={data.stopwatch ? clockMs : undefined}
          objective={(
            <span className="flex items-center gap-2.5">
              <span className="font-display text-lg tabular-nums" data-testid="mosaic-progress">{joined} of {n}</span>
              <span className="flex items-center gap-1 tabular-nums"><Avatar member={seats.me} size={24} decorative />{tally[mySeat]}</span>
              {partner && <span className="flex items-center gap-1 tabular-nums"><Avatar member={partner} size={24} decorative />{tally[theirSeat]}</span>}
              {!online && <span className="size-2.5 flex-none rounded-pill bg-warn" role="img" aria-label="Saved on this phone. It'll catch up." title="Saved on this phone. It'll catch up." />}
            </span>
          )}
        />
      )}
      settings={(
        <div className="flex flex-col gap-3">
          <Switch label="Lift pieces higher" value={high} onChange={(v) => void setHigh(v)} />
          <Switch label="Show cut lines on finished picture" value={showLines} onChange={(v) => void setShowLines(v)} />
          {partner && <p className="flex items-center gap-2 text-ink-2"><Avatar member={partner} size={28} decorative />{partner.name} plays at {COMFORT_WORD[theirComfort]}</p>}
          {gift && gift.to === mySeat && !done && (
            <Switch label={`Let ${name} place pieces too`} value={gift.helper} onChange={(v) => void setHelper(id, v).catch(() => undefined)} />
          )}
          {gift && data.by === mySeat && !done && <MyNote id={id} helper={gift.helper} onStop={() => void setHelper(id, false).catch(() => undefined)} />}
          <Button variant="ghost" icon={Trash2} onClick={remove}>Take this mosaic off the table</Button>
        </div>
      )}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="relative min-h-0 flex-1 overflow-hidden">
          <GameCanvas
            fit="none" className="absolute inset-0" label={spoken}
            onReady={(h: GameCanvasHandle) => stage.attach(h)}
            onResize={(s) => {
              stage.resize(s);
              setLow((was) => s.cssHeight < (was ? LOW_PLAYFIELD + 110 : LOW_PLAYFIELD));
            }}
            update={(dt) => stage.update(dt)} render={(ctx) => stage.render(ctx)}
            input={{ keyboard: false, onDown: (e) => stage.down(e), onMove: (e) => stage.moveTo(e), onUp: (e) => stage.up(e), onCancel: (e) => stage.up(e, true) }}
          />
          <p className="sr-only" aria-live="polite">{spoken}</p>
          <div ref={marker} className="pointer-events-none absolute left-0 top-0" style={{ display: 'none' }} data-testid="partner-hold">
            {partner && (
              <motion.span key={bounce} className="block" initial={false} animate={bounce && !calmMotion ? { y: [0, -9, 0, -4, 0] } : { y: 0 }} transition={{ duration: 0.4 }}>
                <Avatar member={partner} size={32} />
              </motion.span>
            )}
          </div>
          {at.here && partner && !finishing && (
            <span className="pointer-events-none absolute right-2 top-2 flex max-w-[60%] items-center gap-1.5 rounded-pill bg-surface px-2.5 py-1 text-sm font-bold shadow-pop" data-testid="partner-here">
              <span className="size-2.5 flex-none rounded-pill bg-good" aria-hidden="true" /><span className="truncate">{partner.name} is here</span>
            </span>
          )}
          {phase.at === 'cutting' && !finishing && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <Card className="w-full max-w-72"><p className="mb-2 text-center font-bold">Cutting {pieces(n)}…</p><ProgressBar value={phase.done} max={n} label="Cutting the picture" /></Card>
            </div>
          )}
          {unwrapping && gift && <Unwrap wrap={gift.wrap} calm={calmMotion} />}
          {lid && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-scrim p-5" data-testid="mosaic-lid">
              <Card padded="sm" className="flex max-h-full" style={{ width: `min(100%, calc(58vh * ${crop.w / crop.h}))` }}>
                <Picture picture={source} crop={crop} alt="The whole picture, from the lid of the box" className="w-full rounded-control" />
              </Card>
            </div>
          )}
        </div>
        {showCard ? <Finish puzzle={puzzle} seats={seats} tally={tally} elapsedMs={data.stopwatch ? clockMs : undefined} />
          : finishing ? null
            : watching ? <p className={`${row} justify-center text-center font-bold`}>This one's for {name}. You can watch.</p>
              : selected ? (
                <div className={row}>
                  <p className="min-w-0 flex-1 px-2 font-bold">Tap where it should go</p>
                  <Button size="sm" variant="secondary" onClick={() => stage.letGo(true)}>Put down</Button>
                </div>
              ) : low ? <div className={`${row} justify-center`}><Button size="sm" variant="secondary" icon={SlidersHorizontal} onClick={() => setToolsOpen(true)}>Tools</Button></div>
                : <div className={row} role="group" aria-label="Tools">{tools}</div>}
        <Sheet open={toolsOpen && low} onClose={() => setToolsOpen(false)} title="Tools" tone="play"><div className="flex flex-wrap items-center gap-2">{tools}</div></Sheet>
      </div>
    </ArcadeShell>
  );
}

/** Icon over word, always the same width, so switching one on never pushes the row onto a second line. */
function ToolToggle({ icon, label, note, on, onChange }: { icon: LucideIcon; label: string; note?: string; on: boolean; onChange: (on: boolean) => void }) {
  const Icon = on ? Check : icon;
  return (
    <button
      type="button" aria-pressed={on} aria-label={note ? `${label} · ${note}` : label} onClick={() => onChange(!on)}
      className={cx(
        'flex min-h-11 min-w-14 flex-none flex-col items-center justify-center rounded-control border-2 px-1 text-xs font-bold leading-tight transition-transform active:scale-95 motion-reduce:transform-none',
        on ? 'border-tone bg-tone-soft text-ink' : 'border-line-strong bg-surface text-ink-2',
      )}
    >
      <Icon size={18} aria-hidden="true" /><span className="whitespace-nowrap tabular-nums">{note ?? label}</span>
    </button>
  );
}

/** Press and hold for a peek, or tap to leave the lid standing until the next tap. */
function LidButton({ open, onOpen, children }: { open: boolean; onOpen: (open: boolean) => void; children: ReactNode }) {
  const pressed = useRef(0);
  const wasOpen = useRef(false);
  const lift = (at: number): void => {
    if (!pressed.current) return;
    // The events' own times: a busy phone must not turn a tap into a long press.
    const held = at - pressed.current > 350;
    pressed.current = 0;
    if (held || wasOpen.current) onOpen(false);
  };
  return (
    <button
      type="button" aria-label="Look at the lid" aria-pressed={open} data-testid="mosaic-lid-button"
      className="transition-transform active:scale-95 motion-reduce:transform-none relative flex size-11 flex-none touch-none items-center justify-center overflow-hidden rounded-control border-2 border-line-strong"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        pressed.current = e.timeStamp;
        wasOpen.current = open;
        onOpen(true);
      }}
      onPointerUp={(e) => lift(e.timeStamp)} onPointerCancel={(e) => lift(e.timeStamp)} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(!open);
        }
      }}
    >
      {children}
      <BookImage size={16} aria-hidden="true" className="absolute bottom-0 right-0 rounded-tl-control bg-surface p-0.5 text-ink" />
    </button>
  );
}

function MyNote({ id, helper, onStop }: { id: string; helper: boolean; onStop: () => void }) {
  const note = useNote(id);
  return (
    <>
      {helper && <Switch label="I'm helping with this one" value onChange={onStop} />}
      {note && (
        <Card variant="inset" padded="sm">
          <p className="text-sm font-bold text-ink-2">Your note</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{note.text}</p>
        </Card>
      )}
    </>
  );
}

/** The paper tears along the diagonal and slides apart. */
function Unwrap({ wrap, calm }: { wrap: Parameters<typeof Parcel>[0]['wrap']; calm: boolean }) {
  if (calm) return <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.2 }}><Parcel wrap={wrap} /></motion.div>;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" data-testid="mosaic-unwrap" aria-hidden="true">
      {(['polygon(0 0, 100% 0, 0 100%)', 'polygon(100% 0, 100% 100%, 0 100%)'] as const).map((clipPath, i) => (
        <motion.div
          key={clipPath} className="absolute inset-0" style={{ clipPath }} initial={{ x: 0, y: 0, rotate: 0 }}
          animate={i ? { x: '75%', y: '75%', rotate: 9 } : { x: '-75%', y: '-75%', rotate: -9 }} transition={{ duration: 0.55, delay: 0.08, ease: [0.5, 0, 0.8, 0.4] }}
        >
          <Parcel wrap={wrap} />
        </motion.div>
      ))}
    </div>
  );
}
