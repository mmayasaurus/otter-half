import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Gift, PackageOpen } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, Card, EmptyState, Sheet } from '@/core/ui';
import { fill, S } from '../strings';
import type { HintGift, HintGiftSheetProps } from '../types';
import { KelpBundle } from './art';
import { useDuoMembers } from './members';

const UNTIE_MS = 300;

function Note({ note }: { note?: string }) {
  return note ? <p className="mt-2 font-display text-ink-2 italic wrap-anywhere">{note}</p> : null;
}

function GiftCard({ gift, mine, partnerName, onOpen, children }: { gift: HintGift; mine: boolean; partnerName: string; onOpen: () => void; children: () => ReactNode }) {
  const still = useReducedMotion();
  const [untying, setUntying] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const opened = gift.openedAt !== undefined;

  const unwrap = (): void => {
    if (untying) return;
    sfx.play('flip');
    haptics.success();
    onOpen();
    if (still) return;
    setUntying(true);
    timer.current = setTimeout(() => setUntying(false), UNTIE_MS);
  };

  if (mine || (opened && !untying)) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold text-ink-2">{mine ? fill(S.giftTo, { p: partnerName }) : fill(S.giftFrom, { p: partnerName })}</span>
          <Badge tone={opened ? 'good' : 'shell'} icon={opened ? PackageOpen : Gift}>{opened ? S.giftUnwrapped : S.giftStillWrapped}</Badge>
        </div>
        <div className="mt-2">{children()}</div>
        <Note note={gift.note} />
      </motion.div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <motion.span
        className="shrink-0"
        animate={still || untying ? { rotate: 0 } : { rotate: [0, -4, 4, -2, 0] }}
        transition={untying ? { duration: 0.1 } : { duration: 1, repeat: Infinity, repeatDelay: 2.4 }}
      >
        <KelpBundle className="w-[72px]" untying={untying} />
      </motion.span>
      {/* below the bundle, not beside it, once large text leaves too little room */}
      <div className="min-w-0 grow basis-40">
        <p className="text-sm font-bold text-ink-2">{fill(S.giftFrom, { p: partnerName })}</p>
        <p className="text-ink-2">{S.giftWrapped}</p>
        <Button className="mt-2" size="sm" onClick={unwrap}>{S.giftUnwrap}</Button>
      </div>
    </div>
  );
}

/** Pass `incoming` to unwrap gifts, or `sent` to look at what became of mine. */
export function HintGiftSheet({ open, onClose, gifts, render, onOpen, title = S.giftTitle }: HintGiftSheetProps) {
  const { me, partner } = useDuoMembers();
  const partnerName = partner?.name ?? '';
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {gifts.length === 0 ? (
        <EmptyState compact icon={<KelpBundle className="w-[64px]" />} title={fill(S.giftEmpty, { p: partnerName })} />
      ) : (
        <ul className="flex flex-col gap-3">
          {gifts.map((gift) => (
            <li key={gift.id}>
              <Card variant="flat">
                <GiftCard gift={gift} mine={me !== null && gift.from === me.id} partnerName={partnerName} onOpen={() => onOpen(gift.id)}>
                  {() => render(gift)}
                </GiftCard>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
