// The picture at the top of Home: both otters floating in the Cove. Hand in hand when both partners are
// here; the partner's otter naps when they are away; an empty spot waits while the Raft has one member.
import { motion } from 'motion/react';
import { OtterAvatar, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import type { DayPart } from '../logic/greeting';

// One wave period is 80 units wide; the paths are drawn 160 units wider than the view so they can drift.
function wavePath(y: number, amp: number, depth: number): string {
  let d = `M-160 ${y}`;
  for (let x = -160; x < 560; x += 80) d += `q20 ${-amp} 40 0t40 0`;
  return `${d}V${y + depth}H-160z`;
}

function Wave({ y, amp, depth, className, seconds, reverse = false }: { y: number; amp: number; depth: number; className: string; seconds: number; reverse?: boolean }) {
  return (
    <motion.path
      d={wavePath(y, amp, depth)}
      className={className}
      animate={{ x: reverse ? [-80, 0] : [0, -80] }}
      transition={{ duration: seconds, repeat: Infinity, ease: 'linear' }}
    />
  );
}

function Sky({ part }: { part: DayPart }) {
  if (part === 'night') {
    return (
      <g>
        <circle cx={318} cy={46} r={19} className="fill-pearl-soft dark:fill-pearl" />
        <circle cx={326} cy={40} r={17} className="fill-primary-soft" />
        {[
          [40, 30, 1.6],
          [96, 58, 1.1],
          [150, 24, 1.3],
          [214, 50, 1],
          [262, 20, 1.5],
          [366, 78, 1.1],
          [24, 84, 1],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} className="fill-shell/70 dark:fill-shell" />
        ))}
      </g>
    );
  }
  const sun = part === 'morning' ? { x: 70, y: 96 } : part === 'afternoon' ? { x: 322, y: 50 } : { x: 312, y: 104 };
  return (
    <g>
      <circle cx={sun.x} cy={sun.y} r={44} className={part === 'evening' ? 'fill-accent-soft' : 'fill-shell-soft'} opacity={0.7} />
      <circle cx={sun.x} cy={sun.y} r={25} className={part === 'evening' ? 'fill-accent/50 dark:fill-accent/60' : 'fill-shell/45 dark:fill-shell/70'} />
    </g>
  );
}

export interface OtterSceneProps {
  me: Member;
  partner: Member | null;
  partnerOnline: boolean;
  part: DayPart;
  onTapMe: () => void;
  /** Gets the tapped otter, so hearts can rise from it. */
  onTapPartner: (origin: Element) => void;
  onInvite: () => void;
}

const BOB = { duration: 3.6, repeat: Infinity, ease: 'easeInOut' as const };

export function OtterScene({ me, partner, partnerOnline, part, onTapMe, onTapPartner, onInvite }: OtterSceneProps) {
  const together = Boolean(partner) && partnerOnline;
  return (
    <div className="relative h-[13.25rem] w-full overflow-hidden" data-together={together ? 'true' : 'false'}>
      <svg viewBox="0 0 400 212" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <Sky part={part} />
        {/* the headland that shelters the Cove */}
        <path d="M-10 132c30-34 62-44 92-40 26 3 42 18 64 29 28 14 52 42 92 79H-10z" className="fill-cove-soft dark:fill-cove/20" />
        <path d="M186 200c44-26 76-94 130-88 22 3 32 0 50-10 18-12 34-10 44-4v102H186z" className="fill-adventure-soft dark:fill-adventure/15" />
        <Wave y={134} amp={5} depth={90} className="fill-cove/30 dark:fill-cove/15" seconds={15} />
        <Wave y={148} amp={6} depth={80} className="fill-cove/45 dark:fill-cove/25" seconds={11} reverse />
      </svg>

      {/* the otters */}
      <div className="absolute inset-x-0 bottom-[1.55rem] flex items-end justify-center">
        <motion.button
          type="button"
          onClick={onTapMe}
          aria-label="Your otter. Edit your profile"
          className="relative rounded-full"
          animate={{ y: [0, -5, 0], rotate: together ? [3, 5, 3] : [-1.5, 1.5, -1.5], x: together ? 9 : 0 }}
          transition={{ y: BOB, rotate: { ...BOB, duration: 4.4 }, x: { type: 'spring', stiffness: 120, damping: 14 } }}
          whileTap={{ scale: 0.94 }}
        >
          <OtterAvatar look={me.otter} size={116} mood={together ? 'love' : 'happy'} />
        </motion.button>

        {partner ? (
          <motion.button
            type="button"
            onClick={(event) => onTapPartner(event.currentTarget)}
            aria-label={partnerOnline ? `${partner.name}'s otter. Send a wave` : `${partner.name}'s otter is napping. Leave a wave`}
            className="relative rounded-full"
            animate={{ y: [0, -4, 0], rotate: together ? [-3, -5, -3] : [1.5, -1.5, 1.5], x: together ? -9 : 14 }}
            transition={{ y: { ...BOB, delay: 0.7 }, rotate: { ...BOB, duration: 4.8 }, x: { type: 'spring', stiffness: 120, damping: 14 } }}
            whileTap={{ scale: 0.94 }}
          >
            <OtterAvatar look={partner.otter} size={116} mood={together ? 'love' : 'sleepy'} className={cx(!partnerOnline && 'opacity-90')} />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            onClick={onInvite}
            aria-label="Invite your partner"
            className="relative mb-3 ml-5 grid h-[5.4rem] w-[5.4rem] place-items-center rounded-full border-[2.5px] border-dashed border-primary/60 bg-surface/50 text-primary"
            animate={{ y: [0, -4, 0] }}
            transition={{ y: { ...BOB, delay: 0.7 } }}
            whileTap={{ scale: 0.94 }}
          >
            <span aria-hidden="true" className="font-display text-4xl font-semibold leading-none">+</span>
          </motion.button>
        )}
      </div>

      {/* joined paws and a little heart, only while both are here */}
      {together && partner && (
        <motion.div
          className="pointer-events-none absolute bottom-[2.6rem] left-1/2 -translate-x-1/2"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 16, delay: 0.25 }}
        >
          <svg width={44} height={52} viewBox="0 0 44 52" aria-hidden="true">
            <motion.path
              d="M22 15c-5.5-3.6-8.3-6.5-8.3-9.9A4.6 4.6 0 0 1 22 2.7a4.6 4.6 0 0 1 8.3 2.4c0 3.4-2.8 6.3-8.3 9.9z"
              className="fill-accent"
              animate={{ y: [0, -4, 0], scale: [1, 1.12, 1] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '22px 9px' }}
            />
            <ellipse cx={15} cy={40} rx={10} ry={7.5} transform="rotate(-14 15 40)" style={{ fill: me.otter.fur }} />
            <ellipse cx={29} cy={40} rx={10} ry={7.5} transform="rotate(14 29 40)" style={{ fill: partner.otter.fur }} />
          </svg>
        </motion.div>
      )}

      {/* the water in front: the otters float in it up to their shoulders */}
      <svg viewBox="0 0 400 212" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <Wave y={176} amp={5} depth={50} className="fill-primary/70 dark:fill-primary/30" seconds={8} />
        <Wave y={190} amp={4} depth={40} className="fill-primary dark:fill-primary/45" seconds={6} reverse />
        <path d="M54 198q9-5 18 0M300 201q10-5 20 0M176 204q8-4 16 0" fill="none" strokeWidth={2.4} strokeLinecap="round" className="stroke-primary-ink/60" />
      </svg>
    </div>
  );
}
