// The quiet rows between messages: days, the divider, system lines, photos on their way, the typing dots, the
// beginning of the thread.
import type { ReactElement } from 'react';
import { motion } from 'motion/react';
import { Ear } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import type { Member } from '@/core/sdk';
import { Button, OtterAvatar, Skeleton, cx, formatDay } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import type { Msg } from '../model';
import { dayKeyToNoon, dayLabel } from '../logic/rows';
import type { SystemVariant } from '../logic/rows';
import { t } from '../content/copy';
import { earLabel } from '../content/ear';
import { outbox } from '../data/outbox';
import type { OutboxView } from '../data/outbox';
import { useRowActions } from './actions';
import { PhotoGrid } from './PhotoGrid';

export function DayRow({ dayKey, today }: { dayKey: string; today: string }): ReactElement {
  const label = dayLabel(dayKey, today);
  const words = label.kind === 'today' ? 'Today' : label.kind === 'yesterday' ? 'Yesterday' : label.kind === 'weekday' ? label.name : formatDay(dayKeyToNoon(dayKey));
  return <p className="py-3 text-center text-xs font-extrabold text-ink-2">{words}</p>;
}

export function LeftForYou(): ReactElement {
  return (
    <div role="separator" aria-label={t('divider.left')} className="flex items-center gap-3 px-6 py-3">
      <span aria-hidden="true" className="h-0.5 flex-1 rounded-pill bg-accent/40" />
      <span aria-hidden="true" className="rounded-pill bg-accent-soft px-3 py-1 font-display text-sm font-semibold text-ink">{t('divider.left')}</span>
      <span aria-hidden="true" className="h-0.5 flex-1 rounded-pill bg-accent/40" />
    </div>
  );
}

export function SystemRow({ msg, mine, variant, name }: { msg: Msg; mine: boolean; variant: SystemVariant; name: string }): ReactElement {
  const actions = useRowActions();
  if (variant === 'ear') {
    const label = earLabel(msg.d.ear?.mode);
    const words = `${mine ? t('ear.markerMine', { label }) : t('ear.marker', { name, label })}${msg.d.ear?.helped ? t('ear.markerHelped') : ''}`;
    const chip = 'inline-flex min-h-9 max-w-full items-center gap-2 rounded-pill bg-together-soft px-4 py-1.5 text-sm font-bold text-ink';
    const body = (
      <>
        <Ear className="size-4 shrink-0" aria-hidden="true" />
        <span className="[overflow-wrap:anywhere]">{words}</span>
      </>
    );
    return (
      <div className="flex justify-center px-6 py-2">
        {mine ? <button type="button" className={cx(chip, 'min-h-11')} aria-haspopup="dialog" onClick={() => actions.menu(msg)}>{body}</button> : <span className={chip}>{body}</span>}
      </div>
    );
  }
  return (
    <p className="px-8 py-2 text-center text-sm text-ink-3">
      {variant === 'unknown' ? t('unknown.kind') : mine ? t('unsent.mine') : t('unsent.theirs', { name })}
    </p>
  );
}

export function OutboxRow({ item }: { item: OutboxView }): ReactElement {
  return (
    <div className="flex flex-col items-end gap-0.5 px-[12px] pb-2.5" role="article" aria-label={`You: ${item.photos.length === 1 ? '1 photo' : `${item.photos.length} photos`}, ${item.failed ? 'not sent' : 'waiting to send'}`}>
      <div className={cx('rounded-card bg-primary-soft p-1.5', item.failed && 'ring-2 ring-bad')}>
        <PhotoGrid photos={item.photos} alt={item.text || 'Your photo'} />
        {item.text ? <p className="max-w-[min(260px,72vw)] whitespace-pre-wrap px-2 pb-1 pt-2 text-[0.9875rem] leading-snug text-ink [overflow-wrap:anywhere]">{item.text}</p> : null}
      </div>
      {item.failed ? (
        <div className="flex items-center gap-1 text-sm">
          <span className="font-bold text-ink">{t('photo.failed')}</span>
          <Button variant="ghost" size="sm" onClick={() => outbox().retry(item.key)}>{t('thread.retry')}</Button>
          <Button variant="ghost" size="sm" onClick={() => outbox().remove(item.key)}>Remove</Button>
        </div>
      ) : <SyncWave pending size={16} />}
    </div>
  );
}

export function TypingRow({ partner }: { partner: Member }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <div className="flex items-end gap-[6px] px-[12px] pb-2.5 pt-1" aria-hidden="true" data-testid="typing">
      <OtterAvatar look={partner.otter} size={24} animated={false} />
      <span className="flex h-10 items-end gap-1.5 rounded-card rounded-bl-md border border-line bg-surface px-3.5 pb-2.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i} className="block rounded-pill border-2 border-primary bg-primary-soft" style={{ width: 8 + i, height: 8 + i }}
            animate={reduced ? { opacity: [0.4, 1, 0.4] } : { y: [0, -8, 0], scale: [0.85, 1.15, 0.85], opacity: [0.6, 1, 0.6] }}
            transition={{ duration: 1.3, repeat: Infinity, delay: i * 0.24, ease: 'easeInOut' }}
          />
        ))}
      </span>
    </div>
  );
}

/** Two otters, paw in paw. */
export function Floating({ me, partner, size = 68 }: { me: Member; partner: Member | null; size?: number }): ReactElement {
  const reduced = useReducedMotion();
  const bob = (delay: number) => (reduced ? {} : { animate: { y: [0, -4, 0], rotate: [0, 1.5, 0] }, transition: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' as const, delay } });
  return (
    <span aria-hidden="true" className="relative inline-flex items-end">
      <motion.span {...bob(0)}><OtterAvatar look={me.otter} size={size} mood="happy" /></motion.span>
      <motion.span {...bob(0.5)} className={cx('-ml-3', !partner && 'opacity-40')}><OtterAvatar look={partner?.otter} size={size} mood={partner ? 'happy' : 'sleepy'} /></motion.span>
      <svg viewBox="0 0 120 14" className="absolute -bottom-2 left-1/2 w-[125%] -translate-x-1/2 fill-none stroke-primary" strokeWidth="3" strokeLinecap="round">
        <path d="M4 7q9-7 18.700 0t18.700 0t18.700 0t18.700 0t18.700 0t18.700 0" />
      </svg>
    </span>
  );
}

export function Beginning({ me, partner, createdAt }: { me: Member; partner: Member | null; createdAt: number }): ReactElement {
  return (
    <div className="flex flex-col items-center gap-5 px-8 pb-5 pt-6 text-center">
      <Floating me={me} partner={partner} />
      <p className="font-display text-base font-semibold text-ink-2">{t('thread.begin', { day: formatDay(createdAt) })}</p>
    </div>
  );
}

export function LoadingBubbles(): ReactElement {
  return (
    <div className="flex flex-col gap-3 px-3 py-4" role="status" aria-label="Opening your thread">
      {[52, 68, 40, 74, 46, 60].map((w, i) => (
        <Skeleton key={w} width={`${w}%`} height={i % 3 === 1 ? 64 : 40} className={cx('rounded-card', i % 2 === 1 && 'self-end')} />
      ))}
    </div>
  );
}
