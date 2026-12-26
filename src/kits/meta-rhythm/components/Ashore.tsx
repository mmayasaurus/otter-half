// Going ashore: a break from the shared loops, no reason asked (spec 4.8).
import { useState } from 'react';
import { Button, ChipGroup, Dialog, Sheet, Stepper } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { LABEL, dateLabel, shortName } from '@/core/copy';
import { RHYTHM } from '../config';
import { addDays } from '../daykey';
import { useAshore, useLocalDay } from '../hooks';
import { longerBy } from '../marks';
import { t } from '../strings';
import type { DayKey, MemberId } from '../types';
import { Suitcase } from './art';

export function AshoreBadge({ memberId }: { memberId: MemberId }) {
  const { ashore, until } = useAshore(memberId);
  const { me, partner } = useSession();
  if (!ashore || !until) return null;
  const mine = memberId === me?.id;
  const date = dateLabel(until, 'soft');
  return (
    <AshoreChip
      until={until} color={(mine ? me : partner)?.color}
      title={mine ? t('ashore.now', { date }) : t('ashore.popover', { partner: partner ? shortName(partner.name) : null, date })}
    />
  );
}

/** The chip and the short note behind it. */
export function AshoreChip({ until, color, title }: { until: DayKey; color?: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="relative inline-flex min-h-8 items-center gap-1.5 rounded-pill border border-line bg-surface px-2.5 py-1 text-sm font-semibold text-ink-2 before:absolute before:-inset-1.5 before:content-['']"
      >
        <Suitcase size={18} tag={color} />
        {t('ashore.badge', { date: dateLabel(until, 'soft') })}
      </button>
      <Dialog
        open={open} onClose={() => setOpen(false)} icon={<Suitcase size={40} tag={color} />} title={title} body={t('ashore.popover.more')}
        actions={<Button variant="secondary" onClick={() => setOpen(false)}>{LABEL.gotIt}</Button>}
      />
    </>
  );
}

const PRESETS = RHYTHM.ashore.presets.map((n) => ({ value: n, label: t(`ashore.preset.${n}`) }));

export function AshoreSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const { ashore, until, length, set } = useAshore();
  const today = useLocalDay();
  const [days, setDays] = useState<number>(RHYTHM.ashore.presets[0]);
  const [longer, setLonger] = useState(false);
  // Every opening starts afresh; while closing, the sheet keeps what it showed.
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setLonger(false);
      setDays(RHYTHM.ashore.presets[0]);
    }
  }
  const stayLonger = (): void => {
    setDays(longerBy(length ?? 1));
    setLonger(true);
  };

  const choosing = !ashore || longer;
  const choose = (n: number | null): void => {
    void set(n);
    onClose();
  };
  return (
    <Sheet
      open={open} onClose={onClose} title={t('ashore.title')}
      footer={
        choosing ? (
          <div className="flex gap-3">
            <Button variant="ghost" className="shrink-0" onClick={() => (longer ? setLonger(false) : onClose())}>{longer ? LABEL.back : LABEL.notNow}</Button>
            <Button block onClick={() => choose(days)}>{t(longer ? 'btn.setDate' : 'btn.goAshore')}</Button>
          </div>
        ) : (
          <div className="flex gap-3">
            <Button block variant="secondary" onClick={stayLonger}>{t('btn.stayLonger')}</Button>
            <Button block onClick={() => choose(null)}>{t('btn.imBack')}</Button>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        <div className="flex items-center gap-4">
          <Suitcase size={52} />
          <p className="text-ink-2">{t('ashore.body')}</p>
        </div>
        {ashore && until && <p className="font-display text-lg font-semibold text-ink">{t('ashore.now', { date: dateLabel(until, 'soft') })}</p>}
        {choosing && (
          <>
            <ChipGroup label={t('ashore.stepper')} options={PRESETS} value={days} onChange={(n) => setDays(Number(n))} />
            <Stepper
              label={t('ashore.stepper')} hideLabel value={days} onChange={setDays} min={1} max={RHYTHM.ashore.maxDays}
              formatValue={(n) => t('ashore.days', { n })}
            />
            <p className="font-semibold text-ink" aria-live="polite">{t('ashore.back', { date: dateLabel(addDays(today, days), 'long') })}</p>
          </>
        )}
      </div>
    </Sheet>
  );
}
