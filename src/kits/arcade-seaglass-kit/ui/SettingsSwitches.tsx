// Reached lazily through SgSettingsRows, so importing the kit for its rules does not load the design system.
import type { ReactElement } from 'react';
import { useMySetting } from '@/core/services';
import { Switch } from '@/core/ui';

export default function SettingsSwitches(): ReactElement {
  const [hints, setHints] = useMySetting<boolean>('arcade-seaglass-kit.hints', true);
  const [big, setBig] = useMySetting<boolean>('arcade-seaglass-kit.bigGlyphs', false);
  return (
    <>
      <Switch label="Show hints" description="Two pieces lean together when you pause for a while." value={hints} onChange={(on) => void setHints(on)} />
      <Switch label="Bigger glyphs" description="Larger marks with an outline on every piece of glass." value={big} onChange={(on) => void setBig(on)} />
    </>
  );
}
