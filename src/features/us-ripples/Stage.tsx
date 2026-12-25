// The stage: otters that perform the presets in anims.ts, alone or together, and the water they float in.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { motion, useAnimate } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { OtterAvatar, cx, type OtterMood } from '@/core/ui';
import { playCues, type Act, type Prop, type Scene, type Side } from './anims';

export interface Playing {
  scene: Scene;
  key: number;
}
export interface StageControl {
  playing: Playing | null;
  /** Starts a scene, replacing one still running. `volume` 0 is silent. */
  perform: (scene: Scene, volume?: number) => void;
}

const lengthOf = (scene: Scene): number => {
  const of = (a?: Act): number => (a ? Math.max(a.move.ms, ...a.props.map((p) => (p.delay ?? 0) + (p.ms ?? 900))) : 0);
  return Math.max(of(scene.left), of(scene.right), scene.ring ? 1300 : 0);
};

export function useStage(): StageControl {
  const [playing, setPlaying] = useState<Playing | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const perform = useCallback((scene: Scene, volume = 1) => {
    if (timer.current) clearTimeout(timer.current);
    seq.current += 1;
    setPlaying({ scene, key: seq.current });
    if (volume > 0) playCues(scene, volume);
    timer.current = setTimeout(() => setPlaying(null), lengthOf(scene) + 200);
  }, []);
  return { playing, perform };
}

/** One otter on the stage. It faces right; on the right-hand side it is mirrored to face its partner. */
export function Performer({ member, side, size = 72, playing, mood = 'calm', faded, title }: {
  member: Pick<Member, 'otter'>;
  side: Side;
  size?: number;
  playing: Playing | null;
  mood?: OtterMood;
  faded?: boolean;
  title?: string;
}): ReactElement {
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const act = playing?.scene[side];
  const key = act ? playing?.key : undefined;
  const latest = useRef(act);
  useEffect(() => {
    latest.current = act;
  });

  useEffect(() => {
    const move = latest.current?.move;
    if (key === undefined || !move || reduced || !scope.current) return;
    const { ms, times, ...tracks } = move;
    const scaled = { ...tracks };
    const unit = size / 72;
    if (scaled.x) scaled.x = scaled.x.map((v) => v * unit);
    if (scaled.y) scaled.y = scaled.y.map((v) => v * unit);
    const controls = animate(scope.current, scaled, { duration: ms / 1000, ease: 'easeInOut', ...(times ? { times } : {}) });
    return () => controls.stop();
  }, [key, reduced, size, animate, scope]);

  return (
    <span className="relative block" style={{ width: size, height: size, transform: side === 'right' ? 'scaleX(-1)' : undefined }}>
      <div ref={scope} className="size-full" style={{ opacity: faded ? 0.5 : 1 }}>
        <OtterAvatar look={member.otter} size={size} mood={act?.mood ?? mood} title={title} />
      </div>
      {act && key !== undefined ? (
        <span key={key} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10">
          {act.props.map((p, i) => <PropSprite key={i} p={p} unit={size / 72} mirrored={side === 'right'} reduced={reduced} />)}
        </span>
      ) : null}
    </span>
  );
}

function PropSprite({ p, unit, mirrored, reduced }: { p: Prop; unit: number; mirrored: boolean; reduced: boolean }): ReactElement {
  const size = (p.size ?? 18) * unit;
  const [x, y] = [p.x * unit, p.y * unit];
  const seconds = (p.ms ?? 900) / 1000;
  const travel = reduced
    ? { opacity: [0, 1, 1, 0] }
    : { opacity: [0, 1, 1, 0], x: [x, x + (p.dx ?? 0) * unit], y: [y, y + (p.dy ?? 0) * unit], scale: p.grow ? [0.6, p.grow] : [0.4, 1.12, 1, 1] };
  return (
    <motion.span
      className="absolute left-0 top-0 grid place-items-center leading-none"
      style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, fontSize: size }}
      initial={{ opacity: 0, x, y }}
      animate={travel}
      transition={{ duration: seconds, delay: reduced ? 0 : (p.delay ?? 0) / 1000, ease: 'easeOut', opacity: { duration: seconds, delay: reduced ? 0 : (p.delay ?? 0) / 1000, times: reduced ? [0, 0.2, 0.8, 1] : [0, 0.18, 0.66, 1] } }}
    >
      {p.glyph === 'ring' ? <span className="size-full rounded-pill border-[3px] border-accent" />
        : p.glyph === 'drop' ? <span className="size-full rounded-pill bg-cove" />
        : p.glyph === 'dash' ? <span className="h-1 w-full rounded-pill bg-cove" />
        : <span style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}>{p.glyph}</span>}
    </motion.span>
  );
}

/** The pond itself: a strip of sky and water with two soft wave lines. Children float in it. */
export function Water({ children, className, style, glow }: { children: ReactNode; className?: string; style?: CSSProperties; glow?: string }): ReactElement {
  return (
    <div
      className={cx('relative isolate overflow-hidden', className)}
      style={{ background: 'linear-gradient(to bottom, var(--oh-pearl-soft), var(--oh-together-soft) 42%, var(--oh-cove-soft) 62%)', ...style }}
    >
      {glow ? <span aria-hidden="true" className="absolute inset-0 -z-10" style={{ background: `radial-gradient(60% 80% at 50% 70%, color-mix(in oklab, ${glow} 30%, transparent), transparent)` }} /> : null}
      <svg aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[46%] w-full" viewBox="0 0 360 68" preserveAspectRatio="none">
        <path d="M0 10 Q22 2 45 10 T90 10 T135 10 T180 10 T225 10 T270 10 T315 10 T360 10 V68 H0Z" fill="var(--oh-cove)" opacity="0.16" />
        <path d="M0 26 Q30 18 60 26 T120 26 T180 26 T240 26 T300 26 T360 26 V68 H0Z" fill="var(--oh-cove)" opacity="0.2" />
        <path d="M0 48 Q36 41 72 48 T144 48 T216 48 T288 48 T360 48" fill="none" stroke="var(--oh-surface)" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
      </svg>
      {children}
    </div>
  );
}

/** Both otters side by side, performing together. */
export function Duo({ left, right, playing, size = 72, gap = 28, moods, className }: {
  left: Pick<Member, 'otter' | 'name'>;
  right: Pick<Member, 'otter' | 'name'> | null;
  playing: Playing | null;
  size?: number;
  gap?: number;
  moods?: [OtterMood, OtterMood];
  className?: string;
}): ReactElement {
  return (
    <div className={cx('flex items-end justify-center', className)} style={{ gap }}>
      <Performer member={left} side="left" size={size} playing={playing} mood={moods?.[0]} />
      {right ? <Performer member={right} side="right" size={size} playing={playing} mood={moods?.[1]} /> : null}
    </div>
  );
}
