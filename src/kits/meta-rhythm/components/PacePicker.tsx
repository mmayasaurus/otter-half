// How much the Raft suggests to me (spec 4.9). Private; changes no reward.
import { useId } from 'react';
import { cx } from '@/core/ui';
import { haptics } from '@/core/fx';
import { usePace } from '../hooks';
import { PACES, paceCounts } from '../pace';
import { t } from '../strings';
import type { Pace } from '../types';

export function PacePicker({ onDone }: { onDone?(): void }) {
  const [pace, setPace] = usePace();
  const name = useId();
  const choose = (p: Pace): void => {
    haptics.tap();
    setPace(p);
    onDone?.();
  };
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="font-display text-lg font-semibold text-ink">{t('pace.title')}</legend>
      <p className="mb-1.5 mt-1 text-[0.95rem] text-ink-2">{t('pace.body')}</p>
      {PACES.map((p) => (
        <label
          key={p}
          className={cx(
            'flex min-h-16 cursor-pointer items-center gap-4 rounded-card border-2 px-4 py-3 transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
            pace === p ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
          )}
        >
          <input type="radio" name={name} value={p} checked={pace === p} onChange={() => choose(p)} className="sr-only" />
          <Pebbles n={paceCounts(p).todayItems} on={pace === p} />
          <span className="min-w-0">
            <span className="block font-bold text-ink">{t(`pace.${p}`)}</span>
            <span className="block text-sm text-ink-2">{t(`pace.${p}.sub`)}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** A small cairn: one pebble per suggested thing. */
function Pebbles({ n, on }: { n: number; on: boolean }) {
  const fill = on ? 'var(--oh-primary)' : 'var(--oh-line-strong)';
  return (
    <svg width="40" height="44" viewBox="0 0 40 44" aria-hidden="true" className="shrink-0">
      {Array.from({ length: n }, (_, i) => (
        <ellipse key={i} cx={20 + (i % 2 ? 1.5 : -1.5)} cy={39 - i * 7.6} rx={16 - i * 2.3} ry="3.9" fill={fill} opacity={1 - i * 0.1} />
      ))}
    </svg>
  );
}
