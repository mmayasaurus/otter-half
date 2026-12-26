// Plugs the real app into the kit. Imported for its effect by index.ts and by everything shell.ts loads.
import { installEnv } from '../ports';
import { captureInstallPrompt } from '../platform';
import { hooks, parts } from './around';
import { days, docs, money, news } from './data';
import { device, nav, prefs } from './device';
import { giveWelcomeItem } from './gifts';
import { identity, watchTrial } from './identity';
import { otterSlots, saveKeptOtter } from './otter';
import { registerOnboardingSlots } from '../slots';

registerOnboardingSlots({ ...otterSlots, grantItem: giveWelcomeItem });
installEnv({ identity, docs, money, news, days, hooks, parts, device, prefs, nav });
if (typeof window !== 'undefined') {
  captureInstallPrompt();
  watchTrial();
  saveKeptOtter();
}
