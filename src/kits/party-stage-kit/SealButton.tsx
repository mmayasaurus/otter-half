// Seal it. One <button> for all three states, so focus never falls off the page when the answer is sealed.
import { useRef, useState } from 'react';
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/core/ui';
import { WaxSeal } from './glyphs';
import { useStageLabels } from './labels';
import { cx, useMotion, Wrap } from './parts';
import { partySfx } from './sfx';
import type { SealButtonProps } from './types';

/** After a press, further presses are ignored for this long. */
export const SEAL_GUARD_MS = 600;

export function SealButton(p: SealButtonProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const lastPress = useRef(Number.NEGATIVE_INFINITY);
  const [beat, setBeat] = useState(0);
  const pressable = p.ready && !p.sealed;
  const text = p.sealed ? p.labels?.sealed ?? labels.sealed
    : p.ready ? p.labels?.seal ?? labels.seal
      : p.labels?.notReady ?? labels.sealNotReady;

  const press = () => {
    if (!pressable) return;
    const t = performance.now();
    if (t - lastPress.current < SEAL_GUARD_MS) return;
    lastPress.current = t;
    setBeat((b) => b + 1);
    p.onSeal();
    partySfx.seal();
  };

  return (
    <div data-stage="SealButton" data-seal={p.sealed ? 'sealed' : p.ready ? 'ready' : 'waiting'}>
      {/* Alternating the class name restarts the stamp-down without remounting (and unfocusing) the button. */}
      <div className={cx(motion && beat > 0 && (beat % 2 === 1 ? 'psk-seal-down' : 'psk-seal-down-b'))}>
        <Button variant={pressable ? 'primary' : 'secondary'} size="lg" block aria-disabled={pressable ? undefined : true} onClick={press}
          icon={p.sealed ? <Check strokeWidth={3} aria-hidden="true" /> : p.ready ? <WaxSeal size={24} /> : undefined}
          className={cx(p.sealed ? 'bg-good-soft text-ink' : !p.ready && 'bg-surface-2 text-ink-2')}>
          <Wrap>{text}</Wrap>
        </Button>
      </div>
      {p.sealed && p.onUnseal ? (
        <Button variant="ghost" block onClick={p.onUnseal} className="mt-1">{p.labels?.unseal ?? labels.unseal}</Button>
      ) : null}
    </div>
  );
}
