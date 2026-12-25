// The Locker's whole screens and panels as components of their own chunk: `@/core/consent` is imported by nearly every
// feature, and most of them only want `effectiveShare`.
import { Suspense, lazy } from 'react';
import type { ComponentType, ReactElement } from 'react';

function piece(load: () => Promise<{ default: ComponentType }>): () => ReactElement {
  const Loaded = lazy(load);
  return () => <Suspense fallback={null}><Loaded /></Suspense>;
}

export const SettingsScreen = piece(() => import('./screens/SettingsScreen'));
export const ComeAboardScreen = piece(() => import('./recovery/ComeAboardScreen'));
export const RecoveryPanel = piece(() => import('./recovery/RecoveryPanel').then((m) => ({ default: m.RecoveryPanel })));
export const StorageHealth = piece(() => import('./data/StorageHealth').then((m) => ({ default: m.StorageHealth })));
export const WhatTheySeeMap = piece(() => import('./privacy/WhatTheySeeMap').then((m) => ({ default: m.WhatTheySeeMap })));
export const LockerRuntime = piece(() => import('./runtime/LockerRuntime'));
