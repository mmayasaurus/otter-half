// Two otters looking over the top edge of the reveal, each above their own half. Internal to the kit.
import { motion } from 'motion/react';
import { DEFAULT_OTTER_LOOK, OtterAvatar, type OtterMood } from '@/core/ui';
import type { Member } from '@/core/sdk';

export type PeekPose = 'peek' | 'open' | 'draw' | 'together' | 'left-wins' | 'right-wins';

const SIZE = 88;
const SHOWN = 62; // px of the head above the edge

const MOODS: Record<PeekPose, readonly [OtterMood, OtterMood]> = {
  peek: ['excited', 'excited'],
  open: ['calm', 'calm'],
  draw: ['love', 'love'],
  together: ['happy', 'happy'],
  'left-wins': ['excited', 'happy'],
  'right-wins': ['happy', 'excited'],
};

function Paws({ fur }: { fur: string }) {
  return (
    <span className="absolute inset-x-0 -bottom-[8px] flex justify-center gap-[28px]" aria-hidden="true">
      {[0, 1].map((i) => (
        <span key={i} className="h-[16px] w-[20px] rounded-pill border-2 border-black/15" style={{ background: fur }} />
      ))}
    </span>
  );
}

export function OtterPeek({ members, pose, still }: { members: readonly [Member | null, Member | null]; pose: PeekPose; still: boolean }) {
  // Each head sits a quarter of the width from the middle; in a draw they lean in until their paws overlap there.
  const lean = pose === 'draw' ? 'calc(25cqw - 34px)' : pose === 'peek' ? '10px' : '0px';
  return (
    <div className="@container relative z-10 grid grid-cols-2" style={{ height: SHOWN }} aria-hidden="true">
      {members.map((member, i) => {
        const side = i === 0 ? 1 : -1;
        const wins = (i === 0 && pose === 'left-wins') || (i === 1 && pose === 'right-wins');
        const look = member?.otter ?? DEFAULT_OTTER_LOOK;
        return (
          <motion.div
            key={i}
            className="relative justify-self-center"
            style={{ width: SIZE, height: SHOWN }}
            initial={still ? false : { y: SHOWN }}
            animate={{
              x: side === 1 ? lean : `calc(-1 * ${lean})`,
              y: wins && !still ? [0, -22, 0, -7, 0] : 0,
              rotate: still || pose === 'open' ? 0 : side * (pose === 'peek' || pose === 'draw' ? 7 : 0),
            }}
            transition={still ? { duration: 0 } : { duration: wins ? 0.7 : 0.45, ease: 'easeOut' }}
          >
            <span className="absolute inset-0 overflow-hidden">
              <OtterAvatar look={look} size={SIZE} mood={MOODS[pose][i]} animated={!still} />
            </span>
            <Paws fur={look.fur} />
          </motion.div>
        );
      })}
      {pose === 'draw' && (
        <motion.svg
          viewBox="0 0 24 22" className="absolute left-1/2 top-0 -ml-3 w-6 fill-together"
          initial={still ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.4 }}
          animate={{ opacity: 1, y: -6, scale: 1 }}
          transition={{ duration: still ? 0.2 : 0.7, delay: still ? 0 : 0.35 }}
        >
          <path d="M12 21 C4 15 1 11 1 7 C1 3 4 1 7 1 C9 1 11 2 12 4 C13 2 15 1 17 1 C20 1 23 3 23 7 C23 11 20 15 12 21 Z" />
        </motion.svg>
      )}
    </div>
  );
}
