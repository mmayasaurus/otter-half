import { memo } from 'react';
import { Card } from '@/core/ui';
import { t, tv } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';

export const PawHoldSection = memo(function PawHoldSection() {
  const p = port();
  const model = useHomeModel();
  const { complete, live } = p.usePawHold();
  if (!model?.partner) return null;
  if (complete && !live) {
    return (
      <section aria-labelledby="mh-paw" className="flex min-h-11 items-center gap-2.5 rounded-pill bg-good-soft px-4 text-ink">
        <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-good"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        <h2 id="mh-paw" className="sr-only">{t('title.pawHold')}</h2>
        <p className="font-bold">{tv('paw.held.', model.day)}</p>
      </section>
    );
  }
  const { PawHoldPad } = p.ui;
  return (
    <Card as="section" aria-labelledby="mh-paw">
      <h2 id="mh-paw" className="mb-2 font-display text-[1.2rem] font-semibold text-ink">{t('title.pawHold')}</h2>
      <div className="flex flex-col items-center"><PawHoldPad size={96} /></div>
    </Card>
  );
});
