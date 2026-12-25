import { useEffect, useRef, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import type { Msg } from '../model';
import { summarize } from '../logic/reactions';
import { useRowActions } from './actions';

export function ReactionChips({ msg, me, mine }: { msg: Msg; me: Member; mine: boolean }): ReactElement | null {
  const actions = useRowActions();
  const reduced = useReducedMotion();
  const chips = summarize(msg.d.rx, me.id);
  // Theirs lands with a tiny tick while I am looking; reactions never notify.
  const theirs = Object.entries(msg.d.rx ?? {}).find(([who]) => who !== me.id)?.[1];
  const last = useRef(theirs);
  useEffect(() => {
    if (theirs && theirs !== last.current) actions.sound('tap');
    last.current = theirs;
  }, [theirs, actions]);
  if (!chips.length) return null;
  return (
    <div className={cx('relative z-10 -mt-2 flex gap-1 px-2', mine && 'justify-end')}>
      <AnimatePresence initial={false}>
        {chips.map((c) => (
          <motion.button
            key={c.emoji} type="button" onClick={() => actions.react(msg, c.emoji)} aria-pressed={c.mine}
            aria-label={`${c.emoji} ${c.count === 2 ? 'from both of you' : c.mine ? 'from you, tap to remove' : 'from them, tap to add yours'}`}
            initial={reduced ? { opacity: 0 } : { scale: 0, rotate: c.mine ? 0 : -14 }}
            animate={reduced ? { opacity: 1 } : { scale: 1, rotate: 0 }}
            exit={reduced ? { opacity: 0 } : { scale: 0 }}
            transition={{ type: 'spring', duration: 0.32, bounce: 0.5 }}
            className="relative inline-flex h-7 items-center gap-1 rounded-pill border-2 border-line bg-surface px-1.5 text-sm font-bold text-ink-2 shadow-card before:absolute before:-inset-x-0.5 before:-inset-y-2"
            style={c.mine ? { borderColor: me.color } : undefined}
          >
            <span aria-hidden="true" className="leading-none">{c.emoji}</span>
            {c.count > 1 ? <span aria-hidden="true">{c.count}</span> : null}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
