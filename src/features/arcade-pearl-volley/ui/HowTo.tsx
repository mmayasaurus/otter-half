// The three how-to cards: in the lobby and the pause sheet through the kit, and once by themselves before the first match.
import { useMemo } from 'react';
import { usePref } from '@/core/prefs';
import { Button, Card, Screen } from '@/core/ui';
import type { HowToStep } from '@/kits/arcade-kit';
import { HOW_TO, copy } from '../content/copy';
import { HowToScene } from './Demo';
import { useSeats } from './seats';

export function useHowTo(): HowToStep[] {
  const { looks } = useSeats(0);
  return useMemo(() => HOW_TO.map(({ id, title, body }) => ({ title, body, art: <HowToScene key={id} card={id} seats={looks} /> })), [looks]);
}

export const useHowToSeen = (): [boolean, (seen: boolean) => void] => usePref<boolean>('arcade-pearl-volley.howToSeen', false);

/** Before the first match on this phone. */
export function FirstHowTo({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const steps = useHowTo();
  return (
    <Screen title={copy.lobby.how} tone="play" back={onBack} footer={<Button block size="lg" onClick={onDone} data-testid="pv-got-it">{copy.lobby.ready}</Button>}>
      <ol className="flex flex-col gap-4 pt-3" data-testid="pv-first-how">
        {steps.map((step, i) => (
          <Card as="li" key={step.title} padded="sm">
            {step.art}
            <div className="flex gap-3 px-1 pt-3">
              <span aria-hidden="true" className="grid size-8 flex-none place-items-center rounded-pill bg-tone-soft font-display text-tone nums">{i + 1}</span>
              <div className="min-w-0">
                <h2 className="font-display text-lg leading-tight">{step.title}</h2>
                <p className="text-ink-2">{step.body}</p>
              </div>
            </div>
          </Card>
        ))}
      </ol>
    </Screen>
  );
}
