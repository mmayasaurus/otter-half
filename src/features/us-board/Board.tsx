// The board itself: a tall plank where pins can be read, found, picked up and put down (spec 3.1).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, IconButton, OtterAvatar, Skeleton, cx, toast } from '@/core/ui';
import { ArrangeBar } from './ArrangeBar';
import { Banner, BoardFrame, confirmWash, useOffline } from './BoardFrame';
import { BoardItem, type Move } from './BoardItem';
import { boardView, newDoodle, requestReveal, useReveal, viewerStack, wiggled } from './boardUi';
import { useBoard, useSettleInbox } from './context';
import { COPY } from './content/copy';
import { attachGestures, type GestureHost } from './gestures';
import { GiftStrip } from './GiftStrip';
import { send } from './inkStore';
import { ItemViewer } from './ItemViewer';
import { colorOf, itemPath, nameOf } from './items';
import { BOARD_W, CROWDED_AT, boardHeight, clampPos, clampWidth, itemHeight, nextTilt } from './layout';
import { TideWave, driftStyle } from './TideWave';
import type { Item, Pt } from './types';
import { UNDO_MS, washedItems } from './wash';

const SEEN_AFTER = 1500;
const LOOK_EVERY = 250;
const MAX_CANVASES = 12;
const UNTIE_MS = 620;
const VIEWER = /^\/(note|doodle|photo|sticker)\/([^/]+)$/;

type Local = { x?: number; y?: number; w?: number; rot?: number; sent: boolean };
interface Tide {
  key: string;
  back: boolean;
  pins: Item[];
  from: number;
}
interface Elsewhere {
  count: number;
  up: boolean;
  id: string;
}

export function Board(): ReactElement {
  const nav = useNav();
  const board = useBoard();
  const { me, partner, partnerName, loading, items, byId, onBoard, washes, partnerAt, fresh, wrapped, see, store } = board;
  const still = useReducedMotion();
  const { syncing } = useConnection();
  const offline = useOffline();
  const reveal = useReveal();

  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 360 : window.innerWidth));
  const [win, setWin] = useState({ top: boardView.scrollTop, height: boardView.height });
  const [local, setLocal] = useState<ReadonlyMap<string, Local>>(new Map());
  const [selected, setSelected] = useState<string | null>(null);
  const [lifted, setLifted] = useState<string | null>(null);
  const [grown, setGrown] = useState(0);
  const [moves, setMoves] = useState<ReadonlyMap<string, Move>>(new Map());
  const [untying, setUntying] = useState<string | null>(null);
  const [tide, setTide] = useState<Tide | null>(null);
  const [elsewhere, setElsewhere] = useState<Elsewhere | null>(null);
  const [peek, setPeek] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [covered, setCovered] = useState(false);
  const [crowdedOk, setCrowdedOk] = useState(false);
  const scale = width / BOARD_W;

  useSettleInbox(true, null);

  // ── geometry ───────────────────────────────────────────────────────────────────────────────────────────
  const pins = useMemo(
    () =>
      onBoard.map((item) => {
        const mine = local.get(item.id);
        if (!mine) return item;
        const { sent: _sent, ...change } = mine;
        return { ...item, ...change };
      }),
    [onBoard, local],
  );
  const height = Math.max(boardHeight(pins), grown);
  const ranks = useMemo(() => new Map([...pins].sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : 1)).map((p, i) => [p.id, i + 1])), [pins]);
  const near = useMemo(() => {
    const mid = win.top + win.height / 2;
    const reach = win.height * 2;
    return new Set(
      pins
        .filter((p) => p.kind === 'doodle')
        .map((p) => ({ id: p.id, off: Math.abs(p.y * scale - mid) - (itemHeight(p) * scale) / 2 }))
        .filter((p) => p.off < reach)
        .sort((a, b) => a.off - b.off)
        .slice(0, MAX_CANVASES)
        .map((p) => p.id),
    );
  }, [pins, win, scale]);

  const live = useRef({ pins, height, selected, scale, fresh, wrapped, see, moves, covered, viewing: false });
  Object.assign(live.current, { pins, height, selected, scale, fresh, wrapped, see, moves });
  const pinOf = useCallback((id: string) => live.current.pins.find((p) => p.id === id), []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const measure = (): void => {
      setWidth(el.clientWidth);
      setWin({ top: el.scrollTop, height: el.clientHeight });
      Object.assign(boardView, { scrollTop: el.scrollTop, height: el.clientHeight, scale: el.clientWidth / BOARD_W });
    };
    el.scrollTop = boardView.scrollTop;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const onScroll = (): void => {
    const el = scroller.current;
    if (!el) return;
    boardView.scrollTop = el.scrollTop;
    if (Math.abs(el.scrollTop - win.top) > win.height / 4) setWin({ top: el.scrollTop, height: el.clientHeight });
  };
  const scrollTo = useCallback(
    (item: Item) => {
      const el = scroller.current;
      if (!el) return;
      const top = Math.max(0, item.y * live.current.scale - el.clientHeight * 0.42);
      el.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
    },
    [still],
  );

  // ── small movements ────────────────────────────────────────────────────────────────────────────────────
  const play = useCallback((id: string, move: Move) => {
    setMoves((m) => {
      const next = new Map(m);
      if (move && !still) next.set(id, move);
      else next.delete(id);
      return next;
    });
  }, [still]);
  const onMoved = useCallback((id: string) => play(id, null), [play]);

  // ── local changes on their way out ─────────────────────────────────────────────────────────────────────
  const change = useCallback((id: string, patch: Omit<Local, 'sent'>, sent: boolean) => {
    setLocal((m) => new Map(m).set(id, { ...m.get(id), ...patch, sent }));
  }, []);
  const forget = useCallback((id: string) => {
    setLocal((m) => {
      if (!m.has(id)) return m;
      const next = new Map(m);
      next.delete(id);
      return next;
    });
  }, []);
  // A sent change is dropped as soon as the document says the same; until then the partner's edits wait.
  useEffect(() => {
    for (const [id, l] of local) {
      const doc = byId.get(id);
      if (!doc || (l.sent && (l.x ?? doc.x) === doc.x && (l.y ?? doc.y) === doc.y && (l.w ?? doc.w) === doc.w && (l.rot ?? doc.rot) === doc.rot)) forget(id);
    }
  }, [byId, local, forget]);

  const localRef = useRef(local);
  localRef.current = local;
  const nudgeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flushNudges = useCallback(() => {
    clearTimeout(nudgeTimer.current);
    for (const [id, l] of localRef.current) {
      const item = pinOf(id);
      if (l.sent || !item) continue;
      const { sent: _sent, ...patch } = l;
      change(id, {}, true);
      store.arrange(item, patch).catch(() => forget(id));
    }
  }, [change, forget, pinOf, store]);
  useEffect(() => () => flushNudges(), [flushNudges]);

  const adjust = useCallback(
    (make: (item: Item) => Omit<Local, 'sent'>) => {
      const item = live.current.selected ? pinOf(live.current.selected) : undefined;
      if (!item) return;
      change(item.id, make(item), false);
      haptics.tap();
      clearTimeout(nudgeTimer.current);
      nudgeTimer.current = setTimeout(flushNudges, 400);
    },
    [change, flushNudges, pinOf],
  );
  const nudge = useCallback((dx: number, dy: number) => {
    adjust((i) => clampPos({ x: Math.round(i.x + dx), y: Math.round(i.y + dy) }, live.current.height));
    const el = scroller.current;
    const item = live.current.selected ? pinOf(live.current.selected) : undefined;
    if (el && item && dy !== 0) {
      const y = (item.y + dy) * live.current.scale;
      if (y < el.scrollTop + 60 || y > el.scrollTop + el.clientHeight - 170) el.scrollTo({ top: y - el.clientHeight * 0.4 });
    }
  }, [adjust, pinOf]);
  const deselect = useCallback(() => {
    flushNudges();
    setSelected(null);
  }, [flushNudges]);
  const unpin = useCallback((id: string) => {
    const item = byId.get(id);
    setSelected(null);
    forget(id);
    if (item) store.unpin(item);
  }, [byId, forget, store]);

  // ── picking up, putting down ───────────────────────────────────────────────────────────────────────────
  const hands = useRef<Omit<GestureHost, 'scroller'> | null>(null);
  hands.current = {
    item: pinOf,
    selected: () => live.current.selected,
    height: () => live.current.height,
    grow: (h) => {
      live.current.height = h;
      setGrown(h);
    },
    onLift: (id) => {
      flushNudges();
      setLifted(id);
      setSelected(id);
      haptics.tap();
    },
    onDrop: (id, at: Pt | null) => {
      flushSync(() => {
        setLifted(null);
        setGrown(0);
        if (at) change(id, { x: Math.round(at.x), y: Math.round(at.y) }, true);
        play(id, 'settle');
      });
      if (!at) return;
      sfx.play('place', { volume: 0.5 });
      haptics.light();
      store.move(id, at).catch(() => forget(id));
    },
    onResize: (id, w) => change(id, { w }, false),
    onResizeEnd: (id, w) => {
      const item = pinOf(id);
      if (!item) return;
      const clean = Math.round(clampWidth(item.kind, w));
      change(id, { w: clean }, true);
      haptics.light();
      store.arrange(item, { w: clean }).catch(() => forget(id));
    },
  };
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const h = <K extends keyof Omit<GestureHost, 'scroller'>>(k: K) => ((...args: unknown[]) => (hands.current?.[k] as (...a: unknown[]) => unknown)(...args)) as GestureHost[K];
    return attachGestures({
      scroller: el, item: h('item'), selected: h('selected'), height: h('height'), grow: h('grow'), onLift: h('onLift'), onDrop: h('onDrop'), onResize: h('onResize'), onResizeEnd: h('onResizeEnd'),
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || document.documentElement.dataset.overlay || (e.target instanceof HTMLElement && e.target.closest('input, textarea'))) return;
      const step: Record<string, () => void> = {
        ArrowLeft: () => nudge(-40, 0), ArrowRight: () => nudge(40, 0), ArrowUp: () => nudge(0, -40), ArrowDown: () => nudge(0, 40),
        '+': () => adjust((i) => ({ w: Math.round(clampWidth(i.kind, i.w * 1.12)) })), '=': () => adjust((i) => ({ w: Math.round(clampWidth(i.kind, i.w * 1.12)) })),
        '-': () => adjust((i) => ({ w: Math.round(clampWidth(i.kind, i.w * 0.88)) })), Delete: () => unpin(selected), Escape: deselect,
      };
      if (!step[e.key]) return;
      e.preventDefault();
      step[e.key]();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, nudge, adjust, unpin, deselect]);
  // The partner unpinned or washed what I had selected.
  useEffect(() => {
    if (selected && !loading && !onBoard.some((i) => i.id === selected)) setSelected(null);
  }, [selected, onBoard, loading]);

  // ── opening ────────────────────────────────────────────────────────────────────────────────────────────
  const routed = VIEWER.exec(nav.path);
  const routedId = routed && viewerStack.path === nav.path ? decodeURIComponent(routed[2]) : null;
  const [closing, setClosing] = useState(false);
  const after = useRef<(() => void) | null>(null);
  const viewed = routedId ? (byId.get(routedId) ?? null) : null;
  const viewerOpen = viewed !== null && !closing;
  live.current.viewing = viewerOpen;
  live.current.covered = covered;
  const lastViewed = useRef<{ id: string; gift: boolean } | null>(null);

  const show = useCallback((item: Item) => {
    viewerStack.path = itemPath(item);
    nav.go(viewerStack.path);
  }, [nav]);
  const openPin = useRef<(id: string) => void>(() => undefined);
  openPin.current = (id) => {
    const item = byId.get(id);
    if (!item || untying) return;
    flushNudges();
    setSelected(null);
    if (!wrapped(item)) {
      lastViewed.current = { id, gift: false };
      return show(item);
    }
    lastViewed.current = { id, gift: true };
    const unwrap = (): void => {
      setUntying(null);
      sfx.play('pop');
      haptics.success();
      see(id);
      show(item);
      celebrate('hearts', { count: 16, power: 0.75 });
    };
    if (still) return unwrap();
    setUntying(id);
    sfx.play('slide', { volume: 0.5 });
    setTimeout(unwrap, UNTIE_MS);
  };
  const onOpen = useCallback((id: string) => openPin.current(id), []);

  const closeViewer = (then?: () => void): void => {
    if (then) after.current = then;
    if (closing) return;
    setClosing(true);
    nav.back();
  };
  useEffect(() => {
    if (nav.path !== '/') return;
    viewerStack.path = '';
    setClosing(false);
    const next = after.current;
    after.current = null;
    const was = lastViewed.current;
    lastViewed.current = null;
    if (next) next();
    else if (was?.gift) requestReveal({ id: was.id, how: 'wiggle' });
  }, [nav.path]);

  // ── showing a pin that another screen asked for ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!reveal) return;
    const item = onBoard.find((i) => i.id === reveal.id);
    if (!item) return;
    requestReveal(null);
    scrollTo(item);
    if (reveal.how === 'drop') {
      play(item.id, 'drop');
      setPeek((n) => n + 1);
    } else if (reveal.how === 'wiggle') setTimeout(() => play(item.id, 'wiggle'), 350);
    else if (reveal.how === 'select') setSelected(item.id);
  }, [reveal, onBoard, scrollTo, play]);
  useEffect(() => {
    if (peek === 0) return;
    const timer = setTimeout(() => setPeek(0), 1300);
    return () => clearTimeout(timer);
  }, [peek]);

  // A pin that lands while the board is open falls in.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (loading) return;
    const before = known.current;
    known.current = new Set(onBoard.map((i) => i.id));
    if (!before) return;
    const landed = onBoard.filter((i) => !before.has(i.id) && i.by !== me.id && i.pinnedAt > now() - 20_000);
    for (const item of landed) play(item.id, 'drop');
    if (landed.length > 0) sfx.play('pop', { volume: 0.6 });
  }, [onBoard, loading, me.id, play]);

  // ── what has been looked at ────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    const since = new Map<string, number>();
    const look = (): void => {
      const el = scroller.current;
      const s = live.current;
      if (!el) return;
      const looking = document.visibilityState === 'visible' && !s.viewing && !s.covered;
      const top = el.scrollTop / s.scale;
      const view = el.clientHeight / s.scale;
      let count = 0;
      let best: { gap: number; up: boolean; id: string } | null = null;
      for (const pin of s.pins) {
        if (!s.fresh(pin)) {
          since.delete(pin.id);
          continue;
        }
        const h = itemHeight(pin);
        const from = pin.y - h / 2;
        const shown = Math.max(0, Math.min(from + h, top + view) - Math.max(from, top)) / Math.min(h, view);
        if (shown < 0.2) {
          count++;
          const up = pin.y < top + view / 2;
          const gap = Math.abs(pin.y - (top + view / 2));
          if (!best || gap < best.gap) best = { gap, up, id: pin.id };
        }
        if (!looking || shown < 0.6) {
          since.delete(pin.id);
          continue;
        }
        if (wiggled.get(pin.id) !== pin.freshAt && !s.moves.has(pin.id)) {
          wiggled.set(pin.id, pin.freshAt);
          play(pin.id, 'wiggle');
        }
        if (s.wrapped(pin)) continue; // a present is seen by opening it
        const start = since.get(pin.id);
        if (start === undefined) since.set(pin.id, performance.now());
        else if (performance.now() - start >= SEEN_AFTER) s.see(pin.id);
      }
      setElsewhere((old) => {
        if (!best) return null;
        return old && old.count === count && old.up === best.up && old.id === best.id ? old : { count, up: best.up, id: best.id };
      });
    };
    const timer = setInterval(look, LOOK_EVERY);
    return () => clearInterval(timer);
  }, [play]);

  // ── the tide ───────────────────────────────────────────────────────────────────────────────────────────
  const [mountedAt] = useState(() => now());
  const [ack, setAck] = useMySetting('us-board.tide', '');
  const tides = useRef(new Map<string, boolean>());
  useEffect(() => {
    if (board.washesLoading || loading) return;
    for (const w of washes) {
      const undone = !!w.undoneAt;
      const before = tides.current.get(w.id);
      const outNow = before === undefined && !undone && w.at > mountedAt - 1500;
      const backNow = undone && before === false;
      if (!outNow && !backNow) {
        if (before === undefined) tides.current.set(w.id, undone);
        continue;
      }
      // The pins carry the wash id in the same write; when they are a beat behind, the next render has them.
      const carried = backNow ? onBoard.filter((i) => i.pinnedAt <= w.at) : washedItems(items, w.id);
      if (carried.length === 0) continue;
      tides.current.set(w.id, undone);
      setSelected(null);
      setTide({ key: `${w.id}.${undone}`, back: backNow, pins: carried, from: scroller.current?.scrollTop ?? 0 });
      if (outNow && w.by !== me.id && partner) {
        send(setAck(w.id));
        toast(COPY.washTheirs(partner.name), { key: 'us-board.wash', duration: 8000, action: { label: 'Bring it back', onClick: () => void store.undoWash(w.id) } });
      }
    }
  }, [washes, items, onBoard, board.washesLoading, loading, mountedAt, me.id, partner, setAck, store]);
  const tideDone = useCallback(() => setTide(null), []);
  const lastWash = useMemo(() => [...washes].sort((a, b) => b.at - a.at)[0], [washes]);
  const away = lastWash && partner && lastWash.by === partner.id && !lastWash.undoneAt && lastWash.id !== ack && lastWash.at <= mountedAt - 1500 && washedItems(items, lastWash.id).length > 0 ? lastWash : null;
  const lowTide = lastWash && !lastWash.undoneAt && lastWash.at > now() - UNDO_MS ? lastWash : null;

  // ── render ─────────────────────────────────────────────────────────────────────────────────────────────
  const gifts = useMemo(() => pins.filter(wrapped), [pins, wrapped]);
  const returning = tide?.back ? new Set(tide.pins.map((p) => p.id)) : null;
  // On a phone that has never seen this board, "nothing" may only mean "not here yet".
  const arriving = loading || (syncing && items.length === 0);
  const empty = !arriving && pins.length === 0 && !tide;
  const crowded = pins.length >= CROWDED_AT && !crowdedOk && !selected;

  const card = (pin: Item, extra: { quiet?: boolean; near?: boolean }): ReactElement => (
    <BoardItem
      key={pin.id} item={pin} scale={scale} rank={ranks.get(pin.id) ?? 1} near={extra.near ?? near.has(pin.id)} fresh={!extra.quiet && fresh(pin)} wrapped={wrapped(pin)}
      untying={untying === pin.id} selected={selected === pin.id} lifted={lifted === pin.id} move={moves.get(pin.id) ?? null}
      by={nameOf(pin.by, me, partner)} color={colorOf(pin.by, me, partner)} drawing={partner && partnerAt === `doodle:${pin.id}` ? partner.name : null}
      still={still} quiet={extra.quiet} onOpen={onOpen} onMoved={onMoved}
    />
  );

  return (
    <BoardFrame mode="board" scroll={false} fab={!selected} onCover={setCovered} addOpen={addOpen} setAddOpen={setAddOpen}>
      {offline && <Banner>{COPY.offlineBoard}</Banner>}
      {away && (
        <Banner action={<IconButton label="Dismiss" size="sm" icon={<X />} onClick={() => send(setAck(away.id))} />}>
          {COPY.washTheirs(partnerName)} ·{' '}
          <button type="button" className="min-h-9 font-bold text-primary underline underline-offset-2" onClick={() => nav.go(`/wash/${away.id}`)}>See what drifted off</button>
        </Banner>
      )}
      {gifts.length > 0 && <GiftStrip gifts={gifts} from={partnerName} untying={untying} still={still} onOpen={onOpen} />}

      <div className="relative min-h-0 flex-1" data-still={still || undefined}>
        <div ref={scroller} onScroll={onScroll} className="usb-planks isolate absolute inset-0 touch-pan-y overflow-y-auto overflow-x-hidden overscroll-contain" data-board>
          <div className="relative overflow-hidden" style={{ height: height * scale }} onClick={(e) => selected && !(e.target instanceof Element && e.target.closest('[data-item]')) && deselect()}>
            <Planks />
            {arriving && pins.length === 0 && [[24, 90], [54, 200], [20, 330]].map(([left, top]) => (
              <Skeleton key={top} className="absolute h-32 w-32 rounded-control" style={{ left: `${left}%`, top }} />
            ))}
            {pins.filter((p) => !returning?.has(p.id)).map((p) => card(p, {}))}
            {tide?.pins.map((p, i) => (
              <div
                key={`${tide.key}.${p.id}`} className={cx('pointer-events-none absolute inset-0', still ? 'usb-fade' : tide.back ? 'usb-return' : 'usb-ghost')}
                style={{ transformOrigin: `${p.x * scale}px ${p.y * scale}px`, ...driftStyle(p.id, (p.y * scale - tide.from) / win.height, i, tide.back), ...(still && !tide.back ? { opacity: 0 } : {}) } as CSSProperties}
                aria-hidden="true"
              >
                {card(p, { quiet: true, near: i < MAX_CANVASES })}
              </div>
            ))}
          </div>
        </div>

        {tide && <TideWave key={tide.key} back={tide.back} still={still} onDone={tideDone} />}
        {peek > 0 && !still && (
          <div key={peek} className="pointer-events-none absolute left-1/2 top-0 z-[250] -ml-10 h-16 w-20 overflow-hidden" aria-hidden="true">
            <div className="usb-peek -scale-y-100"><OtterAvatar look={me.otter} size={80} mood="happy" /></div>
          </div>
        )}
        {empty && <EmptyBoard lowTide={lowTide?.id ?? null} />}

        {elsewhere && !selected && !tide && (
          <button
            type="button" className="usb-fade absolute bottom-5 left-1/2 z-[2] flex min-h-11 -translate-x-1/2 items-center gap-1.5 rounded-pill bg-accent px-4 font-bold text-accent-ink shadow-pop active:scale-95"
            aria-label={`${elsewhere.count} new ${elsewhere.count === 1 ? 'pin' : 'pins'} from ${partnerName}, jump to the next`}
            onClick={() => {
              const pin = pinOf(elsewhere.id);
              if (pin) scrollTo(pin);
            }}
          >
            {elsewhere.count} new {elsewhere.up ? <ChevronUp aria-hidden="true" className="h-5 w-5" /> : <ChevronDown aria-hidden="true" className="h-5 w-5" />}
          </button>
        )}
        {crowded && !elsewhere && (
          <div className="usb-fade absolute bottom-20 right-3 z-[2] flex max-w-[calc(100%-1.5rem)] items-center rounded-pill bg-surface pl-4 pr-1 text-sm shadow-pop">
            <button type="button" className="min-h-11 text-left font-bold text-ink" onClick={() => void confirmWash(onBoard.length).then((yes) => (yes ? store.wash() : undefined))}>{COPY.crowded}</button>
            <IconButton label="Not now" size="sm" icon={<X />} onClick={() => setCrowdedOk(true)} />
          </div>
        )}
        {selected && !lifted && (
          <ArrangeBar
            nudge={nudge} resize={(f) => adjust((i) => ({ w: Math.round(clampWidth(i.kind, i.w * f)) }))} tilt={() => adjust((i) => ({ rot: nextTilt(i.rot) }))}
            toFront={() => { store.toFront(selected); haptics.tap(); }} unpin={() => unpin(selected)} done={deselect}
          />
        )}
      </div>
      <ItemViewer
        item={viewerOpen ? viewed : null} onClose={() => closeViewer()} onLeave={(then) => closeViewer(then)}
        onArrange={(id) => closeViewer(() => requestReveal({ id, how: 'select' }))}
      />
    </BoardFrame>
  );
}

function EmptyBoard({ lowTide }: { lowTide: string | null }): ReactElement {
  const nav = useNav();
  const { me, partner, partnerName, store } = useBoard();
  const doodle = (): void => {
    const id = store.createDoodle();
    if (!id) return;
    newDoodle.set(id);
    nav.go(`/doodle/${id}/draw`);
  };
  return (
    <div className="pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center gap-3 px-6 pb-16 text-center">
      <button type="button" aria-label="Write the first note" onClick={() => nav.go('/note/new')} className="usb-float pointer-events-auto relative mb-4">
        <OtterAvatar look={me.otter} size={132} mood="happy" />
        <span className="absolute -bottom-6 left-1/2 block h-[3.25rem] w-[3.25rem] -translate-x-1/2 -rotate-6" aria-hidden="true">
          <span className="usb-card usb-note block bg-accent-soft text-accent" />
        </span>
      </button>
      <h2 className="font-display text-2xl font-semibold text-ink">{lowTide ? 'Fresh as low tide' : 'A clean board'}</h2>
      <p className="max-w-72 text-ink-2">{partner ? COPY.emptyBody(partnerName) : `Pin a note, a doodle or a photo. ${COPY.unpaired}`}</p>
      <div className="pointer-events-auto flex flex-wrap justify-center gap-2.5 pt-1">
        <Button onClick={() => nav.go('/note/new')}>Pin a note</Button>
        <Button variant="secondary" onClick={doodle}>Doodle something</Button>
      </div>
      {lowTide && (
        <button type="button" className="pointer-events-auto min-h-11 font-bold text-primary underline underline-offset-4" onClick={() => nav.go(`/wash/${lowTide}`)}>See what drifted off</button>
      )}
    </div>
  );
}

/** Grain, knots and the two rope loops the plank hangs from. */
export function Planks(): ReactElement {
  return (
    <svg className="usb-grain pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <pattern id="usb-grain" width="390" height="264" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
            <path d="M-10 24 C60 18 120 34 200 26 S340 20 400 28" />
            <path d="M20 52 C90 46 130 58 180 52 M236 60 C290 54 330 64 380 58" />
            <path d="M-10 88 C50 96 90 78 150 86 S300 98 400 86" />
            <path d="M284 34 c14 -9 34 -6 36 6 s-24 16 -37 8 s-10 -9 1 -14 M292 38 c8 -5 20 -3 21 3 s-14 9 -21 4 s-6 -5 0 -7" />
            <path d="M-10 160 C70 152 150 170 230 160 S350 152 400 160" />
            <path d="M40 190 C80 184 130 196 170 190 M250 186 C300 194 340 182 390 188" />
            <path d="M70 214 c12 -8 30 -5 31 5 s-21 14 -32 7 s-9 -8 1 -12 M77 217 c7 -4 17 -2 18 3 s-12 7 -18 3 s-5 -4 0 -6" />
            <path d="M-10 240 C40 246 100 232 180 240 S330 248 400 238" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#usb-grain)" />
      {['12%', '88%'].map((x) => (
        <svg key={x} x={x} y="0" overflow="visible">
          <path d="M-7 -6 C-13 12 -10 26 0 27 C10 26 13 12 7 -6" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
        </svg>
      ))}
    </svg>
  );
}
