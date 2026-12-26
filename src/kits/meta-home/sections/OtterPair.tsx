// The scene: two otters on the water (spec 4.3).
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HOME } from '../config';
import { t, TOUCH_POSE } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import type { HomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { useTouchStatus } from '../touch/sendTouch';
import { stage } from '../touch/stage';
import type { Flight } from '../touch/stage';
import { BottleGlyph, TouchGlyph } from '../touch/TouchGlyph';
import type { HomeFace, HomePose, OtterArtProps } from '../types';
import { getWiring, homeLinks } from '../wiring';
import { FloatRing, PlainOtter } from './PlainOtter';
import { SceneBack, SceneFront } from './SceneBackdrop';

const OTTER_HEIGHT = 0.42; // a little over the spec's 38%: PlainOtter's box keeps room for a raised arm
const PLAIN_HOLD_REACH = 0.73;
const SPRING = { type: 'spring', stiffness: 170, damping: 19 } as const;

function useSize(): [React.RefObject<HTMLDivElement | null>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 328, h: 185 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = (): void => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0) setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size];
}

/** True for `ms` after `on` turns from false to true (never for a value that was already true at mount). */
function useEdge(on: boolean, ms: number): boolean {
  const before = useRef(on);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const rose = on && !before.current;
    before.current = on;
    if (!rose) return undefined;
    setLit(true);
    const timer = setTimeout(() => setLit(false), ms);
    return () => {
      clearTimeout(timer);
      setLit(false);
    };
  }, [on, ms]);
  return lit;
}

function useMyPose(model: HomeModel, holding: boolean, greeting: boolean): { pose: HomePose; face: HomeFace } {
  const mine = stage.usePart((s) => s.mine);
  const [waving, setWaving] = useState(false);
  const { active } = model.welcome;
  useEffect(() => {
    if (!active) return undefined;
    setWaving(true);
    const timer = setTimeout(() => setWaving(false), 2000);
    return () => clearTimeout(timer);
  }, [active]);
  if (model.tucked) return model.partner ? { pose: 'hold-left', face: 'sleepy' } : { pose: 'sleep-kelp', face: 'sleepy' };
  if (mine) return { pose: TOUCH_POSE[mine.touch], face: 'happy' };
  if (holding) return { pose: 'hold-left', face: 'happy' };
  if (waving || greeting) return { pose: 'wave', face: 'happy' };
  return { pose: 'float', face: 'content' };
}

function Art({ still, ...props }: OtterArtProps & { still: boolean }) {
  const Otter = getWiring().otterArt?.Otter ?? PlainOtter;
  return (
    <motion.div
      key={props.pose}
      initial={still ? { opacity: 0 } : { scale: 0.93, y: 3 }}
      animate={still ? { opacity: 1 } : { scale: 1, y: 0 }}
      transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 15 }}
    >
      <Otter {...props} animate={!still} />
    </motion.div>
  );
}

function Glow({ color, size }: { color: string; size: number }) {
  return (
    <span data-testid="presence-glow" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: size * 1.9, height: size * 1.15 }} aria-hidden="true">
      <span className="mh-glow absolute inset-0 rounded-[50%]" style={{ background: `radial-gradient(closest-side, ${color} 55%, transparent)`, filter: 'brightness(1.35) saturate(1.2)' }} />
      <span className="mh-ripple absolute inset-x-0 bottom-0 top-1/3 rounded-[50%] border-2 border-[#fffdf4]" />
      <span className="mh-ripple absolute inset-x-0 bottom-0 top-1/3 rounded-[50%] border-2 border-[#fffdf4]" data-late="true" />
    </span>
  );
}

function Moon() {
  return (
    <svg viewBox="0 0 16 16" width={14} height={14} role="img" aria-label={t('a11y.quietMoon')} className="shrink-0 text-pearl">
      <path d="M9.5 1.5a6.5 6.5 0 1 0 5 9.2A5.6 5.6 0 0 1 9.5 1.500Z" fill="currentColor" />
    </svg>
  );
}

function Sparks({ x, y }: { x: number; y: number }) {
  return ([[-16, -10], [15, -13], [-12, 11], [17, 8]] as const).map(([dx, dy]) => (
    <motion.span
      key={`${dx}${dy}`}
      className="absolute size-2 rounded-pill bg-[#ffe08a]"
      style={{ left: x - 4, top: y - 4 }}
      initial={{ x: 0, y: 0, opacity: 0, scale: 0.5 }}
      animate={{ x: dx, y: dy, opacity: [0, 1, 0], scale: 1 }}
      transition={{ duration: 0.34, delay: 0.68 }}
    />
  ));
}

function FlyingGlyph({ flight, from, to, y }: { flight: Flight; from: number; to: number; y: number }) {
  return (
    <>
      <motion.span
        className="absolute grid size-9 place-items-center rounded-pill bg-surface text-accent shadow-card"
        style={{ left: -18, top: y - 18 }}
        initial={{ x: from, y: 0, scale: 0.8, opacity: 1 }}
        animate={{ x: [from, (from + to) / 2, to], y: [0, -30, 0], scale: [0.8, 1.1, 1], opacity: [1, 1, 1, 0] }}
        transition={{ duration: 0.7, ease: 'easeInOut', opacity: { duration: 0.8, times: [0, 0.5, 0.88, 1] } }}
      >
        <TouchGlyph touch={flight.touch} size={20} />
      </motion.span>
      <Sparks x={to} y={y} />
    </>
  );
}

function Stamp({ kind, still }: { kind: 'landed' | 'bottled'; still: boolean }) {
  return (
    <motion.span
      initial={still ? { opacity: 0 } : { scale: 1.3, opacity: 0, rotate: -6 }}
      animate={still ? { opacity: 1 } : { scale: 1, opacity: 1, rotate: -6 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      className="flex items-center gap-1 rounded-control border-2 border-current bg-surface px-2 py-0.5 text-[0.8rem] font-extrabold text-accent shadow-card"
    >
      <svg viewBox="0 0 16 16" width={13} height={13} aria-hidden="true" fill="currentColor">
        {kind === 'landed' ? (
          <path d="M8 7.3c2.3 0 4.2 2 4.2 4 0 1.5-1 2.3-2.2 2.3-.8 0-1.3-.4-2-.4s-1.200.4-2 .4c-1.2 0-2.2-.8-2.2-2.3 0-2 1.9-4 4.2-4ZM3 5.3c.9 0 1.500.8 1.5 1.7S3.9 8.6 3 8.6 1.5 7.9 1.5 7 2.1 5.3 3 5.300Zm10 0c.9 0 1.500.8 1.5 1.7s-.6 1.6-1.5 1.6-1.5-.7-1.5-1.600.6-1.7 1.5-1.700ZM6 2.3c.9 0 1.500.8 1.5 1.8S6.9 5.9 6 5.9s-1.5-.8-1.5-1.8S5.1 2.3 6 2.300Zm4 0c.9 0 1.500.8 1.5 1.8S10.9 5.9 10 5.9s-1.5-.8-1.5-1.800.6-1.8 1.5-1.800Z" />
        ) : (
          <path d="M4.5 3h7c.6 0 1 .4 1 1v2.5h-9V4c0-.6.4-1 1-1Zm-.3 4.7h7.6l-.7 4.5c-.1.5-.5.8-1 .8H5.9c-.5 0-.9-.3-1-.8Z" />
        )}
      </svg>
      {t(`stamp.${kind}`)}
    </motion.span>
  );
}

function FloatingBottle({ anchored, still }: { anchored: boolean; still: boolean }) {
  return (
    <motion.span
      className="grid place-items-center text-[#fffdf4] drop-shadow"
      initial={{ opacity: 0, y: -8 }}
      animate={still ? { opacity: 1, y: 0 } : { opacity: 1, y: [0, -4, 0], rotate: [18, 10, 18] }}
      exit={{ opacity: 0 }}
      transition={still ? { duration: 0.2 } : { y: { duration: 1.6, repeat: Infinity }, rotate: { duration: 1.6, repeat: Infinity }, opacity: { duration: 0.2 } }}
    >
      <BottleGlyph size={30} />
      {anchored && (
        <svg viewBox="0 0 16 16" width={14} height={14} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" className="-mt-1">
          <circle cx={8} cy={3} r={1.6} /><path d="M8 4.8v9M5 7.5h6M2.5 9.5C3 12.5 5.3 14 8 14s5-1.5 5.5-4.5" />
        </svg>
      )}
    </motion.span>
  );
}

const PILL = 'max-w-full rounded-[0.95rem] bg-surface px-3 py-1 text-center text-[0.9rem] font-extrabold leading-tight text-ink shadow-card';

/** Renders inside HomeScreen, whose model it reads; anywhere else it draws nothing. */
export interface OtterPairProps {
  /** Default: visit the Cove. */
  onTapMine?(): void;
  /** Default: open the touch wheel (solo: the invite). */
  onTapTheirs?(): void;
}
export function OtterPair(props: OtterPairProps) {
  const model = useHomeModel();
  return model ? <Scene model={model} {...props} /> : null;
}

function Scene({ model, onTapMine, onTapTheirs }: { model: HomeModel } & OtterPairProps) {
  const p = port();
  const still = useReducedMotion();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [box, { w, h }] = useSize();
  const acts = stage.use();
  const status = useTouchStatus();
  const paw = p.usePawHold();
  const pawDone = useEdge(paw.complete, 3000);
  const mutualWave = useEdge(model.bothHere, HOME.POSE_MS);
  const holding = model.partner !== null && (paw.live || pawDone);
  const mine = useMyPose(model, holding, mutualWave);
  const { view, partner, tucked } = model;
  const { Backdrop, holdReach = PLAIN_HOLD_REACH } = getWiring().otterArt ?? {};

  let theirs: { pose: HomePose; face: HomeFace } = { pose: view.pose, face: view.face };
  const free = view.drawn === 'float' || view.drawn === 'sky';
  if (free && holding) theirs = { pose: 'hold-right', face: 'happy' };
  else if (free && mutualWave) theirs = { pose: 'wave', face: 'happy' };

  const size = Math.round(h * OTTER_HEIGHT);
  const half = size * 0.75;
  const together = partner !== null && (tucked || (holding && theirs.pose === 'hold-right'));
  const reach = together ? size * holdReach : tucked ? size * PLAIN_HOLD_REACH : w * 0.25 - (model.bothHere ? 12 : 0);
  const inner = Math.min(half, reach); // holding paws, each keeps its own half of the scene for a tap
  const mineX = w / 2 - reach;
  const theirsX = w / 2 + reach;
  // opening the Float already tucked in shows the end state; only a tuck-in of this session drifts
  const move = still || (tucked && !model.justTucked) ? { duration: 0 } : tucked ? { duration: 1.6, ease: 'easeInOut' as const } : SPRING;
  const spin = paw.live && !still; // both sway as one, or the paws would part
  const otterTop = h - size - 46;
  const flightY = otterTop + size * 0.35;

  const caption =
    view.caption === null ? null
      : view.caption === 'sky' ? (view.captionText ?? '')
      : view.caption === 'ashoreUntil' ? t('partner.ashoreUntil', { date: p.softDate(view.captionUntil ?? model.day) })
      : view.caption === 'room' ? null
      : t(`partner.${view.caption}`);
  const partnerLabel =
    !partner ? t('a11y.partnerOutline')
      : view.drawn === 'ashore-ring' ? t('a11y.partnerAshore', { partner: partner.name })
      : view.drawn === 'nap' ? t('a11y.partnerNapping', { partner: partner.name })
      : view.glow ? t('partner.here', { partner: partner.name })
      : caption ? `${partner.name}, ${caption}` : partner.name;

  const tapPartner = (): void => {
    model.clearCoach('otters');
    if (onTapTheirs) onTapTheirs();
    else if (partner) model.open('wheel');
    else p.go(homeLinks().invite);
  };

  const side = (x: number, art: ReactNode, late: boolean): ReactNode => (
    <motion.div className="pointer-events-none absolute z-10" style={{ left: -half, top: otterTop, width: half * 2, height: size }} initial={false} animate={{ x }} transition={move}>
      <motion.div
        animate={spin ? { x: [0, 8, 0, -8, 0], y: [0, -5, -8, -5, 0] } : { x: 0, y: 0 }}
        transition={spin ? { duration: 1.2, repeat: Infinity, ease: 'linear' } : { duration: 0.2 }}
        className="relative h-full w-full"
      >
        <div className="mh-bob h-full w-full" data-late={late && !together}>{art}</div>
      </motion.div>
    </motion.div>
  );

  return (
    <section aria-label={t('a11y.scene')} className={cx('relative aspect-video min-h-[184px] w-full overflow-hidden rounded-card shadow-card', !still && 'mh-moving')} ref={box} data-testid="otter-scene" data-drawn={view.drawn}
      style={{ '--scene-sky': model.tint.skyLow, '--scene-water': model.tint.waterDeep, '--scene-wash': model.tint.wash } as React.CSSProperties}>
      <AnimatePresence initial={false}>
        <motion.div key={`${model.tint.timeOfDay}-${model.tint.season}`} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0.99 }} transition={{ duration: still ? 0 : model.justTucked ? 1.6 : 0.6 }}>
          {Backdrop ? <Backdrop timeOfDay={model.tint.timeOfDay} /> : <SceneBack tint={model.tint} tucked={tucked} id={id} />}
        </motion.div>
      </AnimatePresence>

      {side(
        mineX,
        <>
          <motion.div animate={acts.bounce && !still ? { y: [0, -9, 0] } : { y: 0 }} transition={{ duration: 0.36 }}>
            <Art still={still} memberId={model.me.id} pose={mine.pose} face={mine.face} size={size} facing="right" />
          </motion.div>
          {model.iAmAshore && (
            <svg viewBox="0 0 20 34" width={20} height={34} aria-hidden="true" className="absolute -top-1 left-0">
              <path d="M4 33V3" stroke="#6b4a2f" strokeWidth={2.6} strokeLinecap="round" />
              <path d="M5.5 3.5c5-2.5 8 2.5 13 .5-2 3.5-2 5.5 0 9-5 2-8-3-13-.5Z" fill={model.me.color} />
            </svg>
          )}
        </>,
        false,
      )}
      {side(
        theirsX,
        <>
          {view.glow && partner && <Glow color={partner.color} size={size} />}
          <div className="relative" key={view.drawn === 'ashore-ring' ? 'ring' : 'otter'}>
            {view.drawn === 'ashore-ring' && partner ? (
              <FloatRing size={size} color={partner.color} />
            ) : (
              <Art still={still} memberId={partner?.id} pose={theirs.pose} face={theirs.face} size={size} facing="left" outline={view.drawn === 'outline'} />
            )}
          </div>
          {view.state === 6 && model.sky && <div className="absolute -top-5 left-3">{model.sky.badge}</div>}
        </>,
        true,
      )}

      {!Backdrop && <div className="pointer-events-none absolute inset-0 z-20"><SceneFront tint={model.tint} /></div>}

      <button type="button" data-testid="my-otter" aria-label={t('a11y.myOtter')} className="absolute z-30 rounded-card" style={{ left: mineX - half, top: otterTop, width: half + inner, height: Math.max(size, 88) }}
        onClick={() => {
          model.clearCoach('otters');
          if (onTapMine) onTapMine();
          else p.go(homeLinks().cove);
        }} />
      <button type="button" data-testid="partner-otter" aria-label={partnerLabel} className="absolute z-30 rounded-card" style={{ left: theirsX - inner, top: otterTop, width: half + inner, height: h - otterTop }} onClick={tapPartner} />

      <div className="absolute bottom-0 z-30 flex -translate-x-1/2 justify-center" style={{ left: w * 0.25, width: w * 0.48 }}>
        <button type="button" onClick={() => model.open('myday')} className="flex min-h-12 max-w-full items-center pb-2 pt-1">
          <span className={cx(PILL, 'flex items-center gap-1.5')}>
            {model.quiet && <Moon />}
            {t(model.iAmAshore ? 'me.ashore' : 'myday.pill')}
            <svg viewBox="0 0 10 10" width={9} height={9} aria-hidden="true" className="shrink-0 text-ink-3"><path d="M1.5 3 5 6.7 8.5 3" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
        </button>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 z-30 flex min-h-12 -translate-x-1/2 items-center justify-center pb-2 pt-1" style={{ left: w * 0.75, width: w * 0.48 }}>
        <span className={PILL}>
          <span className="block truncate">{partner?.name ?? t('partner.room')}</span>
          {partner && caption && <span className="block text-[0.8rem] font-bold text-ink-2">{caption}</span>}
        </span>
      </div>

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-40">
        {!still && partner && acts.flights.map((f) => (
          <FlyingGlyph key={f.id} flight={f} from={f.dir === 'out' ? mineX : theirsX} to={f.dir === 'out' ? theirsX : mineX} y={flightY} />
        ))}
        <AnimatePresence>
          {(status.phase === 'landed' || status.phase === 'bottled') && (
            <div key={`stamp-${status.id}`} className="absolute" style={{ right: 10, top: 10 }}><Stamp kind={status.phase} still={still} /></div>
          )}
          {status.phase === 'bottled' && <div key={`bottle-${status.id}`} className="absolute" style={{ left: theirsX - half - 14, top: otterTop + size * 0.45 }}><FloatingBottle anchored={false} still={still} /></div>}
          {status.phase === 'queued' && <div key={`queued-${status.id}`} className="absolute" style={{ left: mineX + half * 0.95, top: otterTop + size * 0.4 }}><FloatingBottle anchored still={still} /></div>}
        </AnimatePresence>
      </div>
    </section>
  );
}
