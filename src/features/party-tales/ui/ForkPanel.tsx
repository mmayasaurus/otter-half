// A fork: two or three things you two could do, and one honest "either".
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { ChoiceRow } from '@/kits/party-stage-kit';
import { READER, tideLine } from '../strings';
import type { ReaderModel, StopView } from '../hooks/model';
import type { ChoiceId } from '../types';
import { TideToken } from './Tide';

export type Vote = ChoiceId | 'easy';

export function ForkPanel({ model, stop, value, onPick, disabled = false }: {
  model: ReaderModel; stop: StopView; value: Vote | undefined; onPick: (v: Vote) => void; disabled?: boolean;
}): JSX.Element {
  const mine = stop.tide === model.seat;
  const easy = value === 'easy';
  return (
    <section aria-labelledby="pt-ask" className="flex flex-col gap-3">
      <h2 id="pt-ask" className="text-center font-body text-[0.875rem] font-extrabold uppercase tracking-[0.06em] text-tone">{READER.ask}</h2>
      <ChoiceRow<ChoiceId> layout="stack" label={READER.ask} disabled={disabled}
        options={(model.node.choices ?? []).map((c) => ({ id: c.id, label: c.label }))}
        onPick={onPick} {...(value && !easy ? { value } : {})} />
      <button type="button" aria-pressed={easy} disabled={disabled} data-easy=""
        onClick={() => { sfx.play('tap'); haptics.tap(); onPick('easy'); }}
        className={cx('flex min-h-[2.75rem] items-center justify-center gap-2 rounded-pill border-2 border-dashed px-4 py-1.5 text-[0.9375rem] font-bold',
          easy ? 'border-tone bg-tone-soft text-ink' : 'border-line-strong text-ink-2')}>
        {easy ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : null}
        {READER.easy}
      </button>
      <TideToken me={model.me} other={model.other} mine={mine} text={tideLine(mine, model.other.name)} />
    </section>
  );
}
