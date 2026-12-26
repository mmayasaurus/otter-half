// Cards in flight. Clones move over the table while the real cards hold still; the view swaps to the new state
// and calls release() in the same commit, so nothing is ever seen twice or missing.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { motion, type TargetAndTransition } from 'motion/react';
import { haptics, prefersReducedMotion, semitones, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { animate as tween } from './animate';
import { CardView } from './PlayingCard';
import { heightOf, widthOf } from './geometry';
import { makeRoom, type Rooms } from './room';
import { riffle } from './sfx';
import { RIFFLE_MS, planTimeline } from './timeline';
import { HIDDEN, type CardAnim, type CardId, type Comfort } from './types';
import { dealSpread, findZone, resolveZone, settleTransitions, type Spot } from './zones';

interface Clone {
  key: number;
  t: CardAnim['t'];
  card: CardId;
  /** The zone it flies to. */
  zone: string;
  from: Spot;
  to: Spot;
  /** Milliseconds. */
  duration: number;
  /** Which side is up at the start and at the end, and when it turns. */
  upFirst: boolean;
  upLast: boolean;
  turnAt: number;
  turnMs: number;
  tilt: number;
  reduced: boolean;
  landed: boolean;
  /** Skipped: it never got where it was going by itself. */
  cut?: boolean;
}

const OUT = [0.22, 1, 0.36, 1] as const;
const IN_OUT = [0.45, 0, 0.4, 1] as const;
const IN = [0.5, 0, 0.9, 0.6] as const;
const SETTLE_MS = 180;

/** A step's movement, relative to its destination. */
function movement(c: Clone): { initial: TargetAndTransition; animate: TargetAndTransition } {
  const rest: TargetAndTransition = { x: 0, y: 0, scale: c.t === 'collect' ? 0.6 : 1, rotate: c.tilt, opacity: c.t === 'collect' ? 0 : 1 };
  if (c.landed) return { initial: rest, animate: { ...rest, transition: { duration: 0 } } };
  const duration = c.duration / 1000;
  const dx = c.from.x - c.to.x;
  const dy = c.from.y - c.to.y;
  const scale = c.from.width / c.to.width;
  if (c.reduced) {
    const leaving = c.t === 'collect';
    const still = { x: leaving ? dx : 0, y: leaving ? dy : 0, scale: leaving ? scale : 1, rotate: c.tilt };
    if (c.t === 'flip') return { initial: { ...still, opacity: 1 }, animate: { opacity: 1, transition: { duration } } };
    return { initial: { ...still, opacity: leaving ? 1 : 0 }, animate: { opacity: leaving ? 0 : 1, transition: { duration, ease: 'linear' } } };
  }
  const initial = { x: dx, y: dy, scale, rotate: c.from.tilt, opacity: 1 };
  switch (c.t) {
    case 'play':
      return {
        initial,
        animate: { x: [dx, dx * -0.04, 0], y: [dy, dy * -0.04, 0], scale: [scale, 1.03, 1], rotate: c.tilt, transition: { duration, times: [0, 0.8, 1], ease: [OUT, 'easeInOut'] } },
      };
    case 'collect':
      return {
        initial,
        animate: { x: 0, y: 0, scale: 0.6, opacity: [1, 1, 0], transition: { duration, ease: IN, opacity: { duration, times: [0, 0.7, 1] } } },
      };
    case 'draw':
      return { initial, animate: { x: 0, y: 0, scale: 1, rotate: c.tilt, transition: { duration, ease: IN_OUT } } };
    default:
      return { initial, animate: { x: 0, y: 0, scale: 1, rotate: c.tilt, transition: { duration, ease: OUT } } };
  }
}

const Flyer = memo(function Flyer({ clone: c }: { clone: Clone }) {
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    if (c.landed || c.upFirst === c.upLast) return;
    const t = setTimeout(() => setTurned(true), c.turnAt);
    return () => clearTimeout(t);
  }, [c]);
  const up = turned || c.landed ? c.upLast : c.upFirst;
  const { initial, animate } = movement(c);
  const w = c.to.width;
  const h = heightOf(w);
  return (
    <motion.div className="tck-fly absolute" data-tc-clone={c.card === HIDDEN ? 'back' : c.card} style={{ left: c.to.x - w / 2, top: c.to.y - h / 2, width: w, height: h }} initial={initial} animate={animate}>
      <div className={cx(c.landed && c.t === 'play' && !c.reduced && 'tck-squash')}>
        <CardView quiet id={c.card} size={w} faceDown={!up} flip={!c.landed} flipMs={c.turnMs} />
      </div>
    </motion.div>
  );
});

type RunOptions = { gapMs?: number; quiet?: boolean };

/** Everything that changes while cards fly. Lives outside React state so a flight never re-renders the game. */
class Flight {
  speed: Comfort['speed'] = 1;
  layer: HTMLDivElement | null = null;
  clones: Clone[] = [];
  onChange: () => void = () => {};
  onBusy: (busy: boolean) => void = () => {};
  private timers: ReturnType<typeof setTimeout>[] = [];
  private end: (() => void) | null = null;
  private keys = 0;

  /** Landed cards whose real card has just taken over; the layer lets those slide the last few pixels. */
  settling: Clone[] = [];
  private rooms: Rooms | null = null;

  run = (steps: CardAnim[], o: RunOptions = {}): Promise<void> => {
    this.finish();
    this.clones = [];
    this.settling = [];
    this.leaveRooms();
    this.onChange();
    this.onBusy(true);
    let end!: () => void;
    const done = new Promise<void>((resolve) => {
      end = this.end = () => {
        this.onBusy(false);
        resolve();
      };
    });
    const volume = o.quiet ? 0.6 : 1;
    if (this.speed === 'off') {
      if (steps.length > 0) sfx.play('place', { volume });
      this.timers.push(setTimeout(this.finish, 0));
      return done;
    }
    const speed = this.speed;
    // Hands and grids measure themselves when they appear and are drawn again before the browser paints. A microtask
    // comes after that and still before the paint, so a run that starts with the screen aims at the right places.
    queueMicrotask(() => {
      if (this.end === end) this.launch(steps, o, speed, volume);
    });
    return done;
  };

  private launch(steps: CardAnim[], o: RunOptions, speed: Exclude<Comfort['speed'], 'off'>, volume: number): void {
    const reduced = prefersReducedMotion();
    const ready = this.resolve(steps, reduced);
    if (ready.length === 0) {
      this.timers.push(setTimeout(this.finish, 0));
      return;
    }
    const opening = ready.filter((r) => r.step.t === 'deal').length >= 4 && ready[0]!.step.t === 'deal';
    if (opening) riffle(volume);
    const plan = planTimeline(ready.map((r) => r.step), { speed, gapMs: o.gapMs, reduced, leadMs: opening && !reduced ? RIFFLE_MS : 0 });
    let chain = 0; // cards laid as one fan land a tone higher each
    ready.forEach(({ step, from, to }, i) => {
      chain = step.t === 'play' && step.stagger ? chain + 1 : 0;
      const pitch = semitones(Math.min(chain, 7) * 2);
      const { start, duration } = plan.steps[i]!;
      const known = step.card !== HIDDEN;
      const faceUp = known && step.faceUp !== false;
      const clone: Clone = {
        key: ++this.keys,
        t: step.t,
        card: step.card,
        zone: typeof step.to === 'string' ? step.to : step.to.zone,
        from,
        to,
        duration,
        upFirst: step.t === 'deal' ? false : step.t === 'flip' ? known && !faceUp : faceUp,
        upLast: faceUp,
        turnAt: step.t === 'deal' ? duration * 0.6 : 0,
        turnMs: step.t === 'deal' ? duration * 0.4 : duration,
        tilt: step.t === 'discard' && !reduced ? Math.random() * 8 - 4 : to.tilt,
        reduced,
        landed: false,
      };
      this.pending.push(clone);
      this.timers.push(
        setTimeout(() => {
          this.pending = this.pending.filter((c) => c !== clone);
          this.clones = [...this.clones, clone];
          this.onChange();
          takeOff(step.t, volume);
        }, start),
        setTimeout(() => {
          this.clones = this.clones.map((c) => (c.key === clone.key ? { ...c, landed: true } : c));
          this.onChange();
          touchDown(step.t, volume, o.quiet === true, pitch);
        }, start + duration),
      );
    });
    this.timers.push(setTimeout(this.finish, plan.total));
  }

  private pending: Clone[] = [];

  /** Every step to its end, now. Resolves the running promise. Safe to call at any time. */
  finish = (): void => {
    const end = this.end;
    if (!end) return;
    this.end = null;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.clones = [...this.clones, ...this.pending].map((c) => (c.landed ? c : { ...c, landed: true, cut: true }));
    this.pending = [];
    this.onChange();
    end();
  };

  release = (): void => {
    if (this.clones.length > 0) {
      this.settling = this.clones.filter((c) => c.landed && !c.cut && !c.reduced && c.card !== HIDDEN && c.t !== 'collect' && c.t !== 'flip');
      this.clones = this.clones.filter((c) => !c.landed);
      this.onChange();
    }
    if (this.clones.length === 0) this.leaveRooms();
  };

  leaveRooms = (): void => {
    this.rooms?.clear();
    this.rooms = null;
  };

  /** Looks every place up before anything moves; steps that lead nowhere drop out. */
  private resolve(steps: CardAnim[], reduced: boolean): { step: CardAnim; from: Spot; to: Spot }[] {
    const root = this.layer?.parentElement;
    if (!this.layer || !root) return [];
    if (reduced) settleTransitions(root);
    // Melds move over first: that can shift the whole table, and everything after this measures it.
    const rooms = (this.rooms = makeRoom(root, steps));
    const origin = this.layer.getBoundingClientRect();
    const out: { step: CardAnim; from: Spot; to: Spot }[] = [];
    for (const step of steps) {
      if (step.t === 'bounce') continue; // arrives with Speed
      const from = resolveZone(root, origin, step.from, widthOf('md'), step.card);
      const to = step.t === 'flip' ? from : from && (rooms.spotFor(step, origin) ?? resolveZone(root, origin, step.to, from.width));
      if (from && to) out.push({ step, from, to });
    }
    const deals = new Map<string, (typeof out)[number][]>();
    for (const r of out) {
      if (r.step.t !== 'deal' || typeof r.step.to !== 'string') continue;
      deals.set(r.step.to, [...(deals.get(r.step.to) ?? []), r]);
    }
    for (const [zone, list] of deals) {
      const offsets = dealSpread(root, zone, list.length, list[0]!.to.width);
      if (offsets) list.forEach((r, k) => (r.to = { ...r.to, x: r.to.x + offsets[k]! }));
    }
    if (!reduced) rooms.slide();
    return out;
  }
}

function takeOff(t: CardAnim['t'], volume: number): void {
  if (t === 'deal') sfx.play('slide', { volume: 0.45 * volume, pitch: 0.94 + Math.random() * 0.14 });
  else if (t === 'draw') sfx.play('slide', { volume: 0.8 * volume });
  else if (t === 'flip') sfx.play('flip', { volume });
  else if (t === 'collect') sfx.play('whoosh', { volume: 0.7 * volume });
}

function touchDown(t: CardAnim['t'], volume: number, quiet: boolean, pitch: number): void {
  if (t !== 'play' && t !== 'discard') return;
  sfx.play('place', { volume, pitch: t === 'discard' ? 0.84 : pitch });
  if (!quiet) haptics.light();
}

function Layer({ flight }: { flight: Flight }) {
  const [, redraw] = useState(0);
  const away = useRef(new Set<HTMLElement>());

  useLayoutEffect(() => {
    flight.onChange = () => redraw((n) => n + 1);
    return () => {
      flight.onChange = () => {};
      away.current.forEach((el) => el.removeAttribute('data-tc-away'));
      away.current.clear();
    };
  }, [flight]);

  // The card that took off hides in the same commit its clone appears in, and comes back when the clone goes.
  useLayoutEffect(() => {
    const now = new Set(flight.clones.map((c) => c.from.source).filter((el) => el !== null));
    away.current.forEach((el) => !now.has(el) && el.removeAttribute('data-tc-away'));
    now.forEach((el) => el.setAttribute('data-tc-away', ''));
    away.current = now;
  });

  // The real cards are in place now. One that is drawn a little off from where its copy landed (sorted into the hand,
  // squared up on the pile) slides over from there instead of jumping.
  const box = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const gone = flight.settling;
    flight.settling = [];
    const root = box.current?.parentElement;
    if (!root || gone.length === 0) return;
    const origin = box.current!.getBoundingClientRect();
    const moves = gone.flatMap((c) => {
      const el = findZone(root, c.zone)?.querySelector<HTMLElement>(`[data-tc-card="${c.card}"]`);
      return el ? [{ c, el, r: el.getBoundingClientRect() }] : [];
    });
    for (const { c, el, r } of moves) {
      const turned = el.closest('[data-tc-turned]') ? -1 : 1;
      const dx = turned * (origin.left + c.to.x - (r.left + r.width / 2));
      const dy = turned * (origin.top + c.to.y - (r.top + r.height / 2));
      const spin = c.tilt - Number(el.closest<HTMLElement>('[data-tc-tilt]')?.dataset.tcTilt ?? 0);
      if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(spin) < 0.5) continue;
      // `translate` and `rotate` leave `transform` alone, which belongs to the hand's layout and to a lifted card.
      const mover = el.closest<HTMLElement>('[data-hand-index]') ?? el;
      tween(mover, { translate: [`${dx}px ${dy}px`, '0px 0px'], rotate: [`${spin}deg`, '0deg'] }, { duration: SETTLE_MS, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
  });

  return (
    <div
      ref={(el) => {
        flight.layer = el;
        box.current = el;
      }}
      aria-hidden="true"
      data-tc-layer=""
      className="pointer-events-none absolute inset-0"
      style={{ zIndex: 50 }}
    >
      {flight.clones.map((c) => (
        <Flyer key={c.key} clone={c} />
      ))}
    </div>
  );
}

export function useCardAnimator(speed: Comfort['speed']): {
  run(a: CardAnim[], o?: RunOptions): Promise<void>;
  /** Finish everything now; the pending run() resolves. */
  skip(): void;
  /** Remove landed cards from the layer (call with the state swap). */
  release(): void;
  busy: boolean;
  /** Render once inside the table container, which must be position: relative and contain every zone. */
  layer: ReactNode;
} {
  const [flight] = useState(() => new Flight());
  const [busy, setBusy] = useState(false);
  flight.speed = speed;

  useLayoutEffect(() => {
    flight.onBusy = setBusy;
    return () => {
      flight.onBusy = () => {};
      flight.finish();
      flight.leaveRooms();
    };
  }, [flight]);

  const layer = useMemo(() => <Layer flight={flight} />, [flight]);
  return useMemo(() => ({ run: flight.run, skip: flight.finish, release: flight.release, busy, layer }), [flight, busy, layer]);
}
