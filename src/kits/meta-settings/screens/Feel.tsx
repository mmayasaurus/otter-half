import type { ReactElement } from 'react';
import { usePlainWords } from '@/core/copy';
import { haptics, sfx } from '@/core/fx';
import { PREF, usePref } from '@/core/prefs';
import { InfoNote, SegmentRow, SettingsGroup, SwitchRow } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

const THEMES = ['system', 'light', 'dark'] as const;
type Theme = (typeof THEMES)[number];

export default function Feel(): ReactElement {
  const [sound, setSound] = usePref<boolean>(PREF.sound, true);
  const [music, setMusic] = usePref<boolean>(PREF.music, true);
  const [buzz, setBuzz] = usePref<boolean>(PREF.haptics, true);
  const [calm, setCalm] = usePref<boolean>(PREF.reducedMotion, false);
  const [theme, setTheme] = usePref<Theme>(PREF.theme, 'system');
  const [plain, setPlain] = usePlainWords();
  const canBuzz = typeof navigator.vibrate === 'function';
  return (
    <LockerPage title={str('feel.title')}>
      <SettingsGroup>
        <SwitchRow
          label={str('feel.sound')} value={sound}
          onChange={(on) => {
            setSound(on);
            if (on) sfx.play('pop');
          }}
        />
        <SwitchRow label={str('feel.music')} value={music} onChange={setMusic} />
        <SwitchRow
          label={str('feel.haptics')} value={canBuzz && buzz} disabled={!canBuzz} disabledWhy={str('feel.haptics.none')}
          onChange={(on) => {
            setBuzz(on);
            if (on) haptics.light();
          }}
        />
        <SwitchRow label={str('feel.motion')} hint={str('feel.motion.hint')} value={calm} onChange={setCalm} />
      </SettingsGroup>
      <SettingsGroup>
        <SegmentRow label={str('feel.theme')} value={theme} onChange={setTheme} options={THEMES.map((value) => ({ value, label: str(`feel.theme.${value}`) }))} />
        <SwitchRow label={str('feel.plain')} hint={str('feel.plain.hint')} value={plain} onChange={setPlain} />
      </SettingsGroup>
      <InfoNote>{str('feel.note')}</InfoNote>
    </LockerPage>
  );
}
