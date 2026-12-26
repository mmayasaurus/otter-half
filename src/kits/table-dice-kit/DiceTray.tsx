// The tray: dice in slot order, holds, and the tumble. It shows committed values only and never makes one up —
// the faces that flicker while dice are in the air come from a fixed pattern in timeline.ts.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { useComfort, type Comfort } from '@/kits/table-core-kit';
import { breathe, fadeIn, flipHalf, nudge, pop, tumble as tumbleDie, wobble, type Stop } from './animate';
import { DICE_COPY } from './copy';
import { dieLabel } from './Die';
import { isDieValue } from './DieArt';
import { DieShape } from './DieShape';
import { useDiceNumerals } from './settings';
import { diceSkin } from './skins';
import { playLanding, playRattle } from './sound';
import {
  FACE_TICK_MS, FADE_MS, FADE_SETTLE_MS, FLIP_HALF_MS, FLIP_STAGGER_MS, POP_MS,
  clickAt, cosmeticFaces, cosmeticSides, freeSlots, landAt, restingTilt, revealedSlots, speedOf, spinOf,
} from './timeline';
import { BLANK, HIDDEN, MAX_DICE, type DiceSkinId } from './types';

export interface DiceTrayProps {
  /** Committed values only; 1 to 6 in one row, up to 12 in two. */
  dice: number[];
  held?: boolean[];
  locked?: boolean[];
  selectable?: boolean[];
  glow?: boolean[];
  ghostHeld?: boolean[];
  /** True: tumble the free dice to `dice`, then call `onSettled`. */
  rolling?: boolean;
  /** Identity of the roll being shown: the match's roll count, the same on both phones. Not the commit number. */
  rollId?: string | number;
  /**
   * The roll's commit is in flight: wobble and show no new values. Until this ends or `rolling` starts, the tray
   * keeps the faces it had, whatever `dice` says: a value must never be seen and then change.
   */
  shaking?: boolean;
  /** Tap on a free, selectable die. */
  onToggle?(i: number): void;
  /** Tap on a die that cannot be toggled right now. */
  onWhy?(i: number): void;
  /** Exactly once per tumble. */
  onSettled?(): void;
  /** Caption under a held die. Default "held". */
  heldLabel?: string;
  skin?: DiceSkinId;
  /** Fixed die size in px instead of fitting the width. */
  size?: number;
  /** Default: the viewing member's comfort speed. */
  speed?: Comfort['speed'];
  /** Default true. Device sound and haptic preferences still apply. */
  sound?: boolean;
  /** Also announce the settled roll in a polite live region. Default false. */
  announce?: boolean;
  /** Accessible name of the group. Default "Dice". */
  label?: string;
}

/** Dice per row when they fit, and how many once the container is too narrow for 44 px dice in one row. */
const FIT: Record<number, string> = {
  1: '[--cols:1]',
  2: '[--cols:2] @max-[98px]:[--cols:1]',
  3: '[--cols:3] @max-[152px]:[--cols:2]',
  4: '[--cols:4] @max-[206px]:[--cols:2]',
  5: '[--cols:5] @max-[260px]:[--cols:3]',
  6: '[--cols:6] @max-[314px]:[--cols:3]',
  7: '[--cols:4]', 8: '[--cols:4]', 9: '[--cols:5]', 10: '[--cols:5]', 11: '[--cols:6]', 12: '[--cols:6]',
};
const FITTED = 'clamp(44px, calc((100cqw - (var(--cols) - 1) * 10px) / var(--cols)), 72px)';

/** What a tumble shows while it runs. Null when the tray is at rest. */
interface InFlight {
  /** The face each slot shows instead of its value; null once it has landed. */
  faces: (number | null)[];
  air: boolean[];
  /** Reduced motion: the old face lying under the new one. */
  under: (number | null)[];
}

interface Run {
  settled: boolean;
  timers: ReturnType<typeof setTimeout>[];
  frame: number | null;
  stops: Stop[];
}

const NOTHING_HIDDEN: ReadonlySet<number> = new Set();

function halt(run: Run): void {
  run.timers.forEach(clearTimeout);
  if (run.frame !== null) cancelAnimationFrame(run.frame);
  run.stops.forEach((stop) => stop());
  run.timers = [];
  run.stops = [];
  run.frame = null;
}

const newRun = (): Run => ({ settled: false, timers: [], frame: null, stops: [] });

export function DiceTray(props: DiceTrayProps): ReactElement {
  const {
    held, locked, selectable, glow, ghostHeld, rolling = false, rollId, shaking = false, onToggle, onWhy,
    heldLabel = DICE_COPY.held, skin, size, sound = true, announce = false, label = 'Dice',
  } = props;
  const [comfort] = useComfort();
  const [numerals] = useDiceNumerals();
  const reduced = useReducedMotion();
  const speed = speedOf(props.speed ?? comfort.speed);
  const skinId = diceSkin(skin ?? comfort.diceSkin).id;

  const given = props.dice;
  const incoming = given.slice(0, MAX_DICE).map((v) => (isDieValue(v) ? v : BLANK));
  /** What the tray showed the last time it was at rest. */
  const rest = useRef<{ dice: number[]; tilts: number[] }>({ dice: incoming, tilts: [] });
  const waiting = shaking && !rolling;
  const dice = waiting ? rest.current.dice : incoming;
  const diceKey = dice.join();
  const free = freeSlots(dice, held, locked);
  const badInput = given.length > MAX_DICE || given.some((v) => !isDieValue(v));

  const [flight, setFlight] = useState<InFlight | null>(null);
  const [covered, setCovered] = useState<ReadonlySet<number>>(NOTHING_HIDDEN);
  const [said, setSaid] = useState('');

  const hops = useRef<(HTMLSpanElement | null)[]>([]);
  const spins = useRef<(HTMLSpanElement | null)[]>([]);
  const run = useRef<Run | null>(null);
  const flips = useRef<Run>(newRun());
  const nudging = useRef<Stop | null>(null);

  const tiltOf = (i: number): number =>
    dice[i]! >= 1 && !held?.[i] && !locked?.[i] ? (waiting ? rest.current.tilts[i] : undefined) ?? restingTilt(i, rollId) : 0;

  // Timers and effects read the newest props through this, so a re-render never has to restart a tumble.
  const latest = useRef({ props, dice, sound });
  useLayoutEffect(() => {
    latest.current = { props, dice, sound };
  });

  useEffect(() => {
    if (import.meta.env?.DEV && badInput) {
      console.warn(`table-dice-kit: DiceTray shows at most ${MAX_DICE} dice with whole values from -1 to 20; got`, given);
    }
    // The values themselves are the trigger, not the array's identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [badInput, diceKey]);

  // ---- the tumble -----------------------------------------------------------------------------------------
  // Starts on mount, on the rising edge of `rolling` and on a new `rollId`; ends early when `rolling` drops.
  useLayoutEffect(() => {
    const settle = (r: Run): void => {
      if (r.settled) return;
      r.settled = true;
      halt(r);
      setFlight(null);
      const { props: p, dice: shown } = latest.current;
      if (p.announce) {
        const heldNow = shown.filter((v, i) => v >= 1 && (p.held?.[i] || p.locked?.[i]));
        const thrown = shown.filter((v, i) => v >= 1 && !p.held?.[i] && !p.locked?.[i]);
        setSaid(`Rolled ${thrown.length > 0 ? thrown.join(', ') : 'nothing new'}.${heldNow.length > 0 ? ` Held: ${heldNow.join(', ')}.` : ''}`);
      }
      p.onSettled?.();
    };

    if (!rolling) {
      const interrupted = run.current;
      run.current = null;
      if (interrupted) settle(interrupted);
      return;
    }

    const r = newRun();
    run.current = r;
    halt(flips.current);
    setCovered(NOTHING_HIDDEN);
    setSaid('');
    const now = latest.current.dice;
    const slots = freeSlots(now, latest.current.props.held, latest.current.props.locked);
    const muted = !latest.current.sound;

    if (speed === null || slots.length === 0) {
      setFlight(null);
      r.frame = requestAnimationFrame(() => settle(r));
      return () => halt(r);
    }

    haptics.light();
    const before = rest.current;

    if (reduced) {
      setFlight({ faces: now.map(() => null), air: now.map(() => false), under: now.map((_, i) => (slots.includes(i) ? before.dice[i] ?? null : null)) });
      if (!muted) sfx.play('place', { volume: 0.3 });
      r.stops.push(...slots.map((i) => fadeIn(spins.current[i], FADE_MS)));
      r.timers.push(setTimeout(() => settle(r), FADE_SETTLE_MS));
      return () => halt(r);
    }

    const sides = cosmeticSides(now);
    const flicker = new Map<number, number[]>();
    slots.forEach((i, j) => {
      if (now[i] !== HIDDEN) flicker.set(i, cosmeticFaces(j, Math.ceil(landAt(j, speed) / FACE_TICK_MS), sides, now[i]));
    });
    setFlight({
      faces: now.map((_, i) => flicker.get(i)?.[0] ?? null),
      air: now.map((_, i) => slots.includes(i)),
      under: now.map(() => null),
    });

    const last = landAt(slots.length - 1, speed);
    slots.forEach((i, j) => {
      const lands = landAt(j, speed);
      // The wrapper already sits at the new resting tilt, so the spin starts from wherever the die lay before.
      const stopSpin = tumbleDie(hops.current[i], spins.current[i], (before.tilts[i] ?? 0) - restingTilt(i, rollId), spinOf(j), lands);
      r.stops.push(stopSpin);
      flicker.get(i)?.slice(1).forEach((face, k) => {
        r.timers.push(setTimeout(() => {
          setFlight((f) => f && { ...f, faces: f.faces.map((v, s) => (s === i ? face : v)) });
        }, (k + 1) * FACE_TICK_MS));
      });
      r.timers.push(setTimeout(() => {
        stopSpin();
        r.stops.push(pop(hops.current[i], POP_MS / speed));
        setFlight((f) => f && { ...f, faces: f.faces.map((v, s) => (s === i ? null : v)), air: f.air.map((v, s) => s !== i && v) });
      }, lands));
      if (!muted) r.timers.push(setTimeout(() => playLanding(j), clickAt(j, speed)));
    });
    if (!muted) r.stops.push(playRattle(last, slots.length));
    r.timers.push(setTimeout(() => {
      haptics.tap();
      settle(r);
    }, last + POP_MS / speed));
    return () => halt(r);
    // Only these two start or stop a tumble; everything else is read when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling, rollId]);

  // ---- hidden dice turned up ------------------------------------------------------------------------------
  useLayoutEffect(() => {
    const turned = rolling ? [] : revealedSlots(rest.current.dice, dice);
    if (turned.length === 0 || speed === null) return;
    const f = flips.current;
    halt(f);
    setCovered(new Set(turned));
    turned.forEach((i, k) => {
      const at = (k * FLIP_STAGGER_MS) / speed;
      const half = FLIP_HALF_MS / speed;
      const uncover = (): void => setCovered((c) => new Set([...c].filter((s) => s !== i)));
      f.timers.push(setTimeout(() => {
        if (latest.current.sound) sfx.play('flip', { volume: 0.4 });
        if (reduced) {
          uncover();
          f.stops.push(fadeIn(spins.current[i], FADE_MS));
        } else f.stops.push(flipHalf(hops.current[i], 'shut', half));
      }, at));
      if (!reduced) {
        f.timers.push(setTimeout(() => {
          uncover();
          f.stops.push(flipHalf(hops.current[i], 'open', half));
        }, at + half));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diceKey, rolling]);

  useEffect(() => {
    const f = flips.current;
    return () => {
      halt(f);
      setCovered(NOTHING_HIDDEN);
      nudging.current?.();
    };
  }, []);

  // ---- waiting for the commit -----------------------------------------------------------------------------
  const loose = dice.flatMap((_, i) => (!held?.[i] && !locked?.[i] ? [i] : [])).join();
  useLayoutEffect(() => {
    if (!waiting || loose === '') return;
    const stops = loose.split(',').map((s, j) => {
      const el = spins.current[Number(s)];
      return reduced || speed === null ? breathe(el) : wobble(el, j);
    });
    return () => stops.forEach((stop) => stop());
  }, [waiting, loose, reduced, speed]);

  // Last on purpose: the effects above compare against what the tray showed before this render.
  useLayoutEffect(() => {
    rest.current = { dice, tilts: dice.map((_, i) => tiltOf(i)) };
  });

  // ---- taps -----------------------------------------------------------------------------------------------
  const canToggle = (i: number): boolean =>
    onToggle !== undefined && !rolling && !shaking && !locked?.[i] && selectable?.[i] !== false && dice[i]! >= 1;

  const tap = (i: number): void => {
    if (waiting) return;
    if (canToggle(i)) {
      if (sound) sfx.play('tap', { pitch: held?.[i] ? 0.9 : 1.2 });
      haptics.tap();
      onToggle!(i);
      return;
    }
    onWhy?.(i);
    if (!reduced && speed !== null && !flight?.air[i]) {
      nudging.current?.();
      nudging.current = nudge(hops.current[i]);
    }
  };

  const tappable = onToggle !== undefined || onWhy !== undefined;
  const still = reduced || speed === null;
  const count = dice.length;
  const cellHeight = 'calc(var(--die) + 8px + 1.125rem)'; // die + hold drop + caption
  const row: CSSProperties & { '--die': string } = {
    '--die': size === undefined ? FITTED : `${size}px`,
    ...(size === undefined ? {} : { '--cols': count <= 6 ? count : Math.ceil(count / 2) }),
    // Half a pixel of slack, so rounding never pushes the last die of a full row onto the next one.
    width: 'calc(var(--cols) * var(--die) + (var(--cols) - 1) * 10px + 0.5px)',
  };

  return (
    <div role="group" aria-label={label} className={cx('w-full', size === undefined && '@container')}>
      <div className={cx('mx-auto flex max-w-full flex-wrap justify-center gap-x-[10px]', size === undefined && FIT[count === 0 ? 5 : count])} style={row}>
        {count === 0 && <div style={{ height: cellHeight }} />}
        {dice.map((value, i) => {
          const isLocked = locked?.[i] === true;
          const isHeld = held?.[i] === true && !isLocked && value !== BLANK;
          const shown = covered.has(i) ? HIDDEN : flight?.faces[i] ?? value;
          const air = flight?.air[i] === true;
          const name = air ? `die ${i + 1}, rolling` : dieLabel(covered.has(i) ? HIDDEN : value, { position: i + 1, held: isHeld, locked: isLocked });
          const shape = (
            <DieShape
              value={shown}
              skin={skinId}
              numerals={numerals}
              held={isHeld}
              locked={isLocked}
              glow={glow?.[i] === true && !air}
              ghostHeld={ghostHeld?.[i] === true && value !== BLANK}
              tilt={covered.has(i) ? 0 : tiltOf(i)}
              airborne={air}
              under={flight?.under[i]}
              still={still}
              hopRef={(el) => {
                hops.current[i] = el;
              }}
              spinRef={(el) => {
                spins.current[i] = el;
              }}
            />
          );
          return (
            <div key={i} className="relative" style={{ width: 'var(--die)', height: cellHeight }} data-slot={i} data-value={value}>
              {tappable ? (
                <button
                  type="button"
                  // Flex, because a plain button centres its content: the die would sit 4 px low and touch the caption.
                  className="flex w-full items-start rounded-[1rem]"
                  style={{ height: 'calc(var(--die) + 8px)' }}
                  aria-label={name}
                  aria-pressed={isHeld}
                  aria-disabled={canToggle(i) ? undefined : true}
                  onClick={() => tap(i)}
                >
                  {shape}
                </button>
              ) : (
                <span role="img" aria-label={name} className="block" style={{ height: 'calc(var(--die) + 8px)' }}>
                  {shape}
                </span>
              )}
              {(isHeld || isLocked) && (
                <span className="block truncate pt-0.5 text-center text-[0.6875rem] font-bold leading-4 text-ink-2" aria-hidden="true">
                  {isLocked ? DICE_COPY.kept : heldLabel}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {announce && (
        <p className="sr-only" role="status" aria-live="polite">
          {said}
        </p>
      )}
    </div>
  );
}
