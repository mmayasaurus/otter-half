// Everything of this scene that has been read on this phone (spec 3.4). Never a line further.
import { useEffect, useRef } from 'react';
import type { JSX } from 'react';
import { Button, Sheet } from '@/core/ui';
import { BAND_INFO } from '@/kits/rpg-ui';
import { DecisionCard, speakerOf, t, traitOf } from './parts';
import type { Step } from './rules/walk';
import { STRINGS } from './strings';
import type { Scene } from './useScene';

export function LogLine({ scene, step }: { scene: Scene; step: Step }): JSX.Element | null {
  switch (step.k) {
    case 'line': {
      const name = speakerOf(scene, step.who)?.name;
      return <p className="leading-snug wrap-anywhere">{name && <span className="block text-sm font-bold text-ink-2">{name}</span>}{step.text}</p>;
    }
    case 'choice':
    case 'cross': return <DecisionCard scene={scene} step={step} />;
    case 'check':
      return <p className="rounded-card bg-primary-soft px-4 py-3 leading-snug font-bold">{t(STRINGS.rolledBy, { hero: scene.nameOf(step.mark.hero) })} {step.mark.total}. {BAND_INFO[step.mark.band].label}<span className="block text-sm font-semibold text-ink-2">{traitOf(scene, step)}</span></p>;
    case 'parcel': return <p className="text-sm font-semibold text-ink-2">{STRINGS.parcel}</p>;
    case 'pull': return <p className="rounded-card bg-primary-soft px-4 py-3 leading-snug font-bold">{t(STRINGS.lit, { region: scene.regionName })}</p>;
    default: return null;
  }
}

export function Log({ scene, steps, open, onClose, onBack, onSkip }: {
  scene: Scene; steps: Step[]; open: boolean; onClose(): void; onBack?: (() => void) | undefined; onSkip?: (() => void) | undefined;
}): JSX.Element {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => end.current?.scrollIntoView({ block: 'end' }));
    return () => cancelAnimationFrame(frame);
  }, [open]);
  return (
    <Sheet
      open={open} onClose={onClose} title={STRINGS.log} tone="adventure"
      footer={(onBack ?? onSkip) && (
        <div className="flex flex-wrap gap-2">
          {onBack && <Button className="flex-1" variant="secondary" onClick={onBack}>{STRINGS.back}</Button>}
          {onSkip && <Button className="flex-1" variant="secondary" onClick={onSkip}>{STRINGS.toChoice}</Button>}
        </div>
      )}
    >
      <div className="flex flex-col gap-3 pb-2" data-testid="log">
        {steps.length === 0 && <p className="py-6 text-center text-ink-2">{STRINGS.logEmpty}</p>}
        {steps.map((s) => <LogLine key={s.key} scene={scene} step={s} />)}
        <div ref={end} />
      </div>
    </Sheet>
  );
}
