// The pool: an otter on the bank and its reflection in the water. Used for my otter, my partner's and nothing else.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { cx } from '@/core/ui';
import { Otter, OtterReaction, describeOtter } from '@/kits/pet-otter-kit';
import type { OtterFace, OtterProfile, OtterStage } from '@/kits/pet-otter-kit';
import { nameOf } from './bridge';
import type { PoolPose } from './bridge';
import { effective } from './draft';
import type { DraftWorn } from './draft';
import { SLOT_ORDER } from './own';
import type { Worn } from './own';
import './pool.css';

/** How much of its square drawing an otter fills: the kit draws every stage in the same box, growing around one point. */
const GROWTH: Record<OtterStage, number> = { fluff: 0.72, paddler: 0.82, pocketer: 0.9, forager: 0.96, raftmate: 1, keystone: 1 };
/** Where the otter touches the ground (or the water), as a share of that box. A grown otter's feet reach lower. */
export const footOf = (pose: PoolPose, stage: OtterStage): number => (pose === 'sit' || pose === 'cheer' ? 0.625 + 0.335 * GROWTH[stage] : 0.72);
/** The largest box, up to `size`, in which a seated otter of this stage and a tall hat fit into `room` pixels above its feet. */
export const fitSize = (size: number, room: number, stage: OtterStage): number => Math.min(size, Math.floor(room / (0.9 * GROWTH[stage])));
const WATER = 0.38;
const LAND_MS = 90;

export const wearingLine = (worn: Worn): string => {
  const names = SLOT_ORDER.flatMap((slot) => (worn[slot] ? [nameOf(worn[slot])] : []));
  return `Wearing: ${names.length > 0 ? names.join(', ') : 'nothing'}`;
};

/** After "Surprise me" the pieces land one after another; at any other time everything shows at once. */
function useLanding(saved: Worn, draft: DraftWorn, cue: number, still: boolean): { shown: DraftWorn; landing: boolean } {
  const all = SLOT_ORDER.length;
  const [run, setRun] = useState({ cue, step: all, from: draft });
  if (run.cue !== cue) setRun({ cue, step: still ? all : 0, from: run.from });
  else if (run.step >= all && run.from !== draft) setRun({ ...run, from: draft });
  const landing = run.step < all;
  useEffect(() => {
    if (!landing) return;
    const timer = setTimeout(() => setRun((r) => ({ ...r, step: r.step + 1 })), LAND_MS);
    return () => clearTimeout(timer);
  }, [landing, run.step]);
  const shown = useMemo(() => {
    if (!landing) return draft;
    const next = effective(saved, draft);
    const was = effective(saved, run.from);
    return Object.fromEntries(SLOT_ORDER.map((slot, i) => [slot, (i < run.step ? next[slot] : was[slot]) ?? null])) as DraftWorn;
  }, [landing, run, saved, draft]);
  return { shown, landing };
}

const Reflection = memo(function Reflection({ profile, preview, pose, size, foot }: {
  profile: OtterProfile; preview: DraftWorn; pose: PoolPose; size: number; foot: number;
}): ReactNode {
  return (
    <div style={{ top: -(1 - foot) * size }}>
      <Otter look={profile.look} stage={profile.stage} keepBabyCoat={profile.keepBabyCoat ?? false} preview={preview} pose={pose} size={size} animate={false} label="" />
    </div>
  );
});

/** The line where water meets the bank. */
export function Rim({ className }: { className: string }): ReactNode {
  return (
    <svg className={className} viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-4 14 Q10 3 34 6 Q50 8 54 13 Q70 5 96 6 Q118 7 122 13 Q150 9 176 12 Q204 8 232 13 Q250 4 280 6 Q300 7 304 13 Q322 5 346 6 Q366 7 370 13 Q388 7 404 12 V15 Q300 18 200 16 T-4 16Z" />
    </svg>
  );
}

/** Reeds at the edges of the bank; each stem leans a little on its own time. */
const STEMS: readonly { x: number; h: number; lean: number; head: boolean }[] = [
  { x: 9, h: 46, lean: -5, head: false }, { x: 17, h: 66, lean: -2, head: true }, { x: 25, h: 54, lean: 4, head: false }, { x: 33, h: 60, lean: 6, head: true },
];
export function Reeds({ className }: { className: string }): ReactNode {
  return (
    <svg className={className} viewBox="0 0 44 74" aria-hidden="true">
      {STEMS.map(({ x, h, lean, head }, i) => (
        <g key={x} className="wd-stem" style={{ transformOrigin: `${x}px 74px`, animationDelay: `${-1.3 * i}s` }}>
          <path d={`M${x} 74 Q${x} ${74 - h / 2} ${x + lean} ${74 - h}`} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" />
          {head && <rect className="wd-reed-head" x={x + lean - 2.6} y={74 - h - 7} width={5.2} height={15} rx={2.6} />}
        </g>
      ))}
    </svg>
  );
}

function Glint({ x, y, delay }: { x: number; y: number; delay: number }): ReactNode {
  return (
    <svg className="wd-glint" viewBox="0 0 20 20" style={{ left: `${x * 100}%`, top: `${y * 100}%`, animationDelay: `${delay}s` }}>
      <path d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0Z" fill="currentColor" />
    </svg>
  );
}

const NO_DRAFT: DraftWorn = {};

export interface PoolSceneProps {
  profile: OtterProfile;
  height: number;
  size: number;
  pose?: PoolPose;
  preview?: DraftWorn;
  /** changes when a surprise lands */
  landCue?: number;
  /** changes when something was saved: a proud face for a moment */
  proudCue?: number;
  /** a chirp in this otter's voice when it is tapped, instead of a proud face */
  chirps?: boolean;
  quiet?: boolean;
  /** a line such as "Matching with Kombu: Twin-Tide Scarf"; glints appear with it */
  matching?: string | null;
  /** both phones draw the glints in the same places */
  glintSeed?: string;
  topLeft?: ReactNode;
  topRight?: ReactNode;
  bottomRight?: ReactNode;
}

export function PoolScene({
  profile, height, size: wanted, pose = 'sit', preview = NO_DRAFT, landCue = 0, proudCue = 0, chirps = false, quiet = false, matching, glintSeed = '',
  topLeft, topRight, bottomRight,
}: PoolSceneProps): ReactNode {
  const still = useReducedMotion();
  const { shown, landing } = useLanding(profile.look.worn, preview, landCue, still);
  const [face, setFace] = useState<OtterFace | undefined>();
  const [chirp, setChirp] = useState(0);
  const [chirping, setChirping] = useState(false);
  const mirror = useRef<HTMLDivElement>(null);
  const proud = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const beProud = (ms: number): void => {
    setFace('proud');
    clearTimeout(proud.current);
    proud.current = setTimeout(() => setFace(undefined), ms);
  };
  useEffect(() => () => clearTimeout(proud.current), []);
  const lastProud = useRef(proudCue);
  useEffect(() => {
    if (lastProud.current !== proudCue) beProud(1200);
    lastProud.current = proudCue;
  }, [proudCue]);

  // Every change of outfit sends one ring across the water and makes the reflection shiver.
  const outfit = JSON.stringify([effective(profile.look.worn, shown), profile.look.coat]);
  const [ring, setRing] = useState(0);
  const lastOutfit = useRef(outfit);
  useEffect(() => {
    if (lastOutfit.current === outfit) return;
    lastOutfit.current = outfit;
    if (still) return;
    setRing((n) => n + 1);
    mirror.current?.animate?.(
      [0, 3, -3, 2, 0].map((x) => ({ transform: `translateX(calc(-50% + ${x}px)) skewX(${x}deg)` })), { duration: 400, easing: 'ease-in-out' },
    );
  }, [outfit, still]);

  const glints = useMemo(() => {
    const r = rng(glintSeed);
    return [0, 1, 2, 3, 4].map((i) => ({ x: (i < 3 ? 0.14 : 0.68) + r.range(0, 0.16), y: r.range(0.2, 0.62), delay: -r.range(0, 2.4) }));
  }, [glintSeed]);

  const drawnPose = landing ? 'cheer' : pose;
  const shore = height * (1 - WATER);
  const size = fitSize(wanted, shore - 2, profile.stage);
  const foot = footOf(drawnPose, profile.stage);
  const top = shore - foot * size + 6;
  const label = `${describeOtter(profile, drawnPose)}. ${wearingLine(effective(profile.look.worn, preview))}`;
  return (
    <section className="wd-scene" style={{ ['--wd-h' as string]: `${height}px` }} data-moving={still ? undefined : ''} aria-label="The Looking Pool">
      <svg className="wd-hill" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 V34 Q60 8 130 26 T270 20 T400 30 V60Z" fill="currentColor" /></svg>
      <Reeds className="wd-reeds" />
      <Reeds className="wd-reeds wd-reeds-far" />
      <div className="wd-water" aria-hidden="true" />
      <div aria-hidden="true">
        <span className="wd-ring" />
        <span className="wd-ring" data-second="" />
        {ring > 0 && <span key={ring} className="wd-ring" data-now="" />}
      </div>
      {wanted >= 140 && (
        <div ref={mirror} className="wd-mirror" aria-hidden="true" inert style={{ top: shore + 2, width: size, height: size * 0.45 }}>
          <Reflection profile={profile} preview={shown} pose={drawnPose} size={size} foot={foot} />
        </div>
      )}
      <Rim className="wd-rim" />
      <div className="wd-otter" style={{ top, width: size, height: size }}>
        {chirping
          ? <OtterReaction key={chirp} memberId={profile.memberId} call="chirp" size={size} silent={quiet} onDone={() => setChirping(false)} />
          : (
            <Otter memberId={profile.memberId} pose={drawnPose} face={face} size={size} preview={shown} loft={0.5} label={label}
              onTap={() => {
                if (chirps) {
                  setChirp((n) => n + 1);
                  setChirping(true);
                } else beProud(1000);
              }} />
          )}
      </div>
      {matching && <div aria-hidden="true">{glints.map((g, i) => <Glint key={i} {...g} />)}</div>}
      {topLeft && <div className="absolute left-2 top-2">{topLeft}</div>}
      {topRight && <div className="absolute right-2 top-2">{topRight}</div>}
      {bottomRight && <div className="absolute bottom-2 right-2">{bottomRight}</div>}
      {matching && (
        <p className={cx('absolute bottom-2 left-2 m-0 rounded-control bg-together-soft px-3 py-1.5 text-sm font-bold text-together', !still && 'wd-slide-in')} style={{ maxWidth: 'calc(100% - 4.75rem)' }}>
          {matching}
        </p>
      )}
    </section>
  );
}
