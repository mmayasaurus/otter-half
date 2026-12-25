// Choose how dice look to me: three skins and the numbers switch. My partner's dice stay as they like them.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Switch, cx } from '@/core/ui';
import { useComfort } from '@/kits/table-core-kit';
import { PICKER_COPY } from './copy';
import { Die } from './Die';
import { useDiceNumerals } from './settings';
import { DICE_SKINS, diceSkin } from './skins';
import type { DiceSkinId } from './types';

const SAMPLE_MS = 300;

export function DiceSkinPicker(): ReactElement {
  const [comfort, setComfort] = useComfort();
  const [numerals, setNumerals] = useDiceNumerals();
  const current = diceSkin(comfort.diceSkin).id;
  const [sample, setSample] = useState<DiceSkinId | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pick = (id: DiceSkinId): void => {
    if (id !== current) setComfort({ diceSkin: id });
    haptics.tap();
    setSample(id);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSample(null);
      sfx.play('place', { volume: 0.35 });
    }, SAMPLE_MS);
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={PICKER_COPY.heading}>
        <h3 className="mb-2 text-base">{PICKER_COPY.heading}</h3>
        <div className="grid grid-cols-3 gap-2">
          {DICE_SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === current}
              aria-label={s.name}
              onClick={() => pick(s.id)}
              className={cx(
                'flex min-h-11 flex-col items-center gap-2 rounded-card border-2 px-2 pb-2 pt-3.5 text-sm font-bold',
                s.id === current ? 'border-primary bg-primary-soft text-ink' : 'border-line bg-surface text-ink-2',
              )}
            >
              <span aria-hidden="true">
                <Die value={5} size={48} skin={s.id} rolling={sample === s.id} />
              </span>
              {s.name}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-ink-2">{diceSkin(current).blurb}</p>
      </div>
      <Switch label={PICKER_COPY.numerals} value={numerals} onChange={setNumerals} />
    </div>
  );
}
