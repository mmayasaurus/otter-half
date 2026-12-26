// The six quick taps, drawn from the couple's own otters plus small SVG props. Each plays once for about a
// second and a half; `play` = 0 (or reduced motion) shows the final pose without moving (spec 6.1).
import type { ReactElement, ReactNode } from 'react';
import { motion } from 'motion/react';
import type { TargetAndTransition, Transition } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import type { Member } from '@/core/sdk';
import type { QuickTapId } from '../model';
import { quickTap } from '../content/quickTaps';

type Who = Pick<Member, 'otter'> | null;
interface SceneProps { a: Who; b: Who; still: boolean }

const HEART = 'M0 5C-7 0-6-7-1.800-6.500Q0-6 0-3.500Q0-6 1.800-6.500C6-7 7 0 0 5z';
const SWELL = 'M4 0q10-7 20 0t20 0t20 0t20 0t20 0t20 0';

/** Something that moves once: `frames` while playing, `rest` (their last values) when still. */
function Part({ still, frames, rest, transition, className, style, children, svg }: {
  still: boolean; frames: TargetAndTransition; rest: TargetAndTransition; transition?: Transition;
  className?: string; style?: Record<string, string | number>; children: ReactNode; svg?: boolean;
}): ReactElement {
  const props = {
    initial: false as const, animate: still ? rest : frames, transition: still ? { duration: 0 } : { duration: 1.5, ease: 'easeInOut' as const, ...transition },
    className, style,
  };
  return svg ? <motion.g {...props}>{children}</motion.g> : <motion.div {...props}>{children}</motion.div>;
}

const Props = ({ children, front = true }: { children: ReactNode; front?: boolean }): ReactElement => (
  <svg viewBox="0 0 132 132" className={`pointer-events-none absolute inset-0 size-full overflow-visible ${front ? 'z-10' : ''}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const Sea = ({ still, y = 104 }: { still: boolean; y?: number }): ReactElement => (
  <Part svg still={still} frames={{ y: [0, -3, 0, -2, 0] }} rest={{ y: 0 }}>
    <path d={`M4 ${y}q10-7 20 0t20 0t20 0t20 0t20 0t20 0v14q-62 14-120 0z`} className="fill-primary-soft" />
    <path d={SWELL} transform={`translate(0 ${y})`} className="stroke-primary" strokeWidth="3" />
  </Part>
);

function Wave({ a, still }: SceneProps): ReactElement {
  return (
    <>
      <Part still={still} className="absolute left-[18px] top-[22px]" frames={{ y: [0, 4, 0, 3, 0], rotate: [-12, -8, -12] }} rest={{ rotate: -12 }}>
        <OtterAvatar look={a?.otter} size={84} mood="happy" animated={false} />
      </Part>
      <Props>
        <Part svg still={still} frames={{ rotate: [0, 20, -20, 20, -20, 20, 0] }} rest={{ rotate: 8 }} transition={{ duration: 1.6 }} style={{ transformOrigin: '96px 82px' }}>
          <path d="M96 84q14-10 14-27" stroke={a?.otter.fur ?? 'currentColor'} strokeWidth="13" />
          <circle cx="110" cy="54" r="9" fill={a?.otter.fur ?? 'currentColor'} />
          <circle cx="110" cy="55" r="4" fill={a?.otter.belly ?? 'currentColor'} />
        </Part>
        <Part svg still={still} frames={{ opacity: [0, 0, 1, 0.9], x: [-6, -6, 3, 0], y: [6, 6, -3, 0] }} rest={{ opacity: 0.9 }}>
          <path d="M121 40q6 3 6 10M112 33q5-3 10-1" className="stroke-primary" strokeWidth="3" />
        </Part>
        <Sea still={still} />
      </Props>
    </>
  );
}

function Hug({ a, b, still }: SceneProps): ReactElement {
  const move = { duration: 1.4, times: [0, 0.42, 0.55, 0.7, 1] };
  return (
    <>
      <Part still={still} className="absolute left-1 top-[34px]" frames={{ x: [-34, 0, 5, -1, 0], scaleX: [1, 1, 0.9, 1.04, 1], rotate: [0, 0, 7, 5, 6] }} rest={{ x: 0, rotate: 6 }} transition={move}>
        <OtterAvatar look={a?.otter} size={74} mood="love" animated={false} />
      </Part>
      <Part still={still} className="absolute right-1 top-[34px]" frames={{ x: [34, 0, -5, 1, 0], scaleX: [1, 1, 0.9, 1.04, 1], rotate: [0, 0, -7, -5, -6] }} rest={{ x: 0, rotate: -6 }} transition={move}>
        <OtterAvatar look={b?.otter} size={74} mood="love" animated={false} />
      </Part>
      <Props>
        {[[50, 30, 1], [68, 18, 1.35], [86, 31, 0.9]].map(([x, y, s], i) => (
          <Part key={i} svg still={still} frames={{ opacity: [0, 0, 1, 1], y: [34, 34, 0, 0], scale: [0.2, 0.2, 1.15, 1] }} rest={{ opacity: 1 }} transition={{ duration: 1.5, delay: i * 0.12, times: [0, 0.4, 0.8, 1] }}>
            <path d={HEART} transform={`translate(${x} ${y}) scale(${s! * 1.25})`} className="fill-accent" />
          </Part>
        ))}
        <Sea still={still} y={108} />
      </Props>
    </>
  );
}

function Kiss({ a, still }: SceneProps): ReactElement {
  return (
    <>
      <Part still={still} className="absolute left-0 top-[30px]" frames={{ rotate: [0, 12, 12, 5], x: [0, 6, 6, 2] }} rest={{ rotate: 5, x: 2 }}>
        <OtterAvatar look={a?.otter} size={84} mood="love" animated={false} />
      </Part>
      <Props>
        <Part svg still={still} frames={{ x: [-34, 0, 0, 0], y: [22, 0, 0, 0], scale: [0.3, 1.1, 1.4, 1], opacity: [0, 1, 1, 1] }} rest={{ opacity: 1 }} transition={{ duration: 1.7, times: [0, 0.55, 0.66, 1] }}>
          <path d={HEART} transform="translate(104 48) scale(2.100)" className="fill-accent" />
        </Part>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy], i) => (
          <Part key={i} svg still={still} frames={{ opacity: [0, 0, 1, 0.85], x: [0, 0, dx! * 13, dx! * 11], y: [0, 0, dy! * 13, dy! * 11] }} rest={{ opacity: 0.85, x: dx! * 11, y: dy! * 11 }} transition={{ duration: 1.7, times: [0, 0.6, 0.78, 1] }}>
            <ellipse cx="104" cy="46" rx="3" ry="5.500" transform={`rotate(${dx! * dy! * 45} 104 46)`} className="fill-accent-soft stroke-accent" strokeWidth="1.500" />
          </Part>
        ))}
        <Sea still={still} y={104} />
      </Props>
    </>
  );
}

function OnMyWay({ a, still }: SceneProps): ReactElement {
  return (
    <>
      <Props front={false}><Sea still={still} y={100} /></Props>
      <Part still={still} className="absolute inset-0 z-10" frames={{ x: [-40, 14, 12], y: [0, -4, 1, -3, 0], rotate: [-3, 3, -2, 2, 0] }} rest={{ x: 12 }} transition={{ duration: 1.8, ease: 'easeOut' }}>
        <div className="absolute left-[30px] top-[14px]"><OtterAvatar look={a?.otter} size={72} mood="excited" animated={false} /></div>
        <Props>
          <Part svg still={still} frames={{ rotate: [0, 26, -6, 26, -6, 0] }} rest={{ rotate: 0 }} transition={{ duration: 1.8 }} style={{ transformOrigin: '94px 70px' }}>
            <path d="M88 46L104 98" className="stroke-bg" strokeWidth="9" />
            <path d="M102 91l5 15" className="stroke-bg" strokeWidth="14" />
            <path d="M88 46L104 98" className="stroke-shell" strokeWidth="4.500" />
            <path d="M102 91l5 15" className="stroke-shell" strokeWidth="9" />
          </Part>
          <path d="M22 90h82M28 99h70" className="stroke-shell" strokeWidth="10" />
          <path d="M22 90h82M28 99h70" className="stroke-shell-ink" strokeWidth="1.500" strokeDasharray="14 9" />
        </Props>
      </Part>
      <Props>
        <Part svg still={still} frames={{ opacity: [0, 1, 1, 0.7], x: [-16, 0, 0, 0] }} rest={{ opacity: 0.7 }}>
          <path d="M6 84h13M2 94h15M8 76h8" className="stroke-primary" strokeWidth="3" />
        </Part>
      </Props>
    </>
  );
}

function HomeSafe({ a, still }: SceneProps): ReactElement {
  return (
    <>
      <div className="absolute left-[10px] top-[26px]"><OtterAvatar look={a?.otter} size={84} mood="sleepy" animated={false} /></div>
      <Props>
        <motion.path
          d="M8 92q22 15 46 8t48-10q8 10-4 16t-42 4t-50-2" className="stroke-good" strokeWidth="8"
          initial={false} animate={still ? { pathLength: 1 } : { pathLength: [0, 1] }} transition={{ duration: still ? 0 : 1.1, ease: 'easeInOut' }}
        />
        <Part svg still={still} frames={{ opacity: [0, 0, 1, 1] }} rest={{ opacity: 1 }}>
          <path d="M22 98q-4-9 4-11M66 101q-1-9 7-9M44 110q2 9-6 10" className="stroke-good" strokeWidth="5" />
        </Part>
        <Part svg still={still} frames={{ opacity: [0, 0, 0.9, 0.5, 0.75], scale: [0.6, 0.6, 1.1, 1, 1] }} rest={{ opacity: 0.75, scale: 1 }} transition={{ duration: 1.8 }} style={{ transformOrigin: '112px 52px' }}>
          <circle cx="112" cy="52" r="22" className="fill-shell-soft" />
          <circle cx="112" cy="52" r="13" className="fill-shell" opacity="0.500" />
        </Part>
        <path d="M112 24v10M103 38h18l3 28h-24z" className="stroke-shell" strokeWidth="3.500" />
        <Part svg still={still} frames={{ opacity: [0.15, 0.15, 1] }} rest={{ opacity: 1 }}>
          <path d="M112 44q6 8 0 14q-6-6 0-14z" className="fill-accent" />
        </Part>
      </Props>
    </>
  );
}

function Thinking({ a, b, still }: SceneProps): ReactElement {
  return (
    <>
      <Part still={still} className="absolute bottom-0 left-0" frames={{ rotate: [0, -10, -8] }} rest={{ rotate: -8 }}>
        <OtterAvatar look={a?.otter} size={78} mood="calm" animated={false} />
      </Part>
      <Props front={false}>
        {[[72, 60, 3.5], [80, 50, 5]].map(([x, y, r], i) => (
          <Part key={i} svg still={still} frames={{ opacity: [0, 1] }} rest={{ opacity: 1 }} transition={{ duration: 0.25, delay: 0.25 + i * 0.18 }}>
            <circle cx={x} cy={y} r={r} className="fill-surface stroke-line-strong" strokeWidth="2.500" />
          </Part>
        ))}
      </Props>
      <Part still={still} className="absolute right-0 top-0 grid size-[62px] place-items-center rounded-[26px] border-[2.5px] border-line-strong bg-surface" frames={{ scale: [0, 0, 1.08, 1, 1.08, 1], opacity: [0, 0, 1, 1, 1, 1] }} rest={{ scale: 1, opacity: 1 }} transition={{ duration: 1.8, times: [0, 0.35, 0.55, 0.65, 0.82, 1] }} style={{ transformOrigin: '10% 90%' }}>
        <OtterAvatar look={b?.otter} size={48} mood="happy" animated={false} />
      </Part>
      <Props><Sea still={still} y={112} /></Props>
    </>
  );
}

const SCENES: Record<QuickTapId, (p: SceneProps) => ReactElement> = {
  wave: Wave, hug: Hug, kiss: Kiss, 'on-my-way': OnMyWay, 'home-safe': HomeSafe, 'thinking-of-you': Thinking,
};

/** `play` counts plays: change it to run the animation again. */
export function QuickTapSticker({ tap, sender, other, play, size = 132 }: { tap: QuickTapId; sender: Who; other: Who; play: number; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  const Scene = SCENES[tap];
  return (
    <div className="relative overflow-hidden" style={{ width: size, height: size }} role="img" aria-label={quickTap(tap)?.anim}>
      <div className="absolute left-0 top-0 size-[132px]" style={{ transform: size === 132 ? undefined : `scale(${size / 132})`, transformOrigin: '0 0' }}>
        <Scene key={play} a={sender} b={other} still={reduced || play === 0} />
      </div>
    </div>
  );
}
