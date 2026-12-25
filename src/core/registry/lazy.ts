// Dev-only manifest map: each manifest is its own dynamic import (see index.ts).
import type { FeatureManifest } from './index';

export const manifests = import.meta.glob<{ default: FeatureManifest }>('/src/features/*/feature.ts');
