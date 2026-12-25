import { useId } from 'react';
import { SegmentedControl, Switch } from '@/core/ui';
import { copy } from './copy';
import { useWordPrefs } from './prefs';

/** Three choices shared by every word game. Put it in a feature's settings sheet. */
export function WordPrefsSection() {
  const prefs = useWordPrefs();
  const hint = useId();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-bold text-ink">{copy.prefs.keyboard}</p>
        <p id={hint} className="mb-2 text-sm text-ink-2">{copy.prefs.keyboardHint}</p>
        <SegmentedControl
          label={copy.prefs.keyboard}
          options={[
            { value: 'qwerty', label: copy.prefs.qwerty },
            { value: 'abc', label: copy.prefs.abc },
          ]}
          value={prefs.keyboard}
          onChange={prefs.setKeyboard}
        />
      </div>
      <Switch label={copy.prefs.calm} description={copy.prefs.calmHint} value={prefs.calm} onChange={prefs.setCalm} />
      <Switch label={copy.prefs.confirm} description={copy.prefs.confirmHint} value={prefs.confirmTrace} onChange={prefs.setConfirmTrace} />
    </div>
  );
}
