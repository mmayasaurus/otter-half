// The playfield: one canvas, three ways to aim, and the few controls that lie on top of it.
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { ChevronsRight, Hand } from 'lucide-react';
import { GameCanvas, useThemeColors, type GameCanvasHandle, type KeyInput, type PointerGesture } from '@/core/gamekit';
import { useMySetting } from '@/core/services';
import { cx } from '@/core/ui';
import { useCalmEffects, useScorePops, type OtterColors } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { copy } from '../content';
import { AIM_NUDGE, MIN_DRAG, aimFromPoint, clampAim, dialAim } from '../logic/aim';
import { LAUNCH_Y } from '../logic/constants';
import type { CoreState } from '../logic/types';
import { AimBar } from './AimBar';
import { STRIP_Y, VIEW_H, VIEW_W, sandBeside, sandEnd } from './draw';
import { Stage, fieldPoint, inStrip, type Chalk, type LaunchPlan, type Phase } from './stage';

/** The otter crouches at least this long, so a launch never feels like a slip of the thumb. */
const WINDUP_MS = 220;
const STEADY_MS = 600;
const ZONE_W = 72;
const ZONE_H = 44;

export interface FieldHandle {
  /** Show a launch that is already written down, from the wall as it was before it. */
  play: (before: CoreState, plan: LaunchPlan) => void;
  skip: () => void;
  /** Launch as if a finger had done it (development hook). */
  launch: (aim: number) => void;
}

export interface FieldProps {
  /** The wall to show while nothing is moving. */
  core: CoreState;
  launcher: OtterColors;
  /** The other otter, who waves along when a wall comes ashore. */
  guest?: OtterColors | null;
  comfort: ComfortLevel;
  /** A finger may aim. */
  live: boolean;
  paused: boolean;
  /** Letting go launches, or a button does. */
  fire: 'release' | 'button';
  confirmLabel?: string;
  autoFast: boolean;
  chalk?: Chalk | null;
  label: string;
  /** Writes the launch down and says how it went; null = nothing happened, aim again. */
  onLaunch: (aim: number) => Promise<LaunchPlan | null>;
  /** Set while drawing a chalk line: the button hands over the aim and nothing is launched. */
  onMark?: (aim: number) => void;
  onLanded?: (plan: LaunchPlan) => void;
  onSettled?: (plan: LaunchPlan) => void;
  /** Rows under the canvas while no aiming bar is shown there. */
  children?: ReactNode;
  ref?: Ref<FieldHandle>;
}

interface Drag { id: number; mode: 'point' | 'dial'; x: number; y: number; from: number; far: boolean; before: number | null }

/** Resolves once the browser has painted, or after a moment when it is not painting at all. */
const painted = (): Promise<void> => new Promise((resolve) => {
  const timer = setTimeout(resolve, 120);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    clearTimeout(timer);
    resolve();
  }));
});
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function Field(props: FieldProps) {
  const { core, launcher, guest = null, comfort, live, paused, fire, confirmLabel, autoFast, chalk = null, label, children, ref } = props;
  const [leftHanded] = useMySetting<boolean>('arcade.leftHanded', false);
  const calm = useCalmEffects();
  const theme = useThemeColors(['ink', 'surface', 'warn', 'accent']);
  const { cheer } = useShellOtter();
  const { pop, layer } = useScorePops(5);
  const canvas = useRef<GameCanvasHandle>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [aim, setAim] = useState<number | null>(null);
  const [slow, setSlow] = useState(false);
  const [steady, setSteady] = useState(false);
  const [holding, setHolding] = useState<'off' | 'near' | 'in'>('off');
  const drag = useRef<Drag | null>(null);
  const lastAim = useRef(0);
  const latest = useRef(props);
  latest.current = props;

  const hooks = useMemo(() => ({
    onPhase: (next: Phase) => {
      setPhase(next);
      if (next !== 'flying') setSlow(false);
    },
    onPop: (x: number, y: number, value: number | string, chain?: number) => {
      const scale = canvas.current?.surface.scale ?? 1;
      pop(x * scale, y * scale, value, chain);
    },
    onSlow: () => setSlow(true),
    onLanded: (plan: LaunchPlan) => latest.current.onLanded?.(plan),
    onSettled: (plan: LaunchPlan) => latest.current.onSettled?.(plan),
    onClatter: () => cheer(),
  }), [pop, cheer]);
  const [stage] = useState(() => new Stage(core, launcher, hooks));
  useEffect(() => stage.setHooks(hooks), [stage, hooks]);

  // What React knows and the canvas has to: read on every frame, so plain fields are enough.
  stage.comfort = comfort;
  stage.chalk = chalk;
  stage.autoFast = autoFast;
  stage.live = core.status === 'playing';
  stage.colors = { ink: theme.ink, surface: theme.surface, warn: '#FFC24B', warnInk: '#2B1712', accent: theme.accent };
  useEffect(() => {
    if (stage.phase === 'idle') {
      stage.launcher = launcher;
      stage.guest = guest;
      if (stage.core !== core) stage.show(core);
    }
  }, [stage, core, launcher, guest, phase]);

  const setLine = useCallback((next: number | null) => {
    stage.aim = next;
    setAim(next);
  }, [stage]);

  const ready = live && phase === 'idle' && !paused;
  const showBar = fire === 'button' && live;
  // With the button there is always a line to nudge; when it is not my launch there is none at all.
  useEffect(() => {
    if (!live) setLine(null);
    else if (fire === 'button' && phase === 'idle' && stage.aim === null) setLine(lastAim.current);
  }, [live, fire, phase, stage, setLine]);
  // After a launch the slider has the focus again, for keyboards and switches.
  const flew = useRef(false);
  useEffect(() => {
    if (phase === 'flying') flew.current = true;
    else if (phase === 'idle' && flew.current && showBar) {
      flew.current = false;
      bar.current?.querySelector<HTMLInputElement>('input[type="range"]')?.focus({ preventScroll: true });
    }
  }, [phase, showBar]);

  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const fireNow = useCallback(async (at: number): Promise<void> => {
    if (stage.phase !== 'idle' || !latest.current.live || latest.current.paused) return;
    const wanted = clampAim(at);
    if (latest.current.onMark) {
      latest.current.onMark(wanted);
      return;
    }
    lastAim.current = wanted;
    setLine(wanted);
    stage.windup(wanted);
    const began = performance.now();
    const slowServer = setTimeout(() => setSteady(true), STEADY_MS);
    try {
      await painted(); // the crouch shows before the arithmetic starts
      const plan = await latest.current.onLaunch(wanted);
      const left = WINDUP_MS - (performance.now() - began);
      if (left > 0) await pause(left);
      if (!alive.current) return;
      if (!plan) {
        stage.relax();
        return;
      }
      setAim(null);
      stage.fly(plan);
    } catch (error) {
      stage.relax();
      throw error;
    } finally {
      clearTimeout(slowServer);
      if (alive.current) setSteady(false);
    }
  }, [stage, setLine]);

  useImperativeHandle(ref, () => ({
    play: (before, plan) => {
      stage.show(before);
      setLine(null);
      stage.fly(plan);
    },
    skip: () => stage.skip(),
    launch: (at) => void fireNow(at),
  }), [stage, setLine, fireNow]);

  // ---------------------------------------------------------------- fingers

  const zoneX = leftHanded ? VIEW_W - ZONE_W - 8 : 8;
  const inZone = (x: number, y: number): boolean =>
    x >= zoneX - 4 && x <= zoneX + ZONE_W + 4 && y >= VIEW_H - ZONE_H - 10;

  const onDown = (e: PointerGesture): void => {
    if (stage.phase === 'shore' || stage.phase === 'handover') {
      stage.skip();
      return;
    }
    if (!ready || drag.current) return;
    drag.current = { id: e.id, mode: inStrip(e.y) ? 'dial' : 'point', x: e.x, y: e.y, from: lastAim.current, far: false, before: stage.aim };
    if (drag.current.mode === 'dial') setLine(lastAim.current);
    follow(e);
    setHolding('near');
  };
  const follow = (e: PointerGesture): void => {
    const d = drag.current;
    if (!d || d.id !== e.id) return;
    const dx = e.x - d.x;
    const dy = e.y - d.y;
    if (dx * dx + dy * dy >= MIN_DRAG * MIN_DRAG) d.far = true;
    const zone = inZone(e.x, e.y);
    setHolding((was) => (was === 'off' ? was : zone ? 'in' : 'near'));
    if (d.mode === 'dial') setLine(dialAim(d.from, dx));
    else {
      const [x, y] = fieldPoint(e.x, e.y);
      setLine(aimFromPoint(x - stage.core.launchX, LAUNCH_Y - y));
    }
  };
  const letGo = (e: PointerGesture): void => {
    const d = drag.current;
    if (!d || d.id !== e.id) return;
    follow(e);
    drag.current = null;
    setHolding('off');
    const line = stage.aim;
    const hold = !d.far || line === null || inZone(e.x, e.y);
    if (latest.current.fire === 'button') {
      // A tap or a drag simply sets the line; the button launches.
      if (line === null || inZone(e.x, e.y)) setLine(d.before ?? lastAim.current);
      else lastAim.current = line;
      return;
    }
    if (hold) {
      setLine(null);
      return;
    }
    void fireNow(line);
  };
  const cancel = (e: PointerGesture): void => {
    const d = drag.current;
    if (!d || d.id !== e.id) return;
    drag.current = null;
    setHolding('off');
    setLine(latest.current.fire === 'button' ? d.before : null);
  };
  // A pause sheet that opens under a finger takes the aim with it.
  useEffect(() => {
    if (ready || !drag.current) return;
    drag.current = null;
    setHolding('off');
  }, [ready]);

  const nudge = useCallback((by: number): void => {
    if (stage.phase !== 'idle' || !latest.current.live || latest.current.paused) return;
    const next = clampAim((stage.aim ?? lastAim.current) + by);
    lastAim.current = next;
    setLine(next);
  }, [stage, setLine]);
  const onKey = (e: KeyInput): void => {
    if (!e.down || !ready) return;
    if (e.code === 'ArrowLeft') nudge(-AIM_NUDGE);
    else if (e.code === 'ArrowRight') nudge(AIM_NUDGE);
    else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) void fireNow(stage.aim ?? lastAim.current);
  };

  const pct = (x: number, y: number) => ({ left: `${(x / VIEW_W) * 100}%`, top: `${(y / VIEW_H) * 100}%` });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col items-center overflow-hidden" style={{ containerType: 'size' }}>
        <div
          className="relative isolate flex-none" data-testid="cc-field" data-phase={phase}
          style={{ width: `min(100cqw, ${(VIEW_W / VIEW_H) * 100}cqh)`, aspectRatio: `${VIEW_W} / ${VIEW_H}` }}
        >
          <div aria-hidden="true" className="absolute bottom-0 -left-[50vw] -right-[50vw] -z-10" style={{ top: `${(STRIP_Y / VIEW_H) * 100}%`, background: sandBeside() }} />
          <GameCanvas
            ref={canvas} width={VIEW_W} height={VIEW_H} fit="contain" paused={paused} label={label}
            update={(dt) => stage.update(dt)} render={(ctx, surface, alpha) => stage.draw(ctx, surface.scale * surface.dpr, alpha)}
            input={{ onDown, onMove: follow, onUp: letGo, onCancel: cancel, onKey }}
          >
            {layer}
            <span
              aria-hidden="true" data-testid="cc-hold"
              className={cx(
                'absolute flex items-center justify-center gap-1 rounded-control border-2 border-dashed text-xs font-extrabold',
                holding === 'off' ? 'opacity-0' : 'opacity-100', calm ? '' : 'transition-opacity duration-150',
                holding === 'in' ? 'border-tone bg-tone text-tone-ink' : 'border-line-strong bg-surface text-ink',
              )}
              style={{ ...pct(zoneX, VIEW_H - ZONE_H - 6), width: `${(ZONE_W / VIEW_W) * 100}%`, height: `${(ZONE_H / VIEW_H) * 100}%` }}
            >
              <Hand size={14} />{copy.aim.holdFire}
            </span>
            {steady && (
              <span className="absolute left-1/2 -translate-x-1/2 rounded-pill bg-surface px-3 py-1 text-sm font-bold shadow-card" style={{ top: `${((STRIP_Y - 40) / VIEW_H) * 100}%` }} role="status">
                {copy.field.steady}
              </span>
            )}
            {(phase === 'shore' || phase === 'handover') && (
              <span className={cx('absolute top-5 rounded-pill bg-surface px-3 py-1 text-xs font-bold text-ink-2', leftHanded ? 'left-6' : 'right-6')}>{copy.field.skip}</span>
            )}
            {phase === 'flying' && slow && (
              <FasterButton left={leftHanded} onPress={() => { stage.fast = true; setSlow(false); }} />
            )}
          </GameCanvas>
        </div>
        {/* On a tall phone the beach goes on below the canvas. */}
        <div aria-hidden="true" className="w-full flex-1" style={{ background: `linear-gradient(${sandEnd()}, transparent)` }} />
      </div>
      {showBar ? (
        <AimBar
          ref={bar} aim={aim ?? lastAim.current} disabled={!ready} confirmLabel={confirmLabel ?? copy.aim.launch} onAim={(next) => { lastAim.current = next; setLine(next); }}
          onNudge={nudge} onConfirm={() => void fireNow(stage.aim ?? lastAim.current)}
        />
      ) : null}
      {children}
    </div>
  );
}

function FasterButton({ left, onPress }: { left: boolean; onPress: () => void }) {
  return (
    <button
      type="button" data-testid="cc-faster" onClick={onPress}
      className={cx('pointer-events-auto absolute bottom-1.5 flex h-11 items-center gap-1 rounded-pill bg-tone px-4 text-sm font-extrabold text-tone-ink shadow-card', left ? 'left-2' : 'right-2')}
    >
      {copy.aim.faster}<ChevronsRight size={18} aria-hidden="true" />
    </button>
  );
}
