// The play surface shared by every Tidestack screen: one canvas with the well and its side column, both control
// schemes, the counts, the sounds and the words that float over the board. It knows nothing about modes; a Driver
// (driver.ts, coopDriver.ts) says what happens on each step.

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx } from '@/core/fx';
import { GameCanvas, useThemeColors, type Surface } from '@/core/gamekit';
import { OtterAvatar } from '@/core/ui';
import { useMe } from '@/core/sdk';
import { isCalmEffects, playChainPop, useCalmEffects, useScorePops, type OtterColors } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { COPY, SAY, clearCallouts } from './content';
import type { Driver } from './driver';
import { createDrag } from './input/drag';
import { Pads } from './input/pads';
import { useControls, useLeftHanded } from './input/prefs';
import { createHoldRepeat, createInputQueue } from './input/repeat';
import { layoutScene, screenRowY, type Scene, type SceneWants } from './render/layout';
import { COLOR_NAMES, createPainter, emptyPicture, type Look, type Painter } from './render/well';
import { IN } from './rules';
import type { SimEvent } from './sim';

export interface PlaySurfaceProps {
  driver: Driver;
  /** The clock may run (not paused, not over). */
  running: boolean;
  /** Hide the well, NEXT and the pocket while paused, so a pause cannot be used to study the board. */
  covered?: boolean;
  /** Words on the cover; "Paused" by default. */
  cover?: ReactNode;
  /** Steps of "Ready… Go" before the first step and after a pause. */
  countIn?: number;
  resumeCount?: number;
  /** Player input is accepted. */
  live?: boolean;
  previews: number;
  bag?: boolean;
  gauge?: boolean;
  echo?: boolean;
  rail?: boolean;
  /** Something of the partner's for the top of the side column, with its wanted height. */
  pane?: ReactNode;
  paneHeight?: number;
  otters: readonly OtterColors[];
  dimmed?: boolean;
  /** Drawn over the well, centred. */
  overlay?: ReactNode;
  /** Replaces the thumb pads (the shared well's Pass button). */
  footer?: ReactNode;
  onEvents?: (events: readonly SimEvent[]) => void;
  /** After each step and once at the start. */
  onStep?: () => void;
  /** What a screen reader hears for something that is not an event. */
  say?: string;
}

const KEYS: Readonly<Record<string, number>> = {
  ArrowLeft: IN.LEFT, ArrowRight: IN.RIGHT, ArrowDown: IN.DOWN, ArrowUp: IN.CW, ' ': IN.DROP, x: IN.CW, z: IN.CCW, c: IN.POCKET,
};
const SAY_GAP_MS = 1000;

function rootFont(): number {
  const size = typeof document === 'undefined' ? 16 : parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size : 16;
}

/** Sounds and haptics; each has a visual twin on the board. */
function sound(events: readonly SimEvent[], painter: Painter): void {
  for (const e of events) {
    switch (e.t) {
      case 'move': sfx.play('tick', { volume: 0.22 }); break;
      case 'rotate': sfx.play('flip', { volume: 0.4 }); break;
      case 'pocket': sfx.play('slide', { volume: 0.6 }); break;
      case 'lock':
        sfx.play('place', { volume: e.dropped > 1 ? 0.8 : 0.5 });
        if (e.dropped > 1) haptics.light();
        break;
      case 'clear':
        sfx.play('match', { volume: 0.6 });
        playChainPop(e.chain - 1 + e.rows.length);
        if (e.rows.length >= 3) haptics.medium();
        break;
      case 'tide':
        if (e.cause === 'clear') sfx.play('whoosh', { volume: 0.35 });
        else if (e.cause === 'timer') sfx.play('splash', { volume: 0.5 });
        else if (e.cause === 'swell') {
          sfx.tone(98, 0.35, { type: 'sine', volume: 0.6 });
          sfx.play('splash', { volume: 0.6 });
          haptics.medium();
        }
        break;
      case 'swell-cancel': for (let i = 0; i < Math.min(3, e.rows); i++) setTimeout(() => playChainPop(i + 2), i * 90); break;
      case 'swell-out': sfx.play('whoosh', { volume: 0.7 }); break;
      case 'bail':
        sfx.play('splash');
        sfx.play('pop', { delay: 1.6 });
        break;
      case 'over':
        sfx.play(e.reason === 'time' ? 'success' : 'lose', { volume: 0.7 });
        if (e.reason === 'washed') painter.pose('dive', 1600);
        else painter.pose('cheer', 1600);
        break;
      default:
    }
  }
}

function words(events: readonly SimEvent[], tide: number): string {
  let line = '';
  for (const e of events) {
    if (e.t === 'clear') line = SAY.clear(e.rows.length, tide);
    else if (e.t === 'tide' && e.cause === 'timer') line = line ? `${line} ${SAY.rise(tide)}` : SAY.rise(tide);
    else if (e.t === 'swell-in') line = SAY.swell(e.rows);
    else if (e.t === 'bail') line = SAY.bail;
    else if (e.t === 'over') line = e.reason === 'time' ? SAY.time : SAY.washed;
  }
  return line;
}

export function PlaySurface(props: PlaySurfaceProps) {
  const {
    driver, running, covered = false, countIn = 0, resumeCount = 0, live = true, previews, bag = false, gauge = false,
    echo = false, rail = false, pane, paneHeight = 0, otters, dimmed = false, overlay, footer, say, cover,
  } = props;
  const me = useMe();
  const [controls] = useControls();
  const [mirrored] = useLeftHanded();
  const calm = useCalmEffects();
  const shellOtter = useShellOtter();
  const colors = useThemeColors(COLOR_NAMES);
  const { pop, layer } = useScorePops();
  const pads = controls.scheme === 'pads';

  const [painter] = useState(createPainter);
  const [pic] = useState(emptyPicture);
  const [queue] = useState(createInputQueue);
  const statusRef = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);

  // Everything the loop and the native handlers read, always the latest.
  const latest = useRef({ props, controls, calm });
  latest.current = { props, controls, calm };

  const [hold] = useState(() => createHoldRepeat(queue.push, () => ({
    delay: latest.current.controls.repeatDelay, every: latest.current.controls.repeatEvery,
  })));

  // ---------------------------------------------------------------- layout
  const [size, setSize] = useState({ w: 0, h: 0 });
  const label = Math.round(Math.min(24, (11 * rootFont()) / 16));
  const scene = useMemo<Scene | null>(() => {
    if (size.w <= 0 || size.h <= 0) return null;
    const want: SceneWants = { previews, bag, gauge, echo, pane: paneHeight, rail, mirrored, label };
    return layoutScene(size.w, size.h, want);
  }, [size, previews, bag, gauge, echo, paneHeight, rail, mirrored, label]);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;
  const look = useMemo<Look>(() => ({
    label, calm, font: `800 ${label}px "Nunito Variable", Nunito, system-ui, sans-serif`,
    fontBig: `700 ${Math.round(label * 1.45)}px "Fraunces Variable", Fraunces, Georgia, serif`,
  }), [label, calm]);
  const onResize = useCallback((s: Surface) => setSize({ w: s.cssWidth, h: s.cssHeight }), []);

  // ---------------------------------------------------------------- counts
  const counter = useRef(0);
  const [count, setCount] = useState<'ready' | 'go' | null>(countIn > 0 ? 'ready' : null);
  const begun = useRef(false);
  useEffect(() => {
    if (!running) {
      hold.releaseAll();
      queue.clear();
      counter.current = 0;
      setCount(null);
      return;
    }
    const steps = begun.current ? resumeCount : countIn;
    counter.current = steps;
    setCount(steps > 0 ? 'ready' : null);
    if (steps > 0) sfx.play('tick', { volume: 0.5 });
  }, [running, countIn, resumeCount, hold, queue]);

  // ---------------------------------------------------------------- the status element (written by hand: no renders)
  const spoken = useRef({ at: 0, line: '', timer: 0 });
  const speak = useCallback((line: string): void => {
    const s = spoken.current;
    s.line = line;
    if (s.timer) return;
    s.timer = window.setTimeout(() => {
      s.timer = 0;
      s.at = performance.now();
      if (statusRef.current) statusRef.current.textContent = s.line;
    }, Math.max(0, SAY_GAP_MS - (performance.now() - s.at)));
  }, []);
  useEffect(() => {
    const s = spoken.current;
    return () => {
      window.clearTimeout(s.timer);
      s.timer = 0;
    };
  }, []);
  useEffect(() => {
    if (say) speak(say);
  }, [say, speak]);
  const wrote = useRef({ phase: '', score: -1, tide: -1, rows: -1 });
  const writeStatus = useCallback(() => {
    const el = statusRef.current;
    if (!el) return;
    const now = latest.current.props.driver.status();
    const phase = counter.current > 0 ? 'ready' : now.phase;
    const w = wrote.current;
    if (w.phase !== phase) el.dataset.phase = w.phase = phase;
    if (w.score !== now.score) el.dataset.score = String((w.score = now.score));
    if (w.tide !== now.tide) el.dataset.tide = String((w.tide = now.tide));
    if (w.rows !== now.rows) el.dataset.rows = String((w.rows = now.rows));
  }, []);
  useEffect(() => {
    wrote.current = { phase: '', score: -1, tide: -1, rows: -1 };
    writeStatus();
  }, [driver, writeStatus]);

  // ---------------------------------------------------------------- the loop
  const callouts = useCallback((events: readonly SimEvent[]): void => {
    const s = sceneRef.current;
    if (!s) return;
    const { board } = s;
    for (const e of events) {
      if (e.t !== 'clear') continue;
      const mid = e.rows[Math.floor(e.rows.length / 2)] + pic.tide;
      const y = Math.min(board.y + board.h * 0.8, Math.max(board.y + board.cell * 3.5, screenRowY(board, mid)));
      const x = board.x + board.w / 2;
      if (e.points > 0) pop(x, y, e.points, e.chain);
      clearCallouts({ ...e, rows: e.rows.length }).forEach((line, i) => pop(x, y - 28 - i * 26, line));
      if (e.rows.length >= 3 || e.cleanRaft) shellOtter.cheer();
    }
  }, [pic, pop, shellOtter]);

  const update = useCallback((dt: number): void => {
    painter.tick(dt);
    const now = latest.current.props;
    if (!now.running) return;
    if (counter.current > 0) {
      counter.current -= 1;
      if (counter.current === 24) {
        setCount('go');
        sfx.play('pop', { volume: 0.5 });
      } else if (counter.current === 0) {
        setCount(null);
        queue.clear();
      }
      writeStatus();
      return;
    }
    begun.current = true;
    hold.tick();
    const events = now.driver.tick(queue.take(now.driver.sinceSpawn()));
    if (events.length > 0) {
      const s = sceneRef.current;
      if (s) painter.react(events, pic, s);
      callouts(events);
      sound(events, painter);
      const line = words(events, now.driver.status().tide);
      if (line) speak(line);
      if (events.some((e) => e.t === 'tide' && e.cause === 'swell')) shellOtter.ouch();
      now.onEvents?.(events);
    }
    writeStatus();
    now.onStep?.();
  }, [painter, pic, hold, queue, callouts, speak, writeStatus, shellOtter]);

  const render = useCallback((ctx: CanvasRenderingContext2D): void => {
    const s = sceneRef.current;
    if (!s) return;
    const now = latest.current.props;
    now.driver.fill(pic);
    painter.dim(now.dimmed === true);
    painter.draw(ctx, s, pic, colors, look, now.otters);
  }, [pic, painter, colors, look]);

  // ---------------------------------------------------------------- input
  const accepts = useCallback((): boolean => {
    const now = latest.current.props;
    return now.running && now.live !== false && counter.current === 0;
  }, []);
  const send = useCallback((code: number): void => {
    if (accepts()) queue.push(code);
  }, [accepts, queue]);
  const padDown = useCallback((code: number): void => {
    if (accepts()) hold.press(code);
  }, [accepts, hold]);

  const [drag] = useState(() => createDrag((code) => send(code), () => ({
    cell: sceneRef.current?.board.cell ?? 30,
    width: area.current?.clientWidth ?? 360,
    dragPerColumn: latest.current.controls.dragPerColumn,
    tapSides: latest.current.controls.tapSides,
  })));
  const dragOn = !pads && live;
  useEffect(() => {
    if (!running || pads) drag.reset();
  }, [running, pads, drag]);
  const pointer = (kind: 'down' | 'move' | 'up' | 'cancel') => (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (!dragOn) return;
    if (kind === 'down') {
      if ((e.target as HTMLElement).closest('button')) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // The pointer has already gone; its events still arrive while it stays over the surface.
      }
    }
    if (kind === 'cancel') drag.cancel(e.pointerId);
    else {
      const box = e.currentTarget.getBoundingClientRect();
      drag[kind](e.pointerId, e.clientX - box.left, e.clientY - box.top, e.timeStamp);
    }
  };

  useEffect(() => {
    const down = (e: KeyboardEvent): void => {
      const code = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!code || e.ctrlKey || e.metaKey || e.altKey || !accepts()) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [role="slider"], [role="radio"]')) return;
      if (e.key === ' ' && target?.closest('button')) return;
      e.preventDefault();
      if (!e.repeat) hold.press(code);
    };
    const up = (e: KeyboardEvent): void => {
      const code = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (code) hold.release(code);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [accepts, hold]);

  const pocket = scene?.pocket;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={area} className="relative min-h-0 flex-1 touch-none select-none"
        onPointerDown={pointer('down')} onPointerMove={pointer('move')} onPointerUp={pointer('up')} onPointerCancel={pointer('cancel')}
      >
        <GameCanvas fit="none" label="Tidestack well" update={update} render={render} onResize={onResize} paused={covered}>
          {scene && pocket && live && (
            <button
              type="button" aria-label={COPY.pads.pocket} data-testid="ts-pocket"
              className="pointer-events-auto absolute touch-none rounded-control"
              style={{ left: pocket.x, top: pocket.y, width: pocket.w, height: pocket.h }}
              onPointerDown={(e) => {
                e.stopPropagation();
                send(IN.POCKET);
              }}
              onClick={(e) => {
                if (e.detail === 0) send(IN.POCKET);
              }}
            />
          )}
          {scene?.pane && pane && (
            <div className="absolute" style={{ left: scene.pane.x, top: scene.pane.y, width: scene.pane.w, height: scene.pane.h }}>{pane}</div>
          )}
          {layer}
          {scene && (
            <div
              className="absolute flex flex-col items-center justify-center gap-3 p-2 text-center"
              style={{ left: scene.board.x, top: scene.board.y, width: scene.board.w, height: scene.board.h }}
            >
              {count && !covered && (
                <motion.p
                  key={count} data-testid="ts-count"
                  className="rounded-pill bg-surface px-6 py-2 font-display text-4xl text-tone shadow-pop"
                  initial={calm ? { opacity: 0 } : { scale: 0.7, opacity: 0 }} animate={calm ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                  transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 22 }}
                >
                  {count === 'ready' ? COPY.ready : COPY.go}
                </motion.p>
              )}
              {!covered && overlay}
            </div>
          )}
          {covered && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-2 text-center" data-testid="ts-cover">
              <OtterAvatar look={me.otter} size={112} mood="sleepy" animated={!isCalmEffects()} />
              {cover ?? <p className="font-display text-2xl">{COPY.paused}</p>}
            </div>
          )}
        </GameCanvas>
      </div>
      {footer ?? (pads && live && <Pads mirrored={mirrored} onPress={padDown} onRelease={hold.release} />)}
      <div ref={statusRef} role="status" data-testid="ts-status" className="sr-only" />
    </div>
  );
}
