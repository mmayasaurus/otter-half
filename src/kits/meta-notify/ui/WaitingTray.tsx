// The row of chips on home: what wants an answer from me (spec 3.4). Handled ones sail off as paper boats.
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useState } from 'react';
import type { Ref } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useInbox } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import type { Notice } from '../types';
import { PaperBoatArt } from './art';
import { NoticePicture } from './parts';
import { useNoticeWords } from './NoticeRow';

export interface WaitingTrayProps {
  /** Chips before "and {n} more". Default 3. */
  max?: number;
  /** Say "Nothing needs you right now." instead of showing nothing. */
  showEmpty?: boolean;
  /** The last chip says "and more in Bottle Post" without a number. */
  plainOverflow?: boolean;
}

const CHIP = 'flex min-h-12 max-w-[220px] items-center gap-2 rounded-pill border border-line bg-surface py-1.5 pr-4 pl-1.5 text-left shadow-card';

function TrayChip({ notice, ref }: { notice: Notice; ref?: Ref<HTMLLIElement> }) {
  const { runtime, inbox } = useKit();
  const { title, sealed } = useNoticeWords(notice, 'tray');
  const present = useIsPresent();
  const still = useReducedMotion();
  // Only something that was dealt with sails; a chip pushed out by a newer one just fades.
  const sails = !present && !still && inbox.find(notice.id)?.resolvedAt !== undefined;
  return (
    <motion.li
      ref={ref} layout={still ? false : 'position'} className="relative shrink-0" data-notice={notice.id}
      initial={{ opacity: 0, scale: still ? 1 : 0.9 }} animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15, delay: sails ? 0.4 : 0 } }}
    >
      <motion.button
        type="button" onClick={() => runtime.open(notice)} className={CHIP} disabled={!present}
        animate={sails ? { scaleX: 0.6, opacity: 0 } : { scaleX: 1, opacity: 1 }} transition={{ duration: 0.12 }}
      >
        <NoticePicture notice={notice} sealed={sealed} size={34} />
        <span className="min-w-0 truncate text-sm font-bold text-ink">{title}</span>
      </motion.button>
      {sails && (
        <motion.span
          aria-hidden="true" className="absolute inset-y-0 left-1/3 flex items-center"
          initial={{ opacity: 0, x: 0 }} animate={{ opacity: [0, 1, 1, 0], x: [0, 30, 75, 130], y: [0, -6, 5, -4], rotate: [0, -6, 5, -4] }}
          transition={{ duration: 0.42, delay: 0.08, ease: 'easeIn' }}
        >
          <PaperBoatArt size={34} />
        </motion.span>
      )}
    </motion.li>
  );
}

export function WaitingTray({ max = 3, showEmpty = false, plainOverflow = false }: WaitingTrayProps) {
  const { platform } = useKit();
  const { waiting, loading } = useInbox();
  // Stay until the last boat is out of sight.
  const [open, setOpen] = useState(false);
  const has = waiting.length > 0;
  if (has && !open) setOpen(true);
  if (!has && !open) return showEmpty && !loading ? <p className="py-2 text-sm text-ink-3">{t('tray.empty')}</p> : null;

  const more = waiting.length - max;
  return (
    <ul
      aria-label={t('tray.label')} data-testid="waiting-tray"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none]"
    >
      <AnimatePresence
        mode="popLayout" initial={false}
        onExitComplete={() => {
          if (!has) setOpen(false);
        }}
      >
        {waiting.slice(0, max).map((n) => <TrayChip key={n.id} notice={n} />)}
        {more > 0 && (
          <li key="more" className="shrink-0">
            <button type="button" onClick={() => platform.go('/inbox')} className="min-h-12 rounded-pill px-4 text-sm font-bold text-primary">
              {plainOverflow ? t('tray.plain') : t('tray.more', { n: more })}
            </button>
          </li>
        )}
      </AnimatePresence>
    </ul>
  );
}
