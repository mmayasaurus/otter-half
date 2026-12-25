// A single die. Use DiceTray for a roll with sound and a settled callback; Die is for one-off dice and accents.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useComfort } from '@/kits/table-core-kit';
import { breathe, pop, tumbleOn, type Stop } from './animate';
import { isDieValue } from './DieArt';
import { DieShape } from './DieShape';
import { useDiceNumerals } from './settings';
import { diceSkin } from './skins';
import { FACE_TICK_MS, POP_MS, cosmeticFaces, cosmeticSides, speedOf } from './timeline';
import { BLANK, HIDDEN, type DiceSkinId } from './types';

export interface DieProps {
  /** 1..sides · BLANK (0) empty slot · HIDDEN (-1) face down. */
  value: number;
  /** Lock badge, ring and an 8 px drop. */
  held?: boolean;
  /** Set aside for good this turn: grey lock badge, dimmed, not tappable. */
  locked?: boolean;
  /** True: tumble in place until it goes false, then settle on `value`. */
  rolling?: boolean;
  /** CSS px. Default 56. */
  size?: number;
  /** Default: the viewing member's own skin. */
  skin?: DiceSkinId;
  dimmed?: boolean;
  /** A soft highlight: a scoring die, the luckiest roll. */
  glow?: boolean;
  /** Dashed ring: the partner is considering holding this one. */
  ghostHeld?: boolean;
  /** Replaces the generated accessible name. */
  label?: string;
  /** Present: the die is a real button. */
  onTap?(): void;
}

/** "die showing 4, held" — and with a position, "die 2, showing 4, held". */
export function dieLabel(value: number, o: { position?: number; held?: boolean; locked?: boolean } = {}): string {
  const at = o.position === undefined ? null : `die ${o.position}`;
  if (value === HIDDEN) return at ? `${at}, hidden` : 'hidden die';
  if (value < 1 || !isDieValue(value)) return at ? `${at}, empty` : 'empty';
  const state = o.locked ? ', kept' : o.held ? ', held' : '';
  return `${at ? `${at}, ` : 'die '}showing ${value}${state}`;
}

export function Die({
  value, held, locked, rolling, size = 56, skin, dimmed, glow, ghostHeld, label, onTap,
}: DieProps): ReactElement {
  const [comfort] = useComfort();
  const [numerals] = useDiceNumerals();
  const still = useReducedMotion() || speedOf(comfort.speed) === null;
  const hop = useRef<HTMLSpanElement>(null);
  const spin = useRef<HTMLSpanElement>(null);
  const [flicker, setFlicker] = useState<number | null>(null);
  const wasRolling = useRef(false);
  const popping = useRef<Stop | null>(null);

  const turning = rolling === true;
  const facesShow = value !== HIDDEN; // a face-down die tumbles face down
  const sides = cosmeticSides([value]);

  useLayoutEffect(() => {
    if (!turning) {
      if (wasRolling.current && !still) popping.current = pop(hop.current, POP_MS);
      wasRolling.current = false;
      return;
    }
    wasRolling.current = true;
    popping.current?.();
    if (still) return breathe(spin.current);
    const stop = tumbleOn(hop.current, spin.current);
    if (!facesShow) return stop;
    // A fixed run of faces, repeated for as long as the roll lasts.
    const faces = cosmeticFaces(0, sides * 2, sides);
    let tick = 0;
    setFlicker(faces[0]!);
    const timer = setInterval(() => setFlicker(faces[++tick % faces.length]!), FACE_TICK_MS);
    return () => {
      clearInterval(timer);
      setFlicker(null);
      stop();
    };
  }, [turning, still, facesShow, sides]);

  useEffect(() => () => popping.current?.(), []);

  const tappable = onTap !== undefined && !locked && !turning;
  const shape = (
    <DieShape
      value={turning && flicker !== null ? flicker : value}
      skin={diceSkin(skin ?? comfort.diceSkin).id}
      numerals={numerals}
      held={held && !turning}
      locked={locked && !turning}
      dimmed={dimmed}
      glow={glow}
      ghostHeld={ghostHeld}
      airborne={turning && !still}
      still={still}
      hopRef={hop}
      spinRef={spin}
    />
  );
  const name = label ?? (turning ? 'die, rolling' : dieLabel(value, { held, locked }));
  const box: CSSProperties & { '--die': string } = { '--die': `${size}px`, width: size, height: size };
  if (onTap) {
    return (
      <button
        type="button"
        // A small die still gets a 44 px touch area.
        className="relative block shrink-0 rounded-[22%] before:absolute before:left-1/2 before:top-1/2 before:size-full before:min-h-11 before:min-w-11 before:-translate-x-1/2 before:-translate-y-1/2"
        style={box}
        aria-label={name}
        aria-pressed={held === true}
        aria-disabled={tappable ? undefined : true}
        onClick={tappable ? () => onTap() : undefined}
      >
        {shape}
      </button>
    );
  }
  return (
    <span role="img" aria-label={name} className="relative block shrink-0" style={box} data-value={value === BLANK ? undefined : value}>
      {shape}
    </span>
  );
}
