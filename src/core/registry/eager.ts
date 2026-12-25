// Production manifest map: all manifests bundled into one chunk (see index.ts).
import type { FeatureManifest } from './index';

export const manifests = import.meta.glob<{ default: FeatureManifest }>('/src/features/*/feature.ts', { eager: true });
