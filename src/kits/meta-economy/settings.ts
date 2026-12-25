// The kit's settings section, for a settings screen that wants to place it itself. shell.ts mounts the same one.
import { STRINGS } from './strings';
import type { SettingsSection } from './types';

export const economySettingsSection: SettingsSection = {
  id: 'economy',
  title: STRINGS['settings.title'],
  order: 40,
  load: () => import('./ui/SettingsSection'),
};
