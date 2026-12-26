import { useState, type KeyboardEvent, type ReactElement } from 'react';
import { haptics } from '@/core/fx';
import { Button, Sheet, TextField, cx } from '@/core/ui';
import { EAR_NOTE_MAX } from '../model';
import type { EarMode, EarPin } from '../model';
import { t } from '../content/copy';
import { EAR_MODE_DEFS } from '../content/ear';
import { changeEar, startEar } from '../data/ear';
import { background } from '../data/env';
import { choiceAfter } from '../logic/ear';

function EarForm({ pin, onClose }: { pin: EarPin | null; onClose(): void }): ReactElement {
  const [mode, setMode] = useState<EarMode | null>(pin?.mode ?? null);
  const [note, setNote] = useState(pin?.note ?? '');
  const step = (e: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const to = choiceAfter(e.key, index, EAR_MODE_DEFS.length);
    if (to === null) return;
    e.preventDefault();
    setMode(EAR_MODE_DEFS[to]!.id);
    e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[to]?.focus();
  };
  const save = (): void => {
    if (!mode) return;
    haptics.light();
    background('pinning an ear', pin ? changeEar(pin, mode, note) : startEar(mode, note));
    onClose();
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={t('ear.sheetTitle')}>
        {EAR_MODE_DEFS.map((m, i) => {
          const on = m.id === mode;
          return (
            <button
              key={m.id} type="button" role="radio" aria-checked={on} tabIndex={on || (mode === null && i === 0) ? 0 : -1}
              onClick={() => setMode(m.id)} onKeyDown={(e) => step(e, i)}
              className={cx('flex min-h-14 items-center gap-3 rounded-card border-2 px-3.5 py-2 text-left transition-transform duration-150 active:scale-[0.98]', on ? 'border-together bg-together-soft' : 'border-line bg-surface')}
            >
              <span aria-hidden="true" className="text-2xl leading-none">{m.emoji}</span>
              <span className="min-w-0">
                <span className="block font-display text-base font-semibold leading-tight text-ink">{m.label}</span>
                <span className="block text-sm text-ink-2">{m.ask}</span>
              </span>
            </button>
          );
        })}
      </div>
      <TextField label={t('ear.note')} value={note} onChange={setNote} maxLength={EAR_NOTE_MAX} onSubmit={save} />
      <Button block size="lg" disabled={!mode} onClick={save}>{t(pin ? 'ear.update' : 'ear.pin')}</Button>
    </div>
  );
}

/** `pin` is my own active one, when there is one: the sheet then changes it. */
export function EarSheet({ open, pin, onClose }: { open: boolean; pin: EarPin | null; onClose(): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={t('ear.sheetTitle')}>
      <EarForm pin={pin} onClose={onClose} />
    </Sheet>
  );
}
