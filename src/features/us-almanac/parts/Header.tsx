// Two otters, their skies, and the Bond between them.
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { usePresence, type Member } from '@/core/sdk';
import { Button, cx, OtterAvatar, WaitingForPartner } from '@/core/ui';
import { SkyBadge, Sticker, useUs, WaveButton, WhoDot } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useBondLevel } from '../platform';

/** Is my partner looking at this page too? Read by people who are on it themselves, and by nobody else. */
export function useBothHere(): boolean {
  const { online, state } = usePresence();
  return online && state.usAlmanac === true;
}

export function Header({ cheering }: { cheering: boolean }): ReactElement {
  const { me, partner } = useUs();
  const level = useBondLevel();
  const bothHere = useBothHere() && partner !== null;
  const pill = level === null ? null : <span className="nums whitespace-nowrap rounded-pill bg-pearl-soft px-3 py-1 text-sm font-extrabold text-pearl">Bond {level}</span>;

  if (!partner) {
    return (
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-center gap-4">
          <Side member={me} cheering={cheering} mine />
          {pill}
        </div>
        <WaitingForPartner
          compact
          partner={null}
          title="A seat saved beside you"
          body="Everything you set here is ready when they join."
          action={<Button size="sm" variant="secondary" onClick={() => go('/invite')}>Invite</Button>}
        />
      </header>
    );
  }
  return (
    <header>
      <div className="grid grid-cols-2 items-center gap-1 @min-[16rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Side member={me} cheering={cheering} mine />
        {/* Large text: under the two of you instead of between. */}
        <div className="order-last col-span-2 flex flex-col items-center gap-1.5 text-center @min-[16rem]:order-none @min-[16rem]:col-span-1 @min-[16rem]:w-24">
          <span className="grid h-10 place-items-center" aria-hidden="true">
            <BothHereSticker on={bothHere} />
          </span>
          {pill}
          <span className="min-h-5 text-xs font-bold text-ink-2" aria-live="polite">{bothHere ? COPY.bothHere : ''}</span>
        </div>
        <Side member={partner} cheering={cheering} />
      </div>
      <div className="-mt-1 flex justify-end">
        <WaveButton variant="ghost" />
      </div>
    </header>
  );
}

function BothHereSticker({ on }: { on: boolean }): ReactElement {
  const reduced = useReducedMotion();
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current) haptics.light();
    was.current = on;
  }, [on]);
  return (
    <AnimatePresence>
      {on ? (
        <motion.span
          key="linked"
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, scale: [0.6, 1.1, 1] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
        >
          <Sticker id="paws-linked" size={40} />
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

function Side({ member, mine = false, cheering }: { member: Member; mine?: boolean; cheering: boolean }): ReactElement {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1">
      <div className={cx('relative w-fit', mine ? 'pl-4' : 'pr-4')}>
        <Bob late={!mine} cheering={cheering}>
          <span className={cx('block', !mine && '-scale-x-100')}>
            <OtterAvatar look={member.otter} size={72} mood={cheering ? 'excited' : 'happy'} />
          </span>
        </Bob>
        {/* On the outer shoulder, clear of the face. */}
        <span className={cx('absolute -top-3', mine ? '-left-3' : '-right-3')}>
          <SkyBadge member={member.id} size="sm" showEmpty={mine} />
        </span>
      </div>
      <span className="flex max-w-full items-center justify-center gap-1.5 text-center font-display text-base font-semibold leading-tight text-ink">
        <span className="min-w-0 break-words">{member.name}</span>
        <WhoDot who={member.id} />
      </span>
    </div>
  );
}

/** A slow bob, out of step with the other one; a little hop when there is something to celebrate. */
function Bob({ late, cheering, children }: { late: boolean; cheering: boolean; children: ReactNode }): ReactElement {
  if (useReducedMotion()) return <>{children}</>;
  return (
    <motion.div
      key={cheering ? 'hop' : 'bob'}
      animate={cheering ? { y: [0, -14, 0, -9, 0], rotate: late ? [0, 7, 0, 5, 0] : [0, -7, 0, -5, 0] } : { y: [0, -4, 0] }}
      transition={cheering ? { duration: 1 } : { duration: 4, repeat: Infinity, ease: 'easeInOut', delay: late ? 2 : 0 }}
    >
      {children}
    </motion.div>
  );
}
