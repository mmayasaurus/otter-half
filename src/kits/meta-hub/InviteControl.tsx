// "Invite Sam": one tap to open, one tap to send. Nothing here ever waits.
import { useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, usePartner } from '@/core/sdk';
import { Button, toast } from '@/core/ui';
import { Bottle } from './art';
import { REINVITE_MS } from './data';
import { useInvite } from './stores';
import { t } from './strings';
import type { InviteWhen } from './types';

const WHEN: readonly InviteWhen[] = ['now', 'tonight', 'whenever'];

export function InviteControl({ id }: { id: string }): ReactElement | null {
  const partner = usePartner();
  const { outgoing, canSend, restingToday, send } = useInvite(id);
  const [asking, setAsking] = useState(false);
  const [flying, setFlying] = useState(false);
  const reduced = useReducedMotion();
  if (!partner) return null;

  const resting = outgoing !== null && now() - outgoing.at < REINVITE_MS;
  const pickWhen = (when: InviteWhen): void => {
    setAsking(false);
    setFlying(!reduced);
    sfx.play('whoosh');
    haptics.light();
    send(when).catch(() => toast(t('toast.trouble.body'), { tone: 'warn' }));
  };

  if (canSend && asking) {
    return (
      <div role="group" aria-label={t('invite.when')} className="flex flex-col gap-2">
        <p className="text-center text-[0.9rem] font-bold text-ink-2">{t('invite.when')}</p>
        <div className="grid grid-cols-3 gap-2">
          {WHEN.map((when) => (
            <Button key={when} variant="secondary" className="!px-2" onClick={() => pickWhen(when)}>
              {t(`invite.${when}`)}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  if (canSend) {
    return (
      <Button variant="secondary" block icon={<Bottle size={22} color={partner.color} />} onClick={() => setAsking(true)}>
        {t('invite.button', { partner: partner.name })}
      </Button>
    );
  }
  return (
    <p role="status" className="relative flex min-h-12 items-center justify-center gap-2 text-center text-[0.95rem] font-bold text-ink-2">
      <AnimatePresence>
        {flying && (
          <motion.span className="absolute left-1/2" initial={{ x: -10, y: 0, opacity: 1 }} animate={{ x: 190, y: [0, -8, 2, -6], opacity: [1, 1, 1, 0] }} transition={{ duration: 0.4 }} onAnimationComplete={() => setFlying(false)}>
            <Bottle size={30} color={partner.color} />
          </motion.span>
        )}
      </AnimatePresence>
      {resting ? t('invite.sent') : restingToday ? t('invite.resting') : null}
    </p>
  );
}
