import { useState } from 'react';
import { cx } from '@/core/ui';
import { HOME } from '../config';
import { t, TOUCH_ORDER } from '../logic';
import { port } from '../port';
import type { TouchId } from '../types';
import { report, sendTouch, useTouchStatus } from './sendTouch';
import { TOUCH_TONE, TouchGlyph } from './TouchGlyph';

/** Taps a touch and keeps its button pressed for the cooldown. `size`: 64 on the Float, 72 on the wheel. */
export function TouchButton({ touch, size, onSent }: { touch: TouchId; size: number; onSent?(): void }) {
  const partner = port().usePartner();
  const resting = useTouchStatus().phase === 'resting';
  const [pressed, setPressed] = useState(false);
  const name = t(`touch.${touch}.name`);
  const tone = TOUCH_TONE[touch];
  return (
    <button
      type="button"
      aria-label={partner ? t('a11y.send', { touch: name, partner: partner.name }) : t('a11y.play', { touch: name })}
      data-touch={touch}
      onClick={() => {
        setPressed(true);
        setTimeout(() => setPressed(false), HOME.TOUCH_COOLDOWN_MS);
        sendTouch(touch).catch(report('touch'));
        onSent?.();
      }}
      style={{ width: size, height: size }}
      className={cx(
        'grid shrink-0 place-items-center rounded-pill border-2 border-line shadow-card transition-transform duration-150 active:scale-90',
        tone.soft, tone.ink, pressed && 'scale-90', resting && 'opacity-55 saturate-50',
      )}
    >
      <TouchGlyph touch={touch} size={Math.round(size * 0.46)} />
    </button>
  );
}

/** The four otter calls in a row, name below each. */
export function TouchRow({ onSent }: { onSent(): void }) {
  return (
    <ul className="grid grid-cols-4 gap-1">
      {TOUCH_ORDER.map((touch) => (
        <li key={touch} className="flex flex-col items-center gap-1">
          <TouchButton touch={touch} size={64} onSent={onSent} />
          <span aria-hidden="true" className="text-[0.92rem] font-extrabold text-ink">{t(`touch.${touch}.name`)}</span>
        </li>
      ))}
    </ul>
  );
}
