// Plugs the real app into the kit. Imported for its effect by index.ts and by everything shell.ts loads.
import { installEnv } from '../ports';
import { captureInstallPrompt } from '../platform';
import { hooks, parts } from './around';
import { days, docs, money, news } from './data';
import { device, nav, prefs } from './device';
import { identity, watchTrial } from './identity';

installEnv({ identity, docs, money, news, days, hooks, parts, device, prefs, nav });
if (typeof window !== 'undefined') {
  captureInstallPrompt();
  watchTrial();
}
