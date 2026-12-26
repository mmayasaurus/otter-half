// One two-key switch (spec 4.3): my key, whether it is open for both, and one optional quiet note.
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Button, Sheet } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { LABEL, dateLabel, useNames } from '@/core/copy';
import type { MutualSwitchId } from '../types';
import { SwitchInput, useSave } from '../sections/rows';
import { IconTile } from '../sections/icons';
import { str } from '../strings';
import { rowState } from './logic';
import { switchDef, useMutualSwitch } from './store';

function KeySlot({ on }: { on: boolean }): ReactElement {
  return (
    <svg className="lk-key" data-on={on} viewBox="0 0 28 28" aria-hidden="true">
      <circle cx="14" cy="14" r="12" fill="var(--oh-surface-2)" stroke="var(--oh-line-strong)" strokeWidth="1.5" />
      <g fill="currentColor">
        <circle cx="14" cy="9.5" r="3.4" />
        <path d="M12.9 11.5h2.2v9h-3.6v-2h1.4v-1.4h-1.4v-2h1.4z" />
      </g>
    </svg>
  );
}

/** `quietAlone`: the place already says that keys wait for a partner, so the row does not repeat it. */
export function MutualSwitchRow({ id, title, blurb, quietAlone }: { id: MutualSwitchId; title: string; blurb: string; quietAlone?: boolean }): ReactElement {
  const key = useMutualSwitch(id);
  const { partner } = useNames();
  const still = useReducedMotion();
  const { save, line } = useSave();
  const [open, setOpen] = useState(false);
  const domId = useId();
  const def = switchDef(id);
  const state = rowState({ mine: key.mine, active: key.active, partnerExists: partner !== null });

  const silent = quietAlone === true && state === 'solo';

  // The chime belongs to a turn made here: an opening that arrives from the other phone stays quiet.
  const turned = useRef(false);
  const [glow, setGlow] = useState(false);
  useEffect(() => {
    if (!key.active || !turned.current) return;
    turned.current = false;
    sfx.tone(660, 0.12);
    sfx.tone(880, 0.12, { delay: 0.12 });
    setGlow(true);
    const timer = setTimeout(() => setGlow(false), 650);
    return () => clearTimeout(timer);
  }, [key.active]);

  const turn = (on: boolean) => {
    turned.current = on;
    if (on) {
      sfx.play('place', { volume: 0.5 });
      haptics.light();
    }
    save(() => key.setMine(on));
  };

  return (
    <div className="lk lk-fit" data-still={still}>
      <label htmlFor={domId} className="lk-row" data-top="true">
        {def && <IconTile icon={def.icon} />}
        <span className="lk-row__text">
          <span className="lk-label block">{title}</span>
          <span className="lk-hint block">{blurb}</span>
        </span>
        <span className="lk-row__end flex flex-none flex-col items-end gap-2">
          <SwitchInput id={domId} value={key.mine} disabled={!key.ready} describedBy={silent ? undefined : `${domId}s`} onChange={turn} />
          <span className="lk-keys" data-open={key.active} data-glow={glow} aria-hidden="true">
            <KeySlot on={key.mine} />
            <KeySlot on={key.active} />
          </span>
        </span>
      </label>
      <div className="px-4 pb-2">
        {!silent && (
          <p id={`${domId}s`} key={state} role="status" className="lk-fade text-sm font-semibold text-ink-2">
            {str(`switch.${state}`)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-4">
          {key.canLetThemKnow && (
            <button type="button" className="min-h-11 text-sm font-bold text-primary underline" onClick={() => save(key.letThemKnow)}>
              {str('switch.tell')}
            </button>
          )}
          {key.noticeSentOn && !key.active && (
            <button type="button" disabled className="min-h-11 text-sm font-bold text-ink-2">
              {str('switch.told', { date: dateLabel(key.noticeSentOn, 'short') })}
            </button>
          )}
          <button type="button" className="min-h-11 text-sm font-bold text-ink-2 underline" onClick={() => setOpen(true)}>
            {str('switch.more')}
          </button>
        </div>
        {key.canLetThemKnow && <p className="text-[0.8125rem] text-ink-2">{str('switch.tell.hint')}</p>}
      </div>
      {line}
      <Sheet open={open} onClose={() => setOpen(false)} title={title} footer={<Button block onClick={() => setOpen(false)}>{LABEL.close}</Button>}>
        <div className="flex flex-col gap-4 text-ink-2">
          <p>{def?.detail ?? blurb}</p>
          <div>
            <h3 className="mb-1 text-base text-ink">{str('switch.how.title')}</h3>
            <p>{str('switch.how')}</p>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
