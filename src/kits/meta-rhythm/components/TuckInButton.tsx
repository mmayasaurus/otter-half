// "That's me for today" (spec 4.9). An end to the day, not a lock: everything keeps working.
import { Moon } from 'lucide-react';
import { Button } from '@/core/ui';
import { useWallet } from '@/core/rewards';
import { useLocalDay, useTuckedIn } from '../hooks';
import { t } from '../strings';
import type { DayKey } from '../types';
import { sounds } from './sound';

export function TuckInButton({ variant = 'chip' }: { variant?: 'chip' | 'row' }) {
  const { tuckedIn, bothTuckedIn, tuckIn } = useTuckedIn();
  const { resting } = useWallet();
  const day = useLocalDay();
  const press = (): void => {
    sounds.tuck();
    void tuckIn('manual');
  };
  if (!tuckedIn) {
    return variant === 'chip' ? (
      <Button size="sm" variant="secondary" icon={Moon} onClick={press}>{t('btn.tuck')}</Button>
    ) : (
      <Button block variant="secondary" icon={Moon} onClick={press}>{t('btn.tuck')}</Button>
    );
  }
  if (variant === 'chip') {
    return (
      <span className="mr-fade inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-ink-2" role="status">
        <Moon size={16} aria-hidden="true" /> {t('tuck.after')}
      </span>
    );
  }
  return <TuckedNote both={bothTuckedIn} resting={resting} day={day} />;
}

export function TuckedNote({ both, resting, day }: { both: boolean; resting: boolean; day: DayKey }) {
  return (
    <div className="mr-fade flex items-center gap-4 rounded-card bg-pearl-soft px-4 py-3.5" role="status">
      <NappingMoon both={both} />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold text-ink">{t('tuck.after')}</p>
        <p className="text-[0.95rem] text-ink-2">{both ? t('tuck.both') : t.any('tuck.line', undefined, { seed: day })}</p>
        {resting && <p className="text-sm text-ink-2">{t('tuck.resting')}</p>}
      </div>
    </div>
  );
}

function NappingMoon({ both }: { both: boolean }) {
  return (
    <svg width="56" height="52" viewBox="0 0 56 52" aria-hidden="true" className="shrink-0">
      <path d="M31 8A19 19 0 1 0 45 37A16 16 0 0 1 31 8Z" fill="var(--oh-select)" stroke="var(--oh-shell)" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M19 27q3 3 6 0M22 35q4 2.4 8-.4" fill="none" stroke="var(--oh-select-ink)" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="none" stroke="var(--oh-pearl)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path className="mr-z" d="M42 15h5l-5 6h5" />
        <path className="mr-z" style={{ animationDelay: '0.9s' }} d="M49 5h4l-4 5h4" />
        {both && <path className="mr-z" style={{ animationDelay: '1.7s' }} d="M38 26h4l-4 5h4" />}
      </g>
    </svg>
  );
}
