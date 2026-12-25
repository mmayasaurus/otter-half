// The receiving side of the basket: wrapped until tapped, then the note unfolds and the gift bounces out.
import { useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { BasketArt, ClamArt, GiftArt } from '../art/things';
import { useBasket } from '../basket';
import { giftById } from '../content/gifts';
import { useBasketDocs, useCrew } from '../hooks';
import { stillWrapped } from '../logic/basket';
import { useEnv } from '../ports';
import { t } from '../strings';
import { Frame } from './parts';

export function BasketReveal(): ReactElement {
  const crew = useCrew();
  const reduced = useReducedMotion();
  const { basket, open } = useBasket();
  const { docs } = useBasketDocs(crew?.raft.firstAboard);
  const [unwrapped, setUnwrapped] = useState(() => !stillWrapped(docs));
  const from = crew?.partner;
  const gift = giftById(basket.gift?.giftId);
  const show = (delay: number) => (reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.15 } }
    : { initial: { opacity: 0, y: 26, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, transition: { delay, type: 'spring' as const, stiffness: 150, damping: 14 } });

  if (basket.tuckedCount === 0) return <p className="py-10 text-center text-ink-2">{t('basket.receive.none')}</p>;
  if (!unwrapped) {
    return (
      <button
        type="button" data-basket-closed
        className="mx-auto flex flex-col items-center gap-3 rounded-card p-6 active:scale-[0.98]"
        onClick={() => {
          sfx.play('slide', { pitch: 0.7 });
          sfx.play('flip', { delay: 0.35 });
          if (gift) sfx.play('pop', { delay: 0.7 });
          setUnwrapped(true);
          void open();
        }}
      >
        <BasketArt size={190} bow={from?.color} />
        <span className="font-display text-xl text-ink">{t('basket.receive.tap')}</span>
      </button>
    );
  }
  return (
    <div className="flex flex-col items-center gap-4">
      <BasketArt open size={132} />
      {basket.note && (
        <motion.div {...show(0.25)} className="relative w-full max-w-[22rem] -rotate-1 rounded-[6px] bg-surface p-5 shadow-pop">
          <span className="absolute -top-2 left-1/2 h-5 w-16 -translate-x-1/2 rotate-2 rounded-[3px] opacity-70" style={{ background: from?.color }} aria-hidden="true" />
          <p className="whitespace-pre-wrap break-words text-[1.06rem] leading-relaxed text-ink">{basket.note.text}</p>
          <p className="mt-3 text-right font-display text-ink-2">{from?.name}</p>
        </motion.div>
      )}
      {gift && (
        <motion.div {...show(0.6)} className="flex w-full max-w-[22rem] items-center gap-4 rounded-card bg-surface p-4 shadow-card">
          <GiftArt id={gift.id} size={76} />
          <div className="min-w-0">
            <p className="text-sm text-ink-2">{t('basket.receive.gift')}</p>
            <p className="font-extrabold text-ink">{gift.name}</p>
            {basket.gift?.tag && <p className="mt-1.5 inline-block break-words rounded-[8px] bg-shell-soft px-2.5 py-1 text-[0.95rem] text-ink">{basket.gift.tag}</p>}
          </div>
        </motion.div>
      )}
      {basket.answer && (
        <motion.div {...show(0.85)} className="flex w-full max-w-[22rem] items-center gap-4 rounded-card bg-surface p-4 shadow-card">
          <ClamArt color={from?.color ?? '#b98a5b'} size={62} />
          <p className="text-ink">{t('basket.receive.clam')}</p>
        </motion.div>
      )}
    </div>
  );
}

/** /welcome/basket for the receiver: also where a late basket opens from the inbox. */
export function BasketOpen(): ReactElement {
  const env = useEnv();
  const crew = useCrew();
  const { basket } = useBasket();
  const { mine } = useMineAnswer();
  return (
    <Frame
      title={t('basket.receive.title', { name: crew?.partner?.name ?? t('friend') })} back={() => env.nav.go('/')}
      footer={basket.answer && !mine
        ? <Button size="lg" block onClick={() => env.nav.go('/welcome/first-question')}>{t('first.title')}</Button>
        : <Button size="lg" block onClick={() => env.nav.go('/')}>{t('invite.btn.raft')}</Button>}
    >
      <BasketReveal />
    </Frame>
  );
}
function useMineAnswer(): { mine: boolean } {
  const crew = useCrew();
  const { firstq } = useBasketDocs(crew?.raft.firstAboard);
  return { mine: firstq.some((d) => d.memberId === crew?.me.id) };
}
