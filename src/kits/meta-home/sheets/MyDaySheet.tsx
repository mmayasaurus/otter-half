import { Button, Chip, formatDay, formatTime, SegmentedControl, Sheet, Switch } from '@/core/ui';
import type { ReactNode } from 'react';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import type { HomeModel, NapAsk } from '../model/useHomeModel';
import { patchMe } from '../model/useMe';
import { port } from '../port';
import { report } from '../touch/sendTouch';
import type { Pace } from '../types';

function Group({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4">
      <h3 className="font-display text-[1.1rem] font-semibold text-ink">{title}</h3>
      <p aria-live="polite" className="mb-2.5 text-[0.92rem] leading-snug text-ink-2">{hint}</p>
      {children}
    </section>
  );
}

/** The rhythm kit ends every stay ashore after two weeks at most, so "until I'm back" asks for all of it. */
const ASHORE: readonly { days: number; key: 'myday.ashore.1' | 'myday.ashore.3' | 'myday.ashore.7' | 'myday.ashore.open' }[] = [
  { days: 1, key: 'myday.ashore.1' }, { days: 3, key: 'myday.ashore.3' }, { days: 7, key: 'myday.ashore.7' }, { days: 14, key: 'myday.ashore.open' },
];
const QUIET = [1, 4, 24] as const;
const PACES: readonly Pace[] = ['light', 'regular', 'lots'];

export function MyDaySheet() {
  const model = useHomeModel();
  if (!model) return null;
  return (
    <Sheet open={model.sheet === 'myday'} onClose={model.close} title={t('myday.title')}>
      <Body model={model} />
    </Sheet>
  );
}

/** '9:40 PM', or 'tomorrow, 9:40 PM'. */
function untilWords(until: number, now: number): string {
  const day = formatDay(until, now);
  if (day === 'Today') return formatTime(until);
  return `${day === 'Tomorrow' ? 'tomorrow' : day}, ${formatTime(until)}`;
}

function Body({ model }: { model: HomeModel }) {
  const p = port();
  const ashore = p.useAshore();
  const quiet = p.useQuietTide();
  const [pace, setPace] = p.usePace();
  const { partner, meDoc } = model;
  const quietTill = model.quiet && quiet.until !== null ? untilWords(quiet.until, p.now()) : null;

  const startQuiet = (hours: 1 | 4 | 24 | null): void => {
    quiet.set(hours).catch(report('quiet tide'));
  };
  const answer = (ask: NapAsk, share: boolean): void => {
    model.setAsking(null);
    if (ask === 'tuck') {
      model.close();
      model.tuckMeIn(share);
      return;
    }
    patchMe({ napShare: share });
    startQuiet(ask);
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      {model.asking !== null && partner ? (
        <div role="group" aria-labelledby="mh-nap-ask" className="rounded-card bg-pearl-soft p-4">
          <p id="mh-nap-ask" className="mb-3 font-display text-[1.1rem] font-semibold leading-snug text-ink">{t('myday.napAsk', { partner: partner.name })}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => answer(model.asking!, true)}>{t('myday.napYes')}</Button>
            <Button variant="secondary" onClick={() => answer(model.asking!, false)}>{t('myday.napNo')}</Button>
          </div>
        </div>
      ) : (
        <Button block disabled={model.tucked} onClick={model.callItADay}>{t(model.tucked ? 'today.tucked' : 'today.tuck')}</Button>
      )}

      <Group title={t('myday.ashore')} hint={t('myday.ashoreHint')}>
        {ashore.ashore ? (
          <Button variant="secondary" onClick={() => void ashore.set(null).catch(report('coming aboard'))}>{t('myday.aboard')}</Button>
        ) : (
          <div className="flex flex-wrap gap-2">
            {ASHORE.map(({ days, key }) => (
              <Chip key={key} onClick={() => void ashore.set(days).catch(report('going ashore'))}>{t(key)}</Chip>
            ))}
          </div>
        )}
      </Group>

      <Group title={t('myday.quiet')} hint={quietTill === null ? t('myday.quietHint') : t('myday.quietUntil', { time: quietTill })}>
        <div className="flex flex-wrap gap-2">
          {QUIET.map((hours) => (
            <Chip key={hours} onClick={() => (partner && meDoc.napShare === null ? model.setAsking(hours) : startQuiet(hours))}>{t(`myday.quiet.${hours}`)}</Chip>
          ))}
          <Chip selected={!model.quiet} onClick={() => startQuiet(null)}>{t('myday.quiet.off')}</Chip>
        </div>
      </Group>

      <Group title={t('myday.pace')} hint={t('myday.paceHint')}>
        <SegmentedControl label={t('myday.pace')} value={pace} onChange={(v) => setPace(v as Pace)} options={PACES.map((v) => ({ value: v, label: t(`myday.pace.${v}`) }))} />
      </Group>

      <div className="border-t border-line pt-3">
        <Switch label={t('myday.nap')} value={meDoc.napShare === true} onChange={(v) => patchMe({ napShare: v })} />
      </div>
    </div>
  );
}
