import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { ChipGroup, cx } from '@/core/ui';
import { ItemIcon } from '@/kits/rpg-art';
import { TRAITS } from '@/kits/rpg-engine';
import { TRAIT_LABEL } from '@/kits/rpg-ui';
import { say, WIZARD } from '../../content/copy';
import { itemOf, origins } from '../../core';
import { onRadioKeys, tabStop, Tick } from '../../parts/Tiles';
import { useIndex } from '../../saveReads';
import type { StepProps } from './types';

export function OriginStep({ draft, change, react }: StepProps): JSX.Element {
  const c = useIndex();
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Origin" onKeyDown={onRadioKeys} className="flex flex-col gap-3">
        {origins(c).map((o, i) => {
          const on = draft.origin === o.id;
          const m = itemOf(c, o.mementoId);
          return (
            <div key={o.id} className={cx('relative rounded-card border-2 bg-surface shadow-card transition-colors', on ? 'border-primary' : 'border-line')}>
              <button
                type="button" role="radio" aria-checked={on} tabIndex={tabStop(on, !draft.origin, i)}
                className="flex w-full flex-col gap-2 rounded-card p-3.5 text-left transition-[scale] active:scale-[.985]"
                onClick={() => { if (!on) { change({ origin: o.id, lean: undefined }); react('grin'); sfx.play('pop', { volume: 0.5 }); } }}
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3 pr-6">
                  <span className="font-display text-lg leading-tight font-semibold">{o.name}</span>
                  <span className="text-xs font-bold text-ink-2">{o.leanTrait === 'any' ? say(WIZARD.leansAny) : say(WIZARD.leans, { trait: TRAIT_LABEL[o.leanTrait] })}</span>
                </span>
                <span className="text-sm leading-snug">{o.blurb}</span>
                {m && (
                  <span className="flex items-center gap-2.5 rounded-control bg-surface-2 p-2">
                    <ItemIcon baseId={m.id} art={m.art} size={40} />
                    <span className="min-w-0 text-sm leading-snug"><strong className="block">{m.name}</strong><span className="text-ink-2">{m.text}</span></span>
                  </span>
                )}
              </button>
              {on && <Tick className="absolute top-3 right-3" />}
              {on && o.leanTrait === 'any' && (
                <div className="px-3.5 pb-3.5">
                  <ChipGroup
                    label={say(WIZARD.leansToward)} value={draft.lean ?? 'wits'} onChange={(lean) => { if (lean) change({ lean }); }}
                    options={TRAITS.map((t) => ({ value: t, label: TRAIT_LABEL[t] }))}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-center text-sm text-ink-2">{say(WIZARD.originNote)}</p>
    </div>
  );
}
