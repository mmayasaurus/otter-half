// The developer art sheet, loaded on demand so no player ever downloads it.

import { Suspense, lazy } from 'react';
import type { Member } from '@/core/sdk';

export interface BoardKitGalleryProps {
  /** Seed of the bag and pack probes. Default '20261225'. */
  seed?: string | number;
  /** Real members to draw; two stand-in colourings are used when omitted. */
  members?: readonly Member[];
}

const Gallery = lazy(() => import('../Gallery'));

/** Every token, style, tone, pose and shape, plus bag, pack, calm and shake probes. Not for players. */
export function BoardKitGallery(props: BoardKitGalleryProps) {
  return (
    <Suspense fallback={null}>
      <Gallery {...props} />
    </Suspense>
  );
}
