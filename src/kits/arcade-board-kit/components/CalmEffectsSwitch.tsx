import { useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { Switch } from '@/core/ui';
import { CALM_PREF_KEY, setCalmEffects } from '../juice';

/** Shown on and locked while the app's or the phone's reduced-motion setting already asks for calm. */
export default function CalmEffectsSwitch() {
  const reduced = useReducedMotion();
  const [calm] = usePref<boolean>(CALM_PREF_KEY, false);
  return (
    <Switch
      label="Calm effects"
      description={reduced ? 'On because reduced motion is on' : 'No shake, softer pops, still water.'}
      value={reduced || calm === true}
      onChange={setCalmEffects}
      disabled={reduced}
    />
  );
}
