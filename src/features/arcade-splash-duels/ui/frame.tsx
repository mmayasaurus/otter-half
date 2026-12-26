// What every play screen passes to the kit's shell, and the pause rule of solo play: a splash never waits.
import { useCallback, useRef, useState } from 'react';
import { useMySetting } from '@/core/services';
import { Switch, confirmDialog } from '@/core/ui';
import type { HowToStep } from '@/kits/arcade-kit';
import { COPY } from '../content/copy';
import { HOW_TO_BASICS, HOW_TO_SPLASHES } from '../content/howto';
import { BEAT_TONE } from '../splashes/HeaveHoPlay';
import type { RunnerStage } from './SplashRunner';

export const HOW_TO: HowToStep[] = [
  ...HOW_TO_BASICS,
  ...HOW_TO_SPLASHES.map((s) => ({ title: `${s.icon} ${s.title}`, body: s.body })),
];

export function BeatToneRow() {
  const [on, set] = useMySetting(BEAT_TONE, true);
  return <Switch label={COPY.settings.beatTone} description={COPY.settings.beatToneHint} value={on} onChange={(v) => void set(v)} />;
}

/**
 * Pausing outside live play. Intros, strips and cards wait. In the middle of a splash the pause button asks first, and
 * leaving the page washes the splash out at once.
 */
export function useSoloPause(washOut: () => void): { paused: boolean; onPausedChange: (next: boolean) => void; onStage: (stage: RunnerStage) => void; clear: () => void } {
  const [paused, setPaused] = useState(false);
  const stage = useRef<RunnerStage>('intro');
  const asking = useRef(false);
  const wash = useRef(washOut);
  wash.current = washOut;
  const onStage = useCallback((next: RunnerStage) => {
    stage.current = next;
  }, []);
  const onPausedChange = useCallback((next: boolean) => {
    if (!next || stage.current !== 'play') {
      setPaused(next);
      return;
    }
    if (document.visibilityState === 'hidden') {
      wash.current();
      setPaused(true);
      return;
    }
    if (asking.current) return;
    asking.current = true;
    void confirmDialog({ title: COPY.stepOut.title, body: COPY.stepOut.body, confirmLabel: COPY.stepOut.leave, cancelLabel: COPY.stepOut.stay }).then((leave) => {
      asking.current = false;
      if (!leave) return;
      if (stage.current === 'play') wash.current();
      setPaused(true);
    });
  }, []);
  const clear = useCallback(() => {
    stage.current = 'intro';
  }, []);
  return { paused, onPausedChange, onStage, clear };
}
