// Settings: in the lobby's sheet and in the app's Settings.
import { useMySetting } from '@/core/services';
import { Switch } from '@/core/ui';
import { DuoSettings } from '@/kits/word-duo-kit';
import { WordPrefsSection } from '@/kits/word-play-kit';
import { t } from './copy';
import { MODULE_ID } from './rules';

export default function Settings() {
  const [ideas, setIdeas] = useMySetting(`${MODULE_ID}.ideas`, true);
  return (
    <div className="flex flex-col gap-5">
      <WordPrefsSection />
      <Switch label={t('ideasSwitch')} description={t('ideasSwitchHint')} value={ideas} onChange={(on) => void setIdeas(on)} />
      <DuoSettings />
    </div>
  );
}
