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
const LOADERS = new Map<string, () => Promise<{ default: ComponentType }>>(Object.entries({
  you: () => import('../screens/You'),
  raft: () => import('../screens/Raft'),
  pace: () => import('../screens/Pace'),
  away: () => import('../screens/Away'),
  notifications: () => import('../screens/Notifications'),
  feel: () => import('../screens/Feel'),
  privacy: () => import('../screens/Privacy'),
  'privacy/map': () => import('../screens/PrivacyMap'),
  recovery: () => import('../screens/Recovery'),
  'recovery/devices': () => import('../screens/Recovery'),
  'recovery/key': () => import('../recovery/KeyScreen'),
  data: () => import('../screens/Data'),
  'data/leave': () => import('../data/LeaveScreen'),
  about: () => import('../screens/About'),
  'about/diagnostics': () => import('../screens/Diagnostics'),
}));

const pages = new Map<string, ComponentType>();

export function pageAt(path: string): ComponentType | null {
  const load = LOADERS.get(path);
  if (!load) return null;
  let page = pages.get(path);
  if (!page) pages.set(path, (page = lazy(load)));
  return page;
}

/** `lazy` remembers a failed download for good; after this the page is fetched afresh. */
export const forgetPage = (path: string): boolean => pages.delete(path);
