// The built-in sections and where each one lives (spec 3.7). Every page is its own chunk.
import { lazy } from 'react';
import type { ComponentType } from 'react';
import type { IconSpec } from '../types';
import type { StringKey } from '../strings';

export type SectionId = 'you' | 'raft' | 'pace' | 'away' | 'notifications' | 'feel' | 'privacy' | 'recovery' | 'data' | 'about';

export interface BuiltIn {
  id: SectionId;
  title: StringKey;
  icon: IconSpec;
  order: number;
  group: 'you' | 'app' | 'safe';
}

export const BUILT_IN: readonly BuiltIn[] = [
  { id: 'you', title: 'index.you', icon: '🦦', order: 10, group: 'you' },
  { id: 'raft', title: 'index.raft', icon: '🛟', order: 20, group: 'you' },
  { id: 'pace', title: 'index.pace', icon: '🌊', order: 30, group: 'you' },
  { id: 'notifications', title: 'index.notifications', icon: '🔔', order: 40, group: 'app' },
  { id: 'feel', title: 'index.feel', icon: '🔊', order: 50, group: 'app' },
  { id: 'privacy', title: 'index.privacy', icon: '🔐', order: 60, group: 'app' },
  { id: 'away', title: 'index.away', icon: '🏖️', order: 70, group: 'you' },
  { id: 'recovery', title: 'index.recovery', icon: '🧭', order: 900, group: 'safe' },
  { id: 'data', title: 'index.data', icon: '⚓', order: 910, group: 'safe' },
  { id: 'about', title: 'index.about', icon: '📜', order: 990, group: 'safe' },
];

/** Path below /settings → its page. */
export const PAGES: Readonly<Record<string, ComponentType>> = {
  you: lazy(() => import('../screens/You')),
  raft: lazy(() => import('../screens/Raft')),
  pace: lazy(() => import('../screens/Pace')),
  away: lazy(() => import('../screens/Away')),
  notifications: lazy(() => import('../screens/Notifications')),
  feel: lazy(() => import('../screens/Feel')),
  privacy: lazy(() => import('../screens/Privacy')),
  'privacy/map': lazy(() => import('../screens/PrivacyMap')),
  recovery: lazy(() => import('../screens/Recovery')),
  'recovery/devices': lazy(() => import('../screens/Recovery')),
  data: lazy(() => import('../screens/Data')),
  'data/leave': lazy(() => import('../data/LeaveScreen')),
  about: lazy(() => import('../screens/About')),
  'about/diagnostics': lazy(() => import('../screens/Diagnostics')),
};
