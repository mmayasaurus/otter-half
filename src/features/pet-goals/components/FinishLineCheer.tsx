// A cheer the partner left at the finish line, opened by the tick itself: it unfurls from the row, rolls itself up
// after a few seconds, and can be opened again from the small ribbon on the row.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { Ribbon as RibbonIcon } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { notify } from '@/core/services';
import { Button, IconButton, cx, toast } from '@/core/ui';
import { OtterAvatar, OtterReaction, useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import { NOT_SAVED } from '../actions';
import { updateRibbon } from '../ribbons';
import type { Ribbon } from '../ribbons';
import './forage.css';

const OPEN_MS = 6000;

export interface CheerViewProps {
  text: string;
  partnerOtter: string;
  avatar: ReactNode;
  /** missing = there is nothing to wave about (the partner cannot see this goal) */
  onWave?(): void;
  waved: boolean;
  onFold(): void;
  still?: boolean;
}

export function CheerView({ text, partnerOtter, avatar, onWave, waved, onFold, still }: CheerViewProps): ReactNode {
  return (
    <motion.div role="status" className="origin-top overflow-hidden px-3 pb-3" data-still={still || undefined}
      initial={still ? { opacity: 0 } : { opacity: 0, scaleY: 0.2 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 22 }}>
      <div className="flex items-start gap-3 rounded-control bg-together-soft p-3">
        <span className={cx('shrink-0', waved && 'pg-wave-paw')}>{avatar}</span>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onFold} aria-label={`“${text}” Roll the ribbon up`} className="block w-full text-left">
            <span className="block font-display text-lg break-words text-ink">“{text}”</span>
            <span className="block text-sm text-ink-2">{partnerOtter} left this at the finish line.</span>
          </button>
          {onWave && (
            <Button size="sm" variant="ghost" className="mt-1 -ml-2" disabled={waved} onClick={onWave}>{waved ? 'Waved.' : 'Send a paw-wave'}</Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function FinishLineCheer({ ribbon }: { ribbon: Ribbon }): ReactNode {
  const reduced = useReducedMotion();
  const mine = useMyOtter();
  const theirs = usePartnerOtter();
  const [greeting, setGreeting] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => { haptics.medium(); }, []);
  useEffect(() => {
    if (sending) return;
    const timer = setTimeout(() => updateRibbon(ribbon.entryId, { folded: true }), OPEN_MS);
    return () => clearTimeout(timer);
  }, [ribbon.entryId, ribbon.waved, sending]);

  const wave = async (): Promise<void> => {
    if (ribbon.waved || sending) return;
    setSending(true);
    try {
      await notify.partner({
        feature: 'pet-goals', kind: 'info', title: `${mine?.name ?? 'Your other otter'} found your cheer at the finish line`, key: `pet-goals:wave:${ribbon.entryId}`,
      });
      updateRibbon(ribbon.entryId, { waved: true });
      sfx.play('whoosh');
      haptics.tap();
    } catch (error) {
      console.warn('[pet-goals] a paw-wave was not sent', error);
      toast(NOT_SAVED);
    } finally {
      setSending(false);
    }
  };

  return (
    <CheerView text={ribbon.text} partnerOtter={theirs?.name ?? 'Your partner’s otter'} waved={ribbon.waved} still={reduced}
      avatar={greeting && !ribbon.waved
        ? <OtterReaction memberId={ribbon.from} call="chirp" size={72} onDone={() => setGreeting(false)} />
        : <OtterAvatar memberId={ribbon.from} size={56} face="happy" />}
      onWave={ribbon.canWave ? () => void wave() : undefined} onFold={() => updateRibbon(ribbon.entryId, { folded: true })} />
  );
}

/** The rolled-up ribbon on the row. */
export function RibbonGlyph({ entryId }: { entryId: string }): ReactNode {
  return <IconButton label="Open the cheer again" icon={<RibbonIcon className="text-together" />} onClick={() => updateRibbon(entryId, { folded: false })} />;
}
