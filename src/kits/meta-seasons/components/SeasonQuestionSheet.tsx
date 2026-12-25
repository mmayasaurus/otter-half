// A7: which season is it where you are? Asked once per Raft; either partner's answer settles it for both.
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react';
import { Button, Sheet, toast } from '@/core/ui';
import { confirmSeasons, saveMine } from '../actions';
import { SEASON_ICONS } from '../calendar/compose';
import { deviceTimeZone, guessHemisphere, seasonLabel, seasonOn } from '../calendar/seasons';
import { useSnap } from '../hooks';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { Hemisphere } from '../types';
import './almanac.css';

const other = (h: Hemisphere): Hemisphere => (h === 'north' ? 'south' : 'north');

interface Choice { value: string; icon: string; label: string; sub?: string }

function Choices({ label, value, options, onChange }: { label: string; value: string; options: Choice[]; onChange(v: string): void }): ReactNode {
  const root = useRef<HTMLDivElement>(null);
  const index = options.findIndex((o) => o.value === value);
  const move = (step: number) => {
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    root.current?.querySelectorAll('button')[next]?.focus();
  };
  return (
    <div
      ref={root} role="radiogroup" aria-label={label} className="flex flex-col gap-2"
      onKeyDown={(e) => {
        const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        move(step);
      }}
    >
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} className="al-choice" onClick={() => onChange(o.value)}>
          <span className="text-2xl" aria-hidden>{o.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{o.label}</span>
            {o.sub && <span className="block text-sm text-ink-2">{o.sub}</span>}
          </span>
          <span className="al-choice__mark" aria-hidden />
        </button>
      ))}
    </div>
  );
}

export function SeasonQuestionSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const { settings, guesses, people, today } = useSnap();
  const { me, partner } = people;
  const mine = (me && guesses[me.id]) ?? guessHemisphere(deviceTimeZone());
  const theirs = partner ? guesses[partner.id] : undefined;
  const differ = theirs !== undefined && theirs !== mine;
  const [picked, setPicked] = useState<string | null>(null);
  const [follow, setFollow] = useState<'mine' | 'theirs'>('mine');
  const [step, setStep] = useState<1 | 2>(1);
  const choice = picked ?? (differ ? 'different' : mine);

  // The partner answered first: nothing left to ask.
  const asked = useRef(false);
  useEffect(() => {
    if (!open) {
      asked.current = false;
      return;
    }
    if (!settings.confirmed) {
      asked.current = true;
    } else if (asked.current) {
      asked.current = false;
      toast(t('season.q.set', { season: seasonLabel(seasonOn(today, settings.hemisphere), settings.names) }), { key: 'almanac-season' });
      onClose();
    }
  }, [open, settings, today, onClose]);

  const season = (h: Hemisphere) => seasonOn(today, h);
  const confirm = () => {
    if (choice === 'different' && step === 1) return setStep(2);
    const hemisphere = choice === 'different' ? (follow === 'mine' ? mine : (theirs ?? other(mine))) : (choice as Hemisphere);
    confirmSeasons(almanacCore(), { hemisphere, names: choice === 'different' ? 'cove' : 'nature' }).catch(() => undefined);
  };
  const later = () => {
    if (!settings.confirmed) saveMine(almanacCore(), { seasonSheetSeen: true }).catch(() => undefined);
    onClose();
  };
  const followed = (h: Hemisphere) => ({ icon: SEASON_ICONS[season(h)], sub: t('season.q.now', { season: seasonLabel(season(h), 'cove') }) });

  return (
    <Sheet
      open={open} onClose={later} title={t('season.q')} description={t(step === 1 ? 'season.q.body' : 'season.q.two')}
      footer={
        <div className="flex gap-3">
          <Button className="flex-1" variant="secondary" onClick={step === 1 ? later : () => setStep(1)}>{t(step === 1 ? 'season.q.later' : 'season.q.back')}</Button>
          <Button className="flex-1" onClick={confirm}>{t('season.q.confirm')}</Button>
        </div>
      }
    >
      {step === 1 ? (
        <Choices
          label={t('season.q')} value={choice} onChange={setPicked}
          options={[
            ...[mine, other(mine)].map((h) => ({ value: h, icon: SEASON_ICONS[season(h)], label: seasonLabel(season(h), 'nature') })),
            { value: 'different', icon: '🌍', label: t('season.q.different') },
          ]}
        />
      ) : (
        <Choices
          label={t('season.q')} value={follow} onChange={(v) => setFollow(v as 'mine' | 'theirs')}
          options={[
            { value: 'mine', label: t('season.q.mine'), ...followed(mine) },
            {
              value: 'theirs', ...followed(theirs ?? other(mine)),
              label: partner ? t('season.q.theirs', { name: partner.name }) : t('season.q.theirsNoName'),
            },
          ]}
        />
      )}
    </Sheet>
  );
}
