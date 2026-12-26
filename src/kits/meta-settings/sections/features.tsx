// Feature sections: those a manifest declares (`settings: () => import(…)`) and those a kit registered.
import { Suspense, lazy, useMemo } from 'react';
import type { ComponentType } from 'react';
import { useFeatures, type Feature } from '@/core/registry';
import { Skeleton } from '@/core/ui';
import type { SettingsSection } from '../types';
import { useMutualSwitch } from '../consent/store';
import { byOrder, useRegisteredSections } from './registry';

const screens = new Map<string, ComponentType>();

function screenOf(f: Feature): ComponentType {
  let Found = screens.get(f.id);
  if (!Found) {
    Found = lazy(f.settings!);
    screens.set(f.id, Found);
  }
  return Found;
}

/** `lazy` remembers a failed download for good; after this the section is fetched afresh. */
export const forgetScreen = (id: string): boolean => screens.delete(id);

/** Features share the band 100–899, after the Locker's own sections. */
export function fromManifest(f: Feature): SettingsSection {
  return {
    id: f.id, title: f.title, icon: f.icon, order: Math.min(899, Math.max(100, f.order + 100)),
    render: () => {
      const Block = screenOf(f);
      return <Suspense fallback={<Skeleton variant="card" height={96} />}><Block /></Suspense>;
    },
  };
}

export function useFeatureSections(): { sections: SettingsSection[]; loading: boolean } {
  const { features, loading } = useFeatures();
  const registered = useRegisteredSections();
  const spicy = useMutualSwitch('tier.spicy').active;
  const sections = useMemo(() => {
    const taken = new Set(registered.map((s) => s.id));
    const own = features.filter((f) => f.settings && f.status !== 'hidden' && (f.contentTier !== 'spicy' || spicy) && !taken.has(f.id)).map(fromManifest);
    return [...registered, ...own].sort(byOrder);
  }, [features, registered, spicy]);
  return { sections, loading };
}
