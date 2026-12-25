import type { JSX } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { now } from '@/core/sdk';
import { useToday } from '@/core/services';
import { cx } from '@/core/ui';
import { ENVELOPE_COPY } from './copy';
import { daysUntil, envelopeWords } from './envelope-view-logic';
import { LookArt } from './looks';
import { usePeople } from './people';
import type { Envelope, EnvelopeLook } from './types';

export interface EnvelopeCardProps {
  envelope: Envelope<unknown>;
  look: EnvelopeLook;
  /** card (default) for a two-column grid; row for a list */
  size?: 'card' | 'row';
  /** tapped while openable or opened */
  onOpen(): void;
  /** tapped while sealed, for example to show details */
  onPress?(): void;
}

export function EnvelopeCard({ envelope: e, look, size = 'card', onOpen, onPress }: EnvelopeCardProps): JSX.Element {
  const { me, partner } = usePeople();
  const today = useToday();
  const words = envelopeWords(e, look, { me: me.name, partner: partner.name, now: now(), today });
  const canRead = e.state === 'openable' || e.state === 'opened';
  const ready = e.state === 'openable' && !e.mine;
  const row = size === 'row';
  const art = (
    <LookArt look={look} size={row ? 58 : 112} stage={e.state === 'opened' ? 'open' : 'closed'} ready={ready}
      days={daysUntil(e.rule, today)} color={e.mine ? me.color : partner.color} />
  );
  const badge = ready ? <span className="inline-flex items-center rounded-pill bg-accent px-3 py-0.5 text-sm font-bold text-accent-ink">{ENVELOPE_COPY.open}</span>
    : !canRead ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2"><Lock size={13} aria-hidden="true" />{ENVELOPE_COPY.sealedWord}</span>
    : null;
  return (
    <button type="button" aria-label={words.spoken} onClick={canRead ? onOpen : onPress} data-envelope-state={e.state}
      className={cx(
        'w-full min-w-0 rounded-card bg-surface text-ink shadow-card transition-transform duration-150 active:scale-[0.98]',
        
        ready && 'border-[2.5px] border-(--oh-select)',
        row ? 'flex min-h-16 items-center text-left gap-3 px-3 py-2' : 'flex min-h-[188px] flex-col items-center gap-1 px-3 pt-3 pb-3 text-center',
      )}>
      {art}
      <span className={cx('flex min-w-0 flex-1 flex-col', !row && 'w-full items-center')}>
        <span className={cx('w-full font-display leading-tight break-words', row ? 'line-clamp-1 text-base' : 'line-clamp-2 text-base')}>{e.label}</span>
        <span className="line-clamp-1 w-full text-sm text-ink-2">{words.who}</span>
        {words.rule && <span className={cx('w-full text-sm text-ink-2', row ? 'line-clamp-1' : 'line-clamp-2')}>{words.rule}</span>}
      </span>
      {badge && <span className={cx('shrink-0', !row && 'mt-1')}>{badge}</span>}
      {row && !badge && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />}
    </button>
  );
}
