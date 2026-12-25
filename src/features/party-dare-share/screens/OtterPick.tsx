import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { Kind } from '../game';

/** My otter does a flip and lands on its choice. */
export function OtterPick({ me, kind, onDone }: { me: Member; kind: Kind; onDone: (kind: Kind) => void }) {
  const still = useReducedMotion();
  const [landed, setLanded] = useState(still);
  useEffect(() => {
    sfx.play('whoosh');
    const timers = [
      setTimeout(() => { setLanded(true); sfx.play('pop'); haptics.medium(); }, still ? 0 : 560),
      setTimeout(() => onDone(kind), still ? 200 : 900),
    ];
    return () => timers.forEach(clearTimeout);
  }, [still, kind, onDone]);
  return (
    <div role="status" aria-label={landed ? `The otter says: ${kind}` : 'The otter is thinking'} className="flex flex-col items-center gap-6 py-10">
      <motion.div initial={still ? { opacity: 0 } : { y: 0, rotate: 0 }} animate={still ? { opacity: 1 } : { y: [0, -88, 0], rotate: [0, 200, 360] }}
        transition={{ duration: still ? 0.2 : 0.56, ease: 'easeInOut' }}>
        <PartnerOtter who={me} size={96} mood={landed ? 'smug' : 'curious'} silent />
      </motion.div>
      <div className="grid w-full grid-cols-2 gap-3">
        {(['share', 'dare'] as const).map((k) => (
          <motion.p key={k} animate={landed && k === kind && !still ? { scale: [1, 1.12, 1.04] } : { scale: 1 }}
            className={cx('flex min-h-24 items-center justify-center rounded-[1.125rem] border-[3px] text-[1.125rem] font-bold',
              landed && k === kind ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink-2', landed && k !== kind && 'opacity-50')}>
            {k === 'share' ? 'Share' : 'Dare'}
          </motion.p>
        ))}
      </div>
    </div>
  );
}
