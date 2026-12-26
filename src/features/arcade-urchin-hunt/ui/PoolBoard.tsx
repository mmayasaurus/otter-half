// The pool on one canvas, shared by every mode. It draws what it is given, compares each new view with the
// last one to find out what to animate, and reports taps and holds as cells. It knows no rules.
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from 'react';
import { GameCanvas, createParticles, useThemeColors, type GameCanvasHandle, type PointerGesture, type Surface } from '@/core/gamekit';
import { haptics, sfx } from '@/core/fx';
import {
  cellAtPoint, drawBoardFrame, drawSandCell, drawWater, fitBoard, particleBudget, playChainPop, shakeOffset, shakeSpec, useCalmEffects,
  type BoardLayout,
} from '@/kits/arcade-board-kit';
import { chebyshev } from '../logic/grid';
import type { BoardSpec } from '../logic/spec';
import type { Who } from '../logic/pool';
import {
  INK_TOKENS, drawBlanket, drawCaught, drawDigit, drawKelp, drawModeMark, drawPaw, drawPing, drawRing, drawSnore, drawUrchin, roundedBox,
} from './art';

export interface BoardView {
  spec: BoardSpec;
  counts: Uint8Array;
  open: Uint8Array;
  /** 0 none, 1 mine, 2 my partner's. */
  kelp: Uint8Array;
  ouch: Uint8Array;
  openedBy?: Uint8Array;
  /** The Hunt: 1 found by me, 2 by the other hunter. */
  found?: Uint8Array;
  /** Where the latest action happened and whose it was: ripples start there. */
  last?: { cell: number; who: Who };
  /** Set once the pool is finished; only then may `hidden` name the sleepers. */
  ending?: 'cleared' | 'washed';
  hidden?: Uint8Array;
}

export interface BoardPerson {
  color: string;
  initial: string;
}

export interface BoardDiff {
  mine: number[];
  theirs: number[];
  ouched: number[];
  planted: number[];
  lifted: number[];
  found: number[];
  who: Who;
}

export interface BoardHandle {
  /** A dip on kelp: the sprig says no. */
  wiggle(cell: number): void;
  /** A number that is still missing its kelp. */
  notYet(cell: number): void;
  /** A number that is about to open its neighbours. */
  nod(cell: number): void;
  /** Pulses cells one after another; returns how long it takes. */
  recap(cells: readonly number[]): number;
  sonar(cell: number): void;
  /** A drop falls from above onto the cell. */
  droplet(cell: number): void;
}

export interface PoolBoardProps {
  view: BoardView;
  /** A new key is a new pool: nothing is animated across it. */
  boardKey: string;
  people: Record<Who, BoardPerson>;
  label: string;
  enabled: boolean;
  holdMs: number;
  slopPx: number;
  guides: boolean;
  /** Icon beside the finger while aiming. */
  mode?: 'dip' | 'kelp';
  onTap: (cell: number) => void;
  onHold: (cell: number) => void;
  onDiff?: (diff: BoardDiff) => void;
  selected?: number | null;
  hint?: { cell: number; because: readonly number[] } | null;
  /** Cells opened while I was away. */
  tint?: ReadonlySet<number> | null;
  ping?: { cell: number; value: number } | null;
  /** The 3×3 the sonar would listen to. */
  footprint?: number | null;
  /** 'hunt': softer single dips, and the other hunter's moves are left to the match kit's own sounds. */
  sounds?: 'pool' | 'hunt';
  handle?: React.Ref<BoardHandle>;
}

const RING_MS = 18;
const FLOOD_CAP_MS = 400;
const LIFT_MS = 150;
const RIM_MS = 620;
const RECAP_MS = 150;

interface Effect {
  kind: 'plant' | 'lift' | 'ouch' | 'wiggle' | 'notYet' | 'nod' | 'paw' | 'found' | 'pulse' | 'sonar' | 'snore' | 'shimmer' | 'drop';
  cell: number;
  at: number;
  ms: number;
  who: Who;
  cells?: readonly number[];
}

const BLANK: BoardDiff = { mine: [], theirs: [], ouched: [], planted: [], lifted: [], found: [], who: 1 };

/** What changed between two views of the same pool. */
export function diffViews(before: BoardView, after: BoardView): BoardDiff | null {
  const d: BoardDiff = { ...BLANK, mine: [], theirs: [], ouched: [], planted: [], lifted: [], found: [], who: after.last?.who ?? 1 };
  for (let c = 0; c < after.open.length; c++) {
    if (after.open[c] && !before.open[c]) ((after.openedBy?.[c] ?? d.who) === 2 ? d.theirs : d.mine).push(c);
    if (after.ouch[c] && !before.ouch[c]) d.ouched.push(c);
    if (after.found?.[c] && !before.found?.[c]) d.found.push(c);
    if (after.kelp[c] && !before.kelp[c]) d.planted.push(c);
    else if (!after.kelp[c] && before.kelp[c]) d.lifted.push(c);
  }
  const any = d.mine.length + d.theirs.length + d.ouched.length + d.planted.length + d.lifted.length + d.found.length;
  return any > 0 ? d : null;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
/** Overshoots a little, then settles at 1. */
function springOut(p: number): number {
  return 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
}

function Board(props: PoolBoardProps) {
  const { view, boardKey, people, label, selected = null, hint = null, tint = null, ping = null, footprint = null, enabled } = props;
  const calm = useCalmEffects();
  const colors = useThemeColors(INK_TOKENS);
  const wrap = useRef<HTMLDivElement>(null);
  const game = useRef<GameCanvasHandle | null>(null);
  const layout = useRef<BoardLayout | null>(null);
  const font = useRef('serif');
  const particles = useMemo(() => createParticles({ max: 90 }), []);

  // Everything the draw loop reads lives in one ref, so a frame never waits for React.
  const now = useRef(props);
  useLayoutEffect(() => {
    now.current = props;
  });
  const look = useRef({ calm, colors });
  useLayoutEffect(() => {
    look.current = { calm, colors };
  }, [calm, colors]);

  const fx = useRef({
    list: [] as Effect[],
    /** When each freshly opened cell drops its sand, and whose it is. */
    reveal: new Map<number, { at: number; who: Who }>(),
    ending: 0,
    shake: 0,
    lastDraw: 0,
  });
  const press = useRef<{ id: number; x: number; y: number; cell: number | null; aiming: boolean; done: boolean; timer: ReturnType<typeof setTimeout> } | null>(null);
  const sounds = useRef<ReturnType<typeof setTimeout>[]>([]);

  const wake = useCallback(() => game.current?.loop.resume(), []);
  const add = useCallback((kind: Effect['kind'], cell: number, ms: number, more?: Partial<Effect>) => {
    fx.current.list.push({ kind, cell, ms, who: 1, at: performance.now(), ...more });
    wake();
  }, [wake]);

  // ---- what changed ------------------------------------------------------------------------------------------
  const before = useRef<{ key: string; view: BoardView } | null>(null);
  useLayoutEffect(() => {
    const old = before.current;
    before.current = { key: boardKey, view };
    wake();
    const state = fx.current;
    if (!old || old.key !== boardKey) {
      state.list = [];
      state.reveal.clear();
      state.ending = 0;
      return;
    }
    if (old.view === view) return;
    const t = performance.now();
    if (view.ending && !old.view.ending) state.ending = t;
    if (!view.ending) state.ending = 0;
    const d = diffViews(old.view, view);
    if (!d) return;
    const opened = d.mine.length + d.theirs.length;
    const hunt = now.current.sounds === 'hunt';
    const mute = hunt && d.who === 2;
    const play: typeof sfx.play = (name, opts) => {
      if (!mute) sfx.play(name, opts);
    };
    const loud = d.who === 1 ? 1 : 0.55;

    if (opened > 0) {
      const all = [...d.mine, ...d.theirs];
      const from = view.last && all.includes(view.last.cell) ? view.last.cell : all[0]!;
      const theirs = new Set(d.theirs);
      let rings = 0;
      for (const c of all) rings = Math.max(rings, chebyshev(view.spec, c, from));
      const step = calm ? 0 : Math.min(RING_MS, FLOOD_CAP_MS / Math.max(1, rings));
      for (const c of all) state.reveal.set(c, { at: t + chebyshev(view.spec, c, from) * step, who: theirs.has(c) ? 2 : 1 });
      if (opened === 1) {
        play(hunt ? 'flip' : 'tap', { volume: loud });
        puff(from);
      } else if (calm) play('pop', { volume: loud });
      else {
        for (let r = 0; r <= rings; r++) sounds.current.push(setTimeout(() => {
          if (!mute) playChainPop(r + 1);
        }, r * step));
        add('shimmer', from, 900, { cells: all, at: t + 80 });
      }
      if (d.who === 1) haptics.light();
      if (d.theirs.length > 0 && d.who === 2) add('paw', from, 2000, { who: 2 });
    }
    for (const c of d.planted) add('plant', c, 260);
    for (const c of d.lifted) add('lift', c, 520, { who: old.view.kelp[c] === 2 ? 2 : 1 });
    if (d.planted.length > 0) play('place', { volume: loud });
    for (const c of d.ouched) add('ouch', c, 900);
    if (d.ouched.length > 0) {
      sfx.play('fail', { volume: 0.5 });
      if (d.who === 1) haptics.error();
      state.shake = t;
    }
    for (const c of d.found) add('found', c, 620, { who: view.found![c] === 2 ? 2 : 1 });
    now.current.onDiff?.(d);

    function puff(cell: number): void {
      const l = layout.current;
      if (!l || !game.current) return;
      const x = l.x + (cell % l.cols) * l.cell + l.cell / 2;
      const y = l.y + Math.floor(cell / l.cols) * l.cell + l.cell / 2;
      particles.emit({ x, y, count: particleBudget(6), speed: [20, 70], life: [0.25, 0.5], size: [1.5, 3.2], gravity: 120, color: [look.current.colors.shell, look.current.colors['line-strong']] });
    }
  }, [view, boardKey, calm, add, wake, particles]);

  useEffect(() => wake(), [selected, hint, tint, ping, footprint, enabled, colors, calm, people, wake]);
  useEffect(() => {
    if (!hint || calm) return undefined;
    // The hint ring breathes, so the loop has to keep running while it shows.
    const t = setInterval(wake, 33);
    return () => clearInterval(t);
  }, [hint, calm, wake]);
  useEffect(() => () => {
    sounds.current.forEach(clearTimeout);
    if (press.current) clearTimeout(press.current.timer);
  }, []);

  // The figures are drawn in the display face; draw again once it has arrived.
  useEffect(() => {
    font.current = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'serif';
    let live = true;
    void document.fonts?.load(`700 24px ${font.current}`, '12345678').then(() => live && wake(), () => undefined);
    return () => {
      live = false;
    };
  }, [wake]);

  // Now and then somebody snores. Any covered cell will do, so it tells nothing.
  useEffect(() => {
    if (calm || !enabled) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const next = (): void => {
      timer = setTimeout(() => {
        const v = now.current.view;
        const covered: number[] = [];
        v.open.forEach((o, c) => {
          if (!o && !v.ouch[c] && !v.kelp[c] && !v.found?.[c]) covered.push(c);
        });
        if (covered.length > 0) add('snore', covered[Math.floor(Math.random() * covered.length)]!, 1100);
        next();
      }, 6000 + Math.random() * 4000);
    };
    next();
    return () => clearTimeout(timer);
  }, [calm, enabled, add]);

  useImperativeHandle(props.handle, (): BoardHandle => ({
    wiggle(cell) {
      sfx.play('tick', { volume: 0.6 });
      haptics.tap();
      add('wiggle', cell, 320);
    },
    notYet(cell) {
      sfx.play('tick', { volume: 0.5 });
      add('notYet', cell, 240);
    },
    nod: (cell) => add('nod', cell, 200),
    recap(cells) {
      const t = performance.now();
      cells.forEach((cell, i) => add('pulse', cell, 520, { at: t + i * RECAP_MS, who: 2 }));
      return cells.length === 0 ? 0 : (cells.length - 1) * RECAP_MS + 520;
    },
    sonar(cell) {
      sfx.tone(660, 0.09, { type: 'sine', volume: 0.35 });
      sfx.tone(990, 0.09, { type: 'sine', volume: 0.35, delay: 0.16 });
      haptics.light();
      add('sonar', cell, calm ? 200 : 700);
    },
    droplet(cell) {
      if (!calm) add('drop', cell, 480);
    },
  }), [add, calm]);

  // ---- drawing -----------------------------------------------------------------------------------------------
  const place = useCallback((surface: Surface) => {
    const { spec } = now.current.view;
    const l = fitBoard({ cols: spec.cols, rows: spec.rows }, { w: surface.width, h: surface.height }, { pad: 8 });
    layout.current = l;
    const el = wrap.current;
    if (el) {
      el.dataset.x = String(l.x);
      el.dataset.y = String(l.y);
      el.dataset.cell = String(l.cell);
    }
  }, []);
  const { cols, rows } = view.spec;
  useLayoutEffect(() => {
    if (game.current) place(game.current.surface);
    wake();
  }, [cols, rows, place, wake]);

  const render = useCallback((ctx: CanvasRenderingContext2D) => {
    const l = layout.current;
    if (!l) return;
    const p = now.current;
    const v = p.view;
    const { calm: still, colors: ink } = look.current;
    const state = fx.current;
    const t = performance.now();
    const dt = state.lastDraw ? Math.min(0.05, (t - state.lastDraw) / 1000) : 0.016;
    state.lastDraw = t;
    const face = font.current;
    const { cell } = l;
    const X = (c: number): number => l.x + (c % l.cols) * cell;
    const Y = (c: number): number => l.y + Math.floor(c / l.cols) * cell;
    const color = (who: number): string => p.people[who === 2 ? 2 : 1].color;

    state.list = state.list.filter((e) => t < e.at + e.ms);
    const of = (kind: Effect['kind'], c: number): Effect | undefined => state.list.find((e) => e.kind === kind && e.cell === c && t >= e.at);
    const phase = (e: Effect): number => clamp01((t - e.at) / e.ms);

    ctx.save();
    const spec = shakeSpec('small');
    let shaking = false;
    if (spec && state.shake && t - state.shake < spec.ms) {
      const { dx, dy } = shakeOffset(spec, t - state.shake);
      ctx.translate(dx, dy);
      shaking = true;
    }
    drawBoardFrame(ctx, l, { well: 'water' });

    const endAge = state.ending ? t - state.ending : Infinity;
    const endWave = (c: number): number => (still ? 1 : clamp01((endAge - ((c % l.cols) + Math.floor(c / l.cols)) * 45) / 260));

    // Cells.
    for (let c = 0; c < v.open.length; c++) {
      const x = X(c);
      const y = Y(c);
      const reveal = state.reveal.get(c);
      const lift = !v.open[c] ? 0 : reveal ? clamp01((t - reveal.at) / LIFT_MS) : 1;
      const variant = ((c * 7 + Math.floor(c / l.cols) * 3) & 3) as 0 | 1 | 2 | 3;
      const urchinHere = v.ouch[c] || v.found?.[c];

      if (v.open[c] && lift > 0) {
        drawSandCell(ctx, x, y, cell, 'open');
        const n = v.counts[c]!;
        if (n > 0) {
          const nod = of('nod', c);
          const no = of('notYet', c);
          const dx = no ? (phase(no) < 0.5 ? -1 : 1) * cell * 0.07 : 0;
          drawDigit(ctx, x + cell / 2 + dx, y + cell / 2 + (nod ? Math.sin(phase(nod) * Math.PI) * cell * 0.1 : 0), cell, n, ink, face, 0.7 + 0.3 * lift);
        }
      } else if (urchinHere) {
        drawSandCell(ctx, x, y, cell, 'open');
        if (v.ouch[c]) {
          const e = of('ouch', c);
          drawUrchin(ctx, x + cell / 2, y + cell / 2, cell * 0.42, 'awake', ink, { pop: e && !still ? springOut(clamp01(phase(e) * 2.4)) : 1 });
        } else {
          const e = of('found', c);
          const who = v.found![c]!;
          drawCaught(ctx, x, y, cell, color(who), p.people[who === 2 ? 2 : 1].initial, ink, face, e && !still ? springOut(phase(e)) : 1);
        }
      }
      if (!urchinHere && lift < 1) {
        // Sand, or the last of it lifting off.
        const asleep = v.ending && v.hidden?.[c] ? endWave(c) : 0;
        if (asleep > 0) {
          drawSandCell(ctx, x, y, cell, 'open');
          drawUrchin(ctx, x + cell / 2, y + cell * 0.48, cell * 0.4, 'asleep', ink, { pop: still ? 1 : springOut(asleep) });
          if (v.ending === 'cleared') drawBlanket(ctx, x, y, cell, ink, asleep);
          else drawSnore(ctx, x, y, cell, ink, face, 0.5);
        } else {
          const size = cell * (1 - 0.3 * lift);
          const off = (cell - size) / 2;
          drawSandCell(ctx, x + off, y + off, size, v.kelp[c] ? 'marked' : 'covered', { mark: 'dot', variant, alpha: 1 - lift });
        }
        if (v.kelp[c] && !(asleep > 0)) {
          const e = of('plant', c);
          const w = of('wiggle', c);
          drawKelp(ctx, x, y, cell, color(v.kelp[c]!), {
            ringed: v.kelp[c] === 2,
            grow: e && !still ? Math.max(0.05, springOut(phase(e))) : 1,
            sway: w ? Math.sin(phase(w) * Math.PI * 4) * 0.12 : 0,
          });
        }
        const z = of('snore', c);
        if (z && !v.kelp[c]) drawSnore(ctx, x, y, cell, ink, face, phase(z));
      }
      // My partner's fresh cells keep a rim in their colour for a moment.
      if (reveal) {
        const age = t - reveal.at;
        if (reveal.who === 2 && age > 0 && age < RIM_MS) drawRing(ctx, x, y, cell, color(2), { width: 2.4, alpha: 1 - age / RIM_MS });
        if (age > RIM_MS) state.reveal.delete(c);
      }
      if (p.tint?.has(c)) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = color(2);
        roundedBox(ctx, x + 1, y + 1, cell - 2, cell - 2, cell * 0.12);
        ctx.fill();
        ctx.restore();
      }
    }

    // A light crosses a freshly opened area once.
    for (const e of state.list) {
      if (e.kind !== 'shimmer' || !e.cells || t < e.at) continue;
      ctx.save();
      ctx.beginPath();
      for (const c of e.cells) if (!state.reveal.has(c) || t > state.reveal.get(c)!.at + LIFT_MS) ctx.rect(X(c), Y(c), cell, cell);
      ctx.clip();
      const pass = phase(e);
      drawWater(ctx, { x: l.x + l.w * (pass * 1.6 - 0.8), y: l.y, w: l.w * 0.6, h: l.h }, t, { alpha: 0.3 * Math.sin(pass * Math.PI) });
      ctx.restore();
    }

    // The tide.
    if (v.ending === 'washed') {
      const rise = still ? 1 : clamp01(endAge / 600);
      const h = l.h * rise;
      drawWater(ctx, { x: l.x, y: l.y + l.h - h, w: l.w, h }, 0, { alpha: 0.34 });
    }

    // The sonar's block, its preview, and hint rings.
    const block = (c: number): { x: number; y: number; w: number; h: number } => {
      const col = c % l.cols;
      const row = Math.floor(c / l.cols);
      const c0 = Math.max(0, col - 1);
      const r0 = Math.max(0, row - 1);
      return { x: l.x + c0 * cell, y: l.y + r0 * cell, w: (Math.min(l.cols - 1, col + 1) - c0 + 1) * cell, h: (Math.min(l.rows - 1, row + 1) - r0 + 1) * cell };
    };
    if (p.ping) {
      const e = state.list.find((f) => f.kind === 'sonar');
      const shown = e ? Math.round(p.ping.value * phase(e)) : p.ping.value;
      drawPing(ctx, block(p.ping.cell), String(shown), ink, face);
    }
    if (p.footprint !== null && p.footprint !== undefined) {
      const b = block(p.footprint);
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = ink.primary;
      roundedBox(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 9);
      ctx.fill();
      ctx.restore();
      drawPing(ctx, b, '?', ink, face);
    }
    if (p.hint) {
      const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(t / 190);
      for (const c of p.hint.because) drawRing(ctx, X(c), Y(c), cell, ink.warn, { width: 2.2, alpha: 0.85, inset: 2 });
      drawRing(ctx, X(p.hint.cell), Y(p.hint.cell), cell, ink.good, { width: 3 + beat * 1.6, inset: 1 - beat * 1.5 });
    }

    // The finger, or the careful selection.
    const held = press.current;
    const target = held && !held.done ? held.cell : null;
    const aim = held && !held.done && held.aiming ? held.cell : (p.selected ?? null);
    const lines = aim !== null && aim !== undefined && (p.guides || !(held && held.aiming));
    if (lines && !v.ending) {
      ctx.save();
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = ink.select;
      ctx.fillRect(l.x, Y(aim) + cell * 0.2, l.w, cell * 0.6);
      ctx.fillRect(X(aim) + cell * 0.2, l.y, cell * 0.6, l.h);
      ctx.restore();
    }
    if (p.selected !== null && p.selected !== undefined && !v.ending) drawRing(ctx, X(p.selected), Y(p.selected), cell, ink.select, { width: 3.2 });
    if (target !== null && !v.ending) {
      drawRing(ctx, X(target), Y(target), cell, ink.select, { width: 2.6, alpha: held!.aiming ? 1 : 0.55 });
      if (held!.aiming && p.mode) {
        const r = Math.max(10, cell * 0.34);
        const above = Y(target) - r * 1.1 > l.y - 6;
        drawModeMark(ctx, X(target) + cell / 2, above ? Y(target) - r * 0.9 : Y(target) + cell + r * 0.9, r, p.mode, ink);
      }
    }

    // Things that fly or fade above the board.
    for (const e of state.list) {
      if (t < e.at) continue;
      const q = phase(e);
      const x = X(e.cell);
      const y = Y(e.cell);
      if (e.kind === 'lift') drawKelp(ctx, x, y - (still ? 0 : q * cell * 0.9), cell, color(e.who), { alpha: 1 - q, sway: Math.sin(q * 7) * 0.08 });
      else if (e.kind === 'paw') drawPaw(ctx, x + cell / 2, y + cell / 2, cell * 0.8, color(e.who), q > 0.75 ? (1 - q) * 4 : 1);
      else if (e.kind === 'pulse') drawRing(ctx, x, y, cell, color(e.who), { width: 4, alpha: 1 - q, inset: 1 - q * cell * 0.2 });
      else if (e.kind === 'sonar' && !still) {
        for (let i = 0; i < 3; i++) {
          const w = clamp01(q * 1.5 - i * 0.25);
          if (w <= 0 || w >= 1) continue;
          ctx.save();
          ctx.globalAlpha = 1 - w;
          ctx.strokeStyle = ink.primary;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, w * cell * 2.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (e.kind === 'drop') {
        const cx = x + cell / 2 + (1 - q) * cell * 1.6;
        const cy = y + cell / 2 - (1 - q * q) * (y + cell * 2);
        ctx.save();
        ctx.fillStyle = ink.primary;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cell * 0.16, cell * 0.24, 0.3 * (1 - q), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.kind === 'found' && !still) {
        // A hop into the finder's bucket above the board: mine on the left, theirs on the right.
        const tx = l.x + l.w * (e.who === 1 ? 0.2 : 0.8);
        const ty = -cell;
        const fx0 = x + cell / 2 + (tx - x - cell / 2) * q;
        const fy0 = y + cell / 2 + (ty - y - cell / 2) * q - Math.sin(q * Math.PI) * cell * 1.2;
        drawUrchin(ctx, fx0, fy0, cell * 0.4 * (1 - q * 0.3), 'asleep', ink);
      }
    }
    particles.update(dt);
    particles.draw(ctx);
    ctx.restore();

    // Rest as soon as nothing moves. A held finger keeps the loop alive: pausing would drop it.
    const ends = endAge < 1600 && !still;
    if (!shaking && !ends && !press.current && particles.count === 0 && state.list.length === 0 && state.reveal.size === 0) {
      state.lastDraw = 0;
      game.current?.loop.pause();
    }
  }, [particles]);

  // ---- touch -------------------------------------------------------------------------------------------------
  const cellAt = (x: number, y: number): number | null => {
    const l = layout.current;
    const hit = l && cellAtPoint(l, x, y);
    return hit ? hit.row * l.cols + hit.col : null;
  };
  const down = (e: PointerGesture): void => {
    if (!now.current.enabled || press.current) return;
    const cell = cellAt(e.x, e.y);
    if (cell === null) return;
    const mine = {
      id: e.id, x: e.x, y: e.y, cell, aiming: false, done: false,
      timer: setTimeout(() => {
        if (press.current !== mine || mine.aiming || mine.done || !now.current.enabled) return;
        mine.done = true;
        haptics.medium();
        now.current.onHold(cell);
        wake();
      }, now.current.holdMs),
    };
    press.current = mine;
    wake();
  };
  const move = (e: PointerGesture): void => {
    const held = press.current;
    if (!held || held.id !== e.id || held.done) return;
    if (!held.aiming && Math.hypot(e.x - held.x, e.y - held.y) > now.current.slopPx) {
      held.aiming = true;
      clearTimeout(held.timer);
    }
    if (!held.aiming) return;
    const cell = cellAt(e.x, e.y);
    if (cell !== held.cell && cell !== null) haptics.tap();
    held.cell = cell;
  };
  const release = (e: PointerGesture, act: boolean): void => {
    const held = press.current;
    if (!held || held.id !== e.id) return;
    clearTimeout(held.timer);
    press.current = null;
    wake();
    if (!act || held.done || !now.current.enabled) return;
    // A busy phone can deliver the release before the hold timer has run. The press was still long: a kelp, never a dip.
    if (!held.aiming && e.duration >= now.current.holdMs && held.cell !== null) {
      haptics.medium();
      now.current.onHold(held.cell);
      return;
    }
    const cell = held.aiming ? cellAt(e.x, e.y) : held.cell;
    if (cell !== null) now.current.onTap(cell);
  };

  return (
    <div
      ref={wrap} className="absolute inset-0" data-testid="uh-board" data-cols={cols} data-rows={rows}
      data-open={view.open.reduce((n, o) => n + o, 0)} data-ouch={view.ouch.reduce((n, o) => n + o, 0)}
      data-kelp={view.kelp.reduce((n, k) => n + (k ? 1 : 0), 0)} data-found={view.found?.reduce((n, k) => n + (k ? 1 : 0), 0) ?? 0}
      data-ending={view.ending ?? ''} data-enabled={enabled ? 'true' : 'false'}
    >
      <GameCanvas
        width={1} height={1} fit="none" label={label}
        onReady={(handle) => {
          game.current = handle;
        }}
        onResize={place}
        render={render}
        input={{ keyboard: false, onDown: down, onMove: move, onUp: (e) => release(e, true), onCancel: (e) => release(e, false) }}
      />
    </div>
  );
}

export const PoolBoard = forwardRef<BoardHandle, Omit<PoolBoardProps, 'handle'>>(function PoolBoard(props, ref) {
  return <Board {...props} handle={ref} />;
});
