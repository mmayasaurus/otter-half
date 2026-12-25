// The garden under the Float: a strip of surface with both otters, a water column, and one holdfast per stalk.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { motion } from 'motion/react';
import { haptics, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { Otter, OtterPair } from '@/kits/pet-otter-kit';
import type { MemberId, PairScene } from '@/kits/pet-otter-kit';
import { MoonGlyph, backdropTide, useCoveClock } from '@/kits/pet-world-kit';
import { seeded } from '../logic/text';
import type { Growing } from '../logic/useGarden';
import { sceneLabel, stalkLabel } from '../logic/words';
import { SandPuff } from './SandPuff';
import { Stalk } from './Stalk';
import { SEABED, SURFACE, matWidth, placeStalks, sceneHeight } from './geometry';
import './garden.css';

/** Width of an element, and the height the viewport allows. */
function useBox(): [RefObject<HTMLDivElement | null>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState(() => ({ w: Math.min(typeof window === 'undefined' ? 390 : window.innerWidth, 640), h: sceneHeight(typeof window === 'undefined' ? 780 : window.innerHeight) }));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const next = { w: Math.round(el.clientWidth), h: sceneHeight(window.innerHeight) };
      if (next.w > 0) setBox((cur) => (cur.w === next.w && cur.h === next.h ? cur : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    window.addEventListener('resize', measure);
    return () => { watch.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  return [ref, box];
}

const wave = (w: number, y: number, amp: number, phase: number): string => {
  const step = w / 6;
  let d = `M0 ${y}`;
  for (let i = 0; i < 6; i++) d += `Q${(i + 0.5) * step} ${y + ((i + phase) % 2 ? amp : -amp)} ${(i + 1) * step} ${y}`;
  return d;
};

/** px: wide enough to tell the two otters apart, low enough to leave the sky */
const PAIR = 150;

export interface GardenSceneProps {
  growing: readonly Growing[];
  canopyCount: number;
  me: MemberId;
  paired: boolean;
  /** what the otters are up to right now */
  mood?: PairScene;
  /** play the planting moment for this holdfast */
  planting?: string;
  onPlanted?(): void;
  /** first bulb per stalk that lit while the scene was open */
  fresh?: Readonly<Record<string, number>>;
  /** the stalk that just broke the surface */
  ripple?: string;
  onOpen(id: string): void;
  /** the empty garden's guest, standing on the sand */
  children?: ReactNode;
}

export function GardenScene({ growing, canopyCount, me, paired, mood = 'float', planting, onPlanted, fresh, ripple, onOpen, children }: GardenSceneProps): ReactNode {
  const [ref, { w, h }] = useBox();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion();
  const [{ hemisphere }] = useCoveSettings();
  const clock = useCoveClock(hemisphere);
  const dark = clock.timeOfDay === 'dusk' || clock.timeOfDay === 'night';
  const surface = SURFACE * h;
  const bed = SEABED * h;
  const places = useMemo(() => placeStalks(growing.map((g) => g.item.id), w, h), [growing, w, h]);
  const byId = useMemo(() => new Map(growing.map((g) => [g.item.id, g])), [growing]);
  const mat = matWidth(canopyCount, w);
  const tide = { low: 3, mid: 0, high: -3 }[backdropTide(clock.tide.level)];

  const [landed, setLanded] = useState(false);
  const target = planting ? places.find((p) => p.id === planting) : undefined;
  const land = (): void => {
    if (landed) return;
    setLanded(true);
    haptics.light();
    onPlanted?.();
  };
  const landRef = useRef(land);
  landRef.current = land;
  const waiting = target !== undefined && !landed;
  useEffect(() => {
    if (waiting && reduced) landRef.current();
  }, [waiting, reduced]);

  return (
    <div ref={ref} className={cx('hg relative w-full overflow-hidden', dark && 'hg-dark', reduced && 'hg-calm')} style={{ height: h }}>
      <svg role="img" aria-label={sceneLabel(growing, clock.label)} width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <defs>
          <linearGradient id={`${uid}w`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--hg-top)" />
            <stop offset="1" stopColor="var(--hg-deep)" />
          </linearGradient>
          <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--hg-shaft)" stopOpacity={0.5} />
            <stop offset="1" stopColor="var(--hg-shaft)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect width={w} height={surface + 8} fill="var(--hg-sky)" />
        <path d={`${wave(w, surface + tide, 4, 0)}V${h}H0Z`} fill={`url(#${uid}w)`} />
        {/* light coming down */}
        <g style={{ opacity: dark ? 0.3 : 'var(--hg-beams)' }}>
          {[0.08, 0.27, 0.44, 0.63, 0.82].map((x, i) => (
            <path key={x} className="hg-shaft" style={{ animationDelay: `-${i * 2.3}s` }} fill={`url(#${uid}s)`}
              d={`M${x * w} ${surface + 6}h${18 + 9 * (i % 3)}l${-34 - i * 5} ${h * 0.6}h${-30 - 8 * (i % 2)}Z`} />
          ))}
        </g>
        {/* far kelp, for depth */}
        <g stroke="var(--hg-deep)" strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.55}>
          {[0.03, 0.15, 0.37, 0.58, 0.79, 0.96].map((x, i) => (
            <path key={x} d={`M${x * w} ${bed - 6}c${i % 2 ? 16 : -16} ${-h * 0.14} ${i % 2 ? -18 : 18} ${-h * 0.26} ${i % 2 ? 5 : -5} ${-h * (0.32 + 0.1 * (i % 3))}`} />
          ))}
        </g>
        <path d={`M0 ${bed - 16}Q${w * 0.2} ${bed - 28} ${w * 0.45} ${bed - 15}T${w} ${bed - 20}V${h}H0Z`} fill="var(--hg-sand-far)" />

        {places.filter((p) => p.row === 'back').map((p) => stalkAt(p))}
        <path d={`M0 ${bed + 2}Q${w * 0.25} ${bed - 8} ${w * 0.5} ${bed}T${w} ${bed - 3}V${h}H0Z`} fill="var(--hg-sand)" />
        <g fill="none" stroke="var(--oh-line-strong)" strokeWidth={1.4} strokeLinecap="round" opacity={0.4}>
          <path d={`M${w * 0.07} ${h - 17}q16-6 32 0M${w * 0.4} ${h - 11}q22-7 46 0M${w * 0.74} ${h - 21}q18-6 38 0`} />
        </g>
        <g transform={`translate(${w * 0.9} ${h - 12})`} fill="var(--oh-accent-soft)" stroke="var(--oh-accent)" strokeWidth={1.2} strokeLinejoin="round">
          <path d="M0-8 2.2-2.4 8-2 3.6 1.8 5 7.4 0 4.4-5 7.4-3.6 1.8-8-2-2.2-2.4Z" />
        </g>
        {/* the hour, laid over the water; the front row and its lanterns stay bright */}
        {clock.timeOfDay !== 'day' && <rect y={surface} width={w} height={h - surface} fill={dark ? 'var(--hg-night)' : 'var(--oh-shell-soft)'} opacity={clock.timeOfDay === 'night' ? 'var(--hg-dim)' : 0.16} />}
        {places.filter((p) => p.row === 'front').map((p) => stalkAt(p))}

        {!reduced && [0.21, 0.52, 0.71].map((x, i) => (
          <circle key={x} className="hg-bubble" cx={x * w + 11 * i} cy={bed - 10} r={2 + i * 0.8} fill="none" stroke="var(--hg-foam)" strokeWidth={1.2}
            style={{ '--hg-up': `${-(bed - surface - 26)}px`, animationDelay: `-${i * 3.1}s` } as CSSProperties} />
        ))}

        {/* the canopy mat: every stalk that reached the light makes it wider */}
        <motion.g initial={false} animate={{ scaleX: mat / 100 }} transition={reduced ? { duration: 0 } : { type: 'spring', duration: 1.1, bounce: 0.3 }} style={{ x: w / 2, y: surface + tide, originX: '0px', originY: '0px' }} data-testid="canopy-mat" data-width={Math.round(mat)}>
          <ellipse cy={3} rx={50} ry={7} fill="var(--hg-blade)" />
          <ellipse cy={1} rx={46} ry={4.6} fill="var(--hg-blade-lit)" />
        </motion.g>
        <path d={wave(w, surface + tide + 5, 3, 1)} fill="none" stroke="var(--hg-foam)" strokeWidth={2} strokeLinecap="round" opacity={0.65} />
        {ripple && !reduced && places.filter((p) => p.id === ripple).map((p) => (
          <g key={p.id} fill="none" stroke="var(--hg-foam)" strokeWidth={2.4}>
            {[0, 0.25, 0.5].map((d) => <ellipse key={d} className="hg-ring" style={{ animationDelay: `${d}s` }} cx={p.x} cy={surface} rx={44} ry={9} />)}
          </g>
        ))}
      </svg>

      <span className="absolute top-2 right-3 opacity-90" aria-hidden="true"><MoonGlyph fraction={clock.moon.fraction} size={22} /></span>
      <div className="pointer-events-none absolute left-1/2 -translate-x-1/2" aria-hidden="true" style={{ top: surface + tide - PAIR * 0.65 * 0.68 }}>
        {paired
          ? <OtterPair scene={mood} size={PAIR} animate={!reduced} />
          : <div className="-mb-3 -translate-y-2"><Otter memberId={me} pose={mood === 'cheer' ? 'cheer' : 'float'} size={68} animate={!reduced} /></div>}
      </div>

      {[...places].reverse().map((p) => {
        const g = byId.get(p.id);
        if (!g) return null;
        const tall = Math.max(52, (bed - surface) * g.view.heightPct * p.scale + 14);
        return (
          <button key={p.id} type="button" onClick={() => onOpen(p.id)} aria-label={stalkLabel(g)}
            className="absolute w-11 -translate-x-1/2 rounded-control" style={{ left: p.x, top: p.y - tall, height: tall + 18 }} />
        );
      })}

      {target && waiting && !reduced && (
        <motion.div className="pointer-events-none absolute" aria-hidden="true" style={{ left: target.x - 40 }}
          initial={{ top: surface - 30, rotate: 0, opacity: 1 }} animate={{ top: target.y - 74, rotate: 8 }} transition={{ duration: 1.15, ease: [0.4, 0, 0.3, 1], delay: 0.25 }} onAnimationComplete={land}>
          <Otter memberId={me} pose="dive" size={80} />
        </motion.div>
      )}
      {target && landed && !reduced && <SandPuff x={target.x} y={target.y} />}
      {children && <div className="absolute inset-x-0" style={{ bottom: h - bed - 12 }}>{children}</div>}
    </div>
  );

  function stalkAt(p: (typeof places)[number]): ReactNode {
    const g = byId.get(p.id);
    if (!g || (waiting && p.id === planting)) return null;
    const canopy = g.view.stage === 'canopy';
    // A back-row stalk is drawn smaller, but the light is just as high for it.
    const depth = (canopy ? p.y - surface : bed - surface) / (canopy ? p.scale : 1) - 6;
    const lean = p.x < w * 0.3 ? 1 : p.x > w * 0.7 ? -1 : seeded(p.id, 'lean') < 0.5 ? -1 : 1;
    return (
      <g key={p.id} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.scale})`} opacity={p.opacity} data-stalk={p.id} data-spans={g.view.spans} data-lanterns={g.view.lanterns}>
        <Stalk id={p.id} view={g.view} depth={depth} still={reduced} lean={lean} freshFrom={fresh?.[p.id]} nub={landed && p.id === planting} />
      </g>
    );
  }
}

/** The single stalk of the detail screen, 200 px tall. */
export function StalkPortrait({ growing, fresh }: { growing: Growing; fresh?: number }): ReactNode {
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [{ hemisphere }] = useCoveSettings();
  const { timeOfDay } = useCoveClock(hemisphere);
  const dark = timeOfDay === 'dusk' || timeOfDay === 'night';
  return (
    <div className={cx('hg overflow-hidden rounded-card border border-line', dark && 'hg-dark', reduced && 'hg-calm')}>
      <svg role="img" aria-label={stalkLabel(growing, false)} className="h-[200px] w-full" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`${uid}p`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--hg-top)" />
            <stop offset="1" stopColor="var(--hg-deep)" />
          </linearGradient>
        </defs>
        <rect x={-200} width={720} height={200} fill="var(--hg-sky)" />
        <path d="M-200 38Q-160 34-120 38T-40 38T40 38T120 38T200 38T280 38T360 38T440 38T520 38V200H-200Z" fill={`url(#${uid}p)`} />
        <g stroke="var(--hg-deep)" strokeWidth={9} strokeLinecap="round" fill="none" opacity={0.5}>
          <path d="M42 176c-12-36 14-62-2-100M118 176c10-22-10-40 4-66M236 176c-12-30 14-58 0-88M286 176c12-20-8-40 4-56" />
        </g>
        <path d="M-200 178Q-60 166 90 176T360 172T520 176V200H-200Z" fill="var(--hg-sand)" />
        <g transform="translate(160 177)" data-stalk={growing.item.id} data-spans={growing.view.spans} data-lanterns={growing.view.lanterns}>
          <Stalk id={growing.item.id} view={growing.view} depth={132} still={reduced} freshFrom={fresh} />
        </g>
        <path d="M-200 41Q-160 45-120 41T-40 41T40 41T120 41T200 41T280 41T360 41T440 41T520 41" fill="none" stroke="var(--hg-foam)" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      </svg>
    </div>
  );
}
