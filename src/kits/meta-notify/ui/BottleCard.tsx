// Today's bottle: every bit of app news in one card (spec 4.9). Empty means absent, never "nothing new".
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Button, Card } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { NOTIFY_CONFIG } from '../config';
import { dayKeyAt } from '../logic/time';
import { quietly, useInboxSnapshot } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { BottleArt, CorkArt } from './art';
import { NoticePicture } from './parts';
import { useNoticeWords } from './NoticeRow';
import type { Notice } from '../types';

function BottleLine({ notice }: { notice: Notice }) {
  const { runtime } = useKit();
  const { title, sealed } = useNoticeWords(notice, 'row');
  return (
    <li>
      <button type="button" onClick={() => runtime.open(notice)} className="flex min-h-11 w-full items-center gap-3 rounded-2xl py-1 text-left">
        <NoticePicture notice={notice} sealed={sealed} size={34} />
        <span className="line-clamp-2 min-w-0 flex-1 leading-snug font-semibold text-pretty break-words text-ink">{title}</span>
      </button>
    </li>
  );
}

export function BottleCard({ variant = 'home' }: { variant?: 'home' | 'inbox' } = {}) {
  const { inbox, platform } = useKit();
  const { bottle, bottleSeenDay, loading } = useInboxSnapshot();
  const still = useReducedMotion();
  // 'arrive': the cork pops and the scroll unrolls, once a day. 'cork': the card bobs away.
  const [scene, setScene] = useState<'rest' | 'arrive' | 'cork'>('rest');
  // On the inbox "+2 more" opens the scroll further: there is no other page to send anybody to.
  const [whole, setWhole] = useState(false);
  const asked = useRef(false);
  const has = bottle.length > 0;

  useEffect(() => {
    if (!has || loading || asked.current) return;
    asked.current = true;
    const today = dayKeyAt(platform.now(), platform.tz());
    if (bottleSeenDay === today) return;
    if (!still) setScene('arrive');
    quietly(inbox.patchState({ bottleSeenDay: today }));
  }, [has, loading, bottleSeenDay, inbox, platform, still]);

  if (!has) return null;
  const { maxLines } = NOTIFY_CONFIG.bottle;
  const lines = whole ? bottle : bottle.slice(0, maxLines);
  const more = bottle.length - lines.length;
  const cork = (): void => {
    platform.cue('cork');
    setScene('cork');
    // The card bobs away first, then its lines leave.
    platform.later(() => {
      quietly(inbox.cork());
      setScene('rest');
    }, still ? 150 : 420);
  };
  const arrive = scene === 'arrive';
  return (
    <motion.section
      aria-label={t('bottle.title')} data-testid="bottle-card"
      animate={scene === 'cork' ? (still ? { opacity: 0 } : { y: [0, -6, 10], opacity: [1, 1, 0] }) : { y: 0, opacity: 1 }}
      transition={{ duration: still ? 0.15 : 0.4 }}
    >
      <Card tone="cove" variant={variant === 'inbox' ? 'flat' : 'raised'}>
        <div className="flex items-center gap-3">
          <span className="relative size-14 shrink-0">
            <BottleArt size={56} corked={false} className="absolute inset-0" />
            <motion.span
              className="absolute inset-0"
              initial={false}
              animate={arrive ? { y: [0, -14, -3], rotate: [0, 18, 8] } : { y: 0, rotate: 0 }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            >
              <CorkArt size={56} />
            </motion.span>
          </span>
          <h2 className="min-w-0 flex-1 font-display text-xl leading-tight font-bold text-ink">{t('bottle.title')}</h2>
          <Button size="sm" variant="ghost" onClick={cork} disabled={scene === 'cork'}>{t('bottle.cork')}</Button>
        </div>
        <motion.div
          key={arrive ? 'arrive' : 'rest'} className="origin-top overflow-hidden"
          initial={arrive ? { height: 0, opacity: 0 } : false} animate={{ height: 'auto', opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.3, ease: 'easeOut' }}
        >
          <ul className="mt-2 flex flex-col gap-0.5">
            {lines.map((n) => <BottleLine key={n.id} notice={n} />)}
          </ul>
          {more > 0 && (
            <button
              type="button" className="min-h-11 px-1 text-sm font-bold text-primary"
              onClick={() => (variant === 'inbox' ? setWhole(true) : platform.go('/inbox'))}
            >
              {t('bottle.more', { n: more })}
            </button>
          )}
        </motion.div>
      </Card>
    </motion.section>
  );
}
