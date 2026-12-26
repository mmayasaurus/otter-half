// The court itself: one canvas, thumbs per seat, and a game that moves on by fixed steps.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { GameCanvas, type GameCanvasHandle, type InputOptions } from '@/core/gamekit';
import { copy } from '../content/copy';
import { pilotInput, type CourtGame, type CourtView, type Pilot } from '../logic/game';
import { COURT } from '../logic/tuning';
import type { Seat, SeatInput, VolleyEvent } from '../logic/types';
import { CourtScene, type SceneOptions } from './drawCourt';
import { Fingers } from './fingers';
import { playSounds } from './sounds';

/** The arrow keys move my otter; on one shared phone A and D move the one at the far end. */
const KEYS_TWO = { ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'far-left', KeyD: 'far-right', Escape: 'pause', KeyP: 'pause' };
const KEYS_ONE = { ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyD: 'right', Escape: 'pause', KeyP: 'pause' };

export interface CourtCanvasProps extends SceneOptions {
  game: CourtGame;
  /** Both otters are moved on this phone. */
  shared: boolean;
  paused: boolean;
  onEvents: (events: readonly VolleyEvent[], view: CourtView) => void;
  onPause: () => void;
  children?: ReactNode;
}

interface DevHook {
  snapshot: () => { score: number[]; rally: number; n: number; phase: string; pearl: { x: number; y: number } | null; paddles: number[]; widths: number[]; holding: string | null; fps: number };
  autopilot: (seat: Seat, pilot: Pilot) => void;
}
declare global {
  interface Window { __pearlVolley?: DevHook }
}

export function CourtCanvas({ game, shared, paused, onEvents, onPause, children, seats, reader, bottom, mine, together, look }: CourtCanvasProps) {
  const [scene] = useState(() => new CourtScene({ seats, reader, bottom, mine, together, look }));
  const [fingers] = useState(() => new Fingers(shared ? 'two' : bottom));
  const canvas = useRef<GameCanvasHandle>(null);
  const pilots = useRef<[Pilot, Pilot]>(['off', 'off']);
  const view = useRef<CourtView>(game.view());
  const current = useRef(game);
  const turned = bottom === 1;
  useEffect(() => {
    scene.options = { seats, reader, bottom, mine, together, look };
  }, [scene, seats, reader, bottom, mine, together, look]);
  current.current = game;

  useEffect(() => {
    if (paused) fingers.clear();
  }, [paused, fingers]);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const hook: DevHook = {
      snapshot: () => {
        const v = current.current.view();
        const live = current.current as CourtGame & { holding?: string };
        return {
          score: [...v.score], rally: v.rally, n: v.n, phase: v.phase, pearl: v.pearl && { x: v.pearl.x, y: v.pearl.y },
          paddles: v.paddles.map((p) => p.x), widths: v.paddles.map((p) => p.width), holding: live.holding ?? null,
          fps: canvas.current?.loop.stats.fps ?? 0,
        };
      },
      autopilot: (seat, pilot) => {
        pilots.current[seat] = pilot;
      },
    };
    window.__pearlVolley = hook;
    return () => {
      if (window.__pearlVolley === hook) delete window.__pearlVolley;
    };
  }, []);

  const update = (dt: number): void => {
    const g = current.current;
    const moved = fingers.take();
    const keys = canvas.current?.input;
    const axis = (left: string, right: string): -1 | 0 | 1 => {
      if (!keys) return 0;
      return ((keys.held(right) ? 1 : 0) - (keys.held(left) ? 1 : 0)) as -1 | 0 | 1;
    };
    const input = (seat: Seat): SeatInput => {
      if (import.meta.env.DEV && pilots.current[seat] !== 'off') return pilotInput(pilots.current[seat], g, seat);
      if (!shared && seat !== bottom) return {};
      const dir = seat === bottom ? axis('left', 'right') : axis('far-left', 'far-right');
      return { dx: moved[seat], dir: (turned ? -dir : dir) as -1 | 0 | 1 };
    };
    const events = g.step([input(0), input(1)]);
    const now = g.view();
    view.current = now;
    scene.update(dt, now);
    if (events.length > 0) {
      scene.on(events, now);
      playSounds(events, now, shared ? null : bottom, together);
      onEvents(events, now);
    }
  };

  // The phone of seat 1 shows the court from its own end, so a touch is turned back before anything else sees it.
  const input = useMemo((): InputOptions => ({
    keyboard: shared ? KEYS_TWO : KEYS_ONE,
    onDown: (e) => (turned ? fingers.down(e.id, COURT.w - e.x, COURT.h - e.y) : fingers.down(e.id, e.x, e.y)),
    onMove: (e) => fingers.move(e.id, turned ? COURT.w - e.x : e.x),
    onUp: (e) => fingers.up(e.id),
    onCancel: (e) => fingers.up(e.id),
    onAction: (e) => {
      if (e.action === 'pause' && e.down) onPause();
    },
  }), [shared, turned, fingers, onPause]);

  return (
    <div className="absolute inset-0" data-testid="pv-court">
      <GameCanvas
        ref={canvas} width={COURT.w} height={COURT.h} fit="contain" clip={false} paused={paused} label={copy.court} input={input}
        update={update} render={(ctx, surface, alpha) => scene.draw(ctx, surface, view.current, alpha)}
      >
        {children}
      </GameCanvas>
    </div>
  );
}

