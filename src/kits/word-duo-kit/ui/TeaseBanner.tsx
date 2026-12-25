import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Avatar } from '@/core/ui';
import { fill, LINES, S } from '../strings';
import type { TeaseBannerProps } from '../types';
import { useDuoMembers } from './members';

/** The partner's otter with a speech bubble. Shown before I play. */
export function TeaseBanner({ tease }: TeaseBannerProps) {
  const { me, partner } = useDuoMembers();
  const still = useReducedMotion();
  const mine = me !== null && tease.by === me.id;
  const member = mine ? me : partner;
  return (
    <motion.figure
      className="flex items-end gap-2"
      initial={still ? false : { rotate: 0 }}
      animate={still ? undefined : { rotate: [0, -2.2, 1.8, -1, 0] }}
      transition={{ duration: 0.7, delay: 0.25 }}
    >
      <Avatar member={member} size={44} mood="happy" decorative />
      <div className="relative min-w-0 rounded-control rounded-bl-md bg-accent-soft px-4 py-2 text-ink">
        <figcaption className="text-sm text-ink-2">{mine ? S.teaseSent : fill(LINES['tease.label'][1], { p: member?.name ?? '' })}</figcaption>
        <blockquote className="font-display text-lg leading-snug font-bold wrap-anywhere">{tease.text}</blockquote>
      </div>
    </motion.figure>
  );
}
