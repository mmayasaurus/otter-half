// The jar itself, with every piece not yet turned over lying in it (spec 4.7, 8). Decorative and numberless.
import { useEffect, useId, useMemo, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import type { ThanksView } from '@/kits/us-common-kit';
import './jar.css';
import { GlassArt } from './Glass';
import { jarLabel, pileOf, type Slot } from './pile';

const BODY = 'M68 52C68 66 34 68 32 96V196Q32 224 60 224H140Q168 224 168 196V96C166 68 132 66 132 52Z';

/** Drawn a little larger than its slot (0.5 would be exact), so a full jar is a heap and not a pattern. */
const HEAP = 0.68;
/** Pale glass inside pale glass needs an outline to be seen. */
export const GLASS_EDGE = 'color-mix(in oklab, var(--oh-cove) 58%, var(--oh-surface))';

/** How long tipping takes from the tap to the last piece leaving, however full the jar is. */
export const TIP_MS = 950;
export const TUMBLE_S = 0.42;
/** Seconds before a piece sets off, top of the heap first; the last one still clears the neck within TIP_MS. */
export const tumbleDelay = (fromTop: number, count: number): number => 0.2 + (count > 1 ? fromTop / (count - 1) : 0) * (TIP_MS / 1000 - 0.05 - 0.2 - TUMBLE_S);

export interface JarVesselProps {
  pieces: readonly ThanksView[];
  height?: number;
  /** Cork off and beside the jar. */
  open?: boolean;
  /** A gentle rock, while a pour is offered. */
  rocking?: boolean;
  /** Tipped over, glass tumbling out. */
  tipping?: boolean;
  /** Pieces to drop in from the rim even though they were there when the jar appeared. */
  dropIds?: readonly string[];
  onLand?(ids: string[]): void;
}

/** Ids that arrived after the jar was first drawn, so they can fall in. */
function useArrivals(slots: Slot[], dropIds: readonly string[], onLand?: (ids: string[]) => void): ReadonlySet<string> {
  const known = useRef<Set<string> | null>(null);
  const [falling, setFalling] = useState<ReadonlySet<string>>(() => new Set(dropIds));
  const land = useRef(onLand);
  useEffect(() => {
    land.current = onLand;
  });
  useEffect(() => {
    const ids = slots.map((s) => s.id);
    const first = known.current === null;
    const fresh = first ? ids.filter((id) => dropIds.includes(id)) : ids.filter((id) => !known.current?.has(id));
    known.current = new Set([...(known.current ?? []), ...ids]);
    if (!fresh.length) return;
    setFalling((old) => new Set([...old, ...fresh]));
    land.current?.(fresh);
  }, [slots, dropIds]);
  return falling;
}

const nearestTwo = (slot: Slot, all: Slot[]): string[] =>
  all.filter((s) => s.id !== slot.id).sort((a, b) => Math.hypot(a.x - slot.x, a.y - slot.y) - Math.hypot(b.x - slot.x, b.y - slot.y)).slice(0, 2).map((s) => s.id);

const NONE: readonly string[] = [];

export function JarVessel({ pieces, height = 220, open = false, rocking = false, tipping = false, dropIds = NONE, onLand }: JarVesselProps): ReactElement {
  const reduced = useReducedMotion();
  const clip = `usjc${useId().replace(/[^\w-]/g, '')}`;
  const { slots, brimming } = useMemo(() => pileOf(pieces), [pieces]);
  const falling = useArrivals(slots, dropIds, onLand);
  const jiggling = useMemo(() => new Set(slots.filter((s) => falling.has(s.id)).flatMap((s) => nearestTwo(s, slots))), [slots, falling]);

  return (
    <div className={rocking && !tipping ? 'usj-rock' : undefined} style={{ height, width: (height * 250) / 240 }}>
      <motion.svg
        viewBox="-25 0 250 240"
        width="100%"
        height="100%"
        overflow="visible"
        role="img"
        aria-label={jarLabel(slots.length, brimming)}
        animate={tipping && !reduced ? { rotate: 115 } : { rotate: 0 }}
        transition={{ duration: 0.5, ease: 'easeInOut' }}
      >
        <defs>
          <clipPath id={clip}><path d={BODY} /></clipPath>
        </defs>
        {tipping ? null : <ellipse cx="100" cy="226" rx="72" ry="7" fill="var(--oh-ink)" opacity="0.1" />}
        <path d={BODY} fill="color-mix(in oklab, var(--oh-cove-soft) 62%, var(--oh-surface))" />
        {slots.map((s, i) => {
          // In and out through the neck: the turn of a piece sits inside its movement, so it never crosses the glass.
          const drop = falling.has(s.id) && !reduced;
          return (
            <g key={s.id} transform={`translate(${s.x} ${s.y})`}>
              <motion.g
                initial={drop ? { x: 100 - s.x, y: 40 - s.y, opacity: 1 } : false}
                animate={
                  tipping && !reduced
                    ? { x: [0, (100 - s.x) * 0.85, 100 - s.x + ((i % 5) - 2) * 14], y: [0, 48 - s.y, -s.y - 60], opacity: [1, 1, 0] }
                    : jiggling.has(s.id) && !reduced
                      ? { x: [0, 2, -2, 0], y: 0 }
                      : { x: 0, y: 0, opacity: 1 }
                }
                transition={tipping ? { duration: TUMBLE_S, delay: tumbleDelay(slots.length - 1 - i, slots.length) } : drop ? { type: 'spring', stiffness: 320, damping: 18 } : { duration: 0.32, delay: 0.16 }}
              >
                <g transform={`rotate(${s.rot})`}><GlassArt seed={s.id} radius={s.size * HEAP} frosted edge={GLASS_EDGE} /></g>
              </motion.g>
            </g>
          );
        })}
        {brimming ? <path d="M70 66Q100 54 130 66" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="5" strokeLinecap="round" /> : null}
        {/* The glass in front: walls, a highlight, the neck and its cord. */}
        <path d={BODY} fill="var(--oh-cove)" fillOpacity="0.07" stroke="color-mix(in oklab, var(--oh-cove) 72%, var(--oh-surface))" strokeWidth="4" strokeLinejoin="round" />
        <path d="M46 102V188Q46 204 54 210" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="6" strokeLinecap="round" />
        <path d="M154 104V150" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
        <g clipPath={`url(#${clip})`}>
          <path className="usj-sheen" d="M40 240L92 40H124L72 240Z" fill="#fff" opacity="0.25" style={{ transform: 'translateX(-190px)' }} />
        </g>
        <rect x="60" y="38" width="80" height="15" rx="7.5" fill="color-mix(in oklab, var(--oh-cove-soft) 70%, var(--oh-surface))" stroke="color-mix(in oklab, var(--oh-cove) 72%, var(--oh-surface))" strokeWidth="4" />
        <path d="M67 61Q100 72 133 61" fill="none" stroke="var(--oh-shell)" strokeWidth="4" strokeLinecap="round" />
        <path d="M126 64C132 72 128 80 136 86M126 64C122 74 126 80 122 88" fill="none" stroke="var(--oh-shell)" strokeWidth="3" strokeLinecap="round" />
        {tipping ? null : (
          <g transform={open ? 'translate(192 208) rotate(74)' : 'translate(100 27)'}>
            <path d="M-26 -12Q-26 -16 -22 -16H22Q26 -16 26 -12L22 11Q22 14 18 14H-18Q-22 14 -22 11Z" fill="color-mix(in oklab, var(--oh-play) 34%, var(--oh-shell-soft))" stroke="color-mix(in oklab, var(--oh-play) 66%, var(--oh-ink))" strokeWidth="3" strokeLinejoin="round" />
            <path d="M-13 -6H-7M3 -2H10M-8 5H-2" stroke="color-mix(in oklab, var(--oh-play) 66%, var(--oh-ink))" strokeOpacity="0.55" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        )}
      </motion.svg>
    </div>
  );
}
