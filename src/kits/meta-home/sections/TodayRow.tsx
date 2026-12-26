// Today's set as chips, or the calm strip once tucked in (spec 4.7, 4.8).
import { useEffect, useRef, useState } from 'react';
import { cx, Skeleton } from '@/core/ui';
import { isComplete, t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import type { HomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { BottleGlyph } from '../touch/TouchGlyph';
import type { TodayItem } from '../types';
import { homeLinks } from '../wiring';
import { Coach } from './Coach';
import { Block, TextButton } from './parts';
import { TuckedStrip } from './TuckedStrip';

function TodayChip({ item, model }: { item: TodayItem; model: HomeModel }) {
  const complete = isComplete(item);
  const sub =
    item.state === 'done' ? t('today.done')
      : item.state === 'saved-for-partner' ? (model.partner ? t('today.saved', { partner: model.partner.name }) : t('today.savedSolo'))
      : null;
  return (
    <button
      type="button"
      data-state={item.state}
      aria-label={sub ? `${item.label}, ${sub}` : item.label}
      onClick={() => {
        model.clearCoach('today');
        port().go(item.link);
      }}
      className={cx(
        'relative flex min-h-[5.5rem] w-[6.5rem] flex-col items-start justify-between gap-1 rounded-control border p-2.5 text-left transition-transform active:scale-95',
        complete ? 'border-transparent bg-primary-soft' : 'border-line bg-surface shadow-card',
      )}
    >
      <span className="flex w-full items-start justify-between">
        <span aria-hidden="true" className={cx('text-[1.5rem] leading-none', complete && 'opacity-80')}>{item.icon}</span>
        {item.state === 'done' && (
          <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true" className="text-primary"><circle cx={12} cy={12} r={11} fill="currentColor" /><path d="m7 12.3 3.5 3.5L17 9" fill="none" stroke="var(--oh-primary-ink)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
        )}
        {item.state === 'saved-for-partner' && <BottleGlyph size={20} className="text-primary" />}
      </span>
      <span className="block w-full">
        <span className="line-clamp-2 text-[0.9rem] font-extrabold leading-[1.15] text-ink">{item.label}</span>
        {sub && <span className="block text-[0.78rem] font-bold leading-tight text-ink-2">{sub}</span>}
      </span>
    </button>
  );
}

/** Sideways row with snap; the trailing edge fades only while there is more to see. */
export function TodayChips({ model }: { model: HomeModel }) {
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const count = model.today.length;
  useEffect(() => {
    const el = row.current;
    if (!el) return undefined;
    const read = (): void => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
    read();
    el.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read);
    return () => {
      el.removeEventListener('scroll', read);
      window.removeEventListener('resize', read);
    };
  }, [count]);
  return (
    <ul
      ref={row}
      className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 py-1"
      style={more ? { maskImage: 'linear-gradient(to right, #000 82%, transparent)' } : undefined}
    >
      {model.today.map((item) => (
        <li key={item.id} className="flex shrink-0 snap-start"><TodayChip item={item} model={model} /></li>
      ))}
    </ul>
  );
}

/** Renders inside HomeScreen, whose model it reads; anywhere else it draws nothing. */
export function TodayRow() {
  const model = useHomeModel();
  if (!model) return null;
  if (model.tucked) return <TuckedStrip model={model} />;
  const empty = model.today.length === 0;
  return (
    <>
      <Coach id="today" />
      <Block title={t('title.today')}>
        {!model.ready || (empty && !model.todaySettled) ? (
          <div className="flex gap-2 py-1" aria-hidden="true">
            {[0, 1, 2].map((i) => <Skeleton key={i} width={104} height={88} />)}
          </div>
        ) : empty ? (
          <div>
            <p className="text-ink-2">{t('today.empty')}</p>
            <TextButton className="mx-0 px-0" onClick={() => port().go(homeLinks().hub)}>{t('today.emptyLink')}</TextButton>
          </div>
        ) : (
          <TodayChips model={model} />
        )}
        <div className="flex justify-end">
          <TextButton onClick={model.callItADay}>{t('today.tuck')}</TextButton>
        </div>
      </Block>
    </>
  );
}
