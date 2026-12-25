import { useId, useState } from 'react';
import { t, tv } from '../logic';
import type { HomeModel } from '../model/useHomeModel';
import { Block, TextButton } from './parts';
import { TodayChips } from './TodayRow';

export function TuckedStrip({ model }: { model: HomeModel }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Block title={t('title.today')} hidden>
      <div data-testid="tucked-strip" className="rounded-card bg-surface p-4 pb-1.5 shadow-card">
        <div className="flex items-start gap-3">
          <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true" className="mt-0.5 shrink-0 text-pearl"><path d="M14.5 2.5a9.7 9.7 0 1 0 7 14A8.5 8.5 0 0 1 14.5 2.500Z" fill="currentColor" /></svg>
          <div className="min-w-0">
            <p className="font-display text-[1.15rem] font-semibold leading-snug text-ink">{tv(`tuck.${model.tuckReason}.`, `${model.day}|${model.me.id}`, { me: model.me.name })}</p>
            <p className="mt-0.5 text-[0.95rem] text-ink-2">{t('tuck.sub')}</p>
          </div>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 px-2">
          {model.today.length > 0 ? (
            <TextButton aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'tuck.hideSet' : 'tuck.showSet')}</TextButton>
          ) : <span />}
          {model.dimmed && <TextButton onClick={model.lightsUp}>{t('tuck.lightsUp')}</TextButton>}
        </div>
      </div>
      {open && <div id={id} className="pt-2"><TodayChips model={model} /></div>}
    </Block>
  );
}
