// One photo on a sheet: pick, shrink and upload. Needs a connection; words never do.
import { useCallback, useState } from 'react';
import { blobs } from '@/core/sdk';
import { toast } from '@/core/ui';
import { LIMITS, type PhotoRef } from './model';

export function usePhotoUpload(onReady: (photo: PhotoRef) => void): { busy: boolean; pick(file: File | undefined): void } {
  const [busy, setBusy] = useState(false);
  const pick = useCallback((file: File | undefined): void => {
    if (!file || busy) return;
    setBusy(true);
    blobs.upload(file, { maxEdge: LIMITS.photoEdge })
      .then((b) => onReady({ id: b.id, w: b.width, h: b.height }))
      .catch((err: Error) => toast(err?.name === 'OfflineError' ? 'Photos need a connection. Your words are safe.' : "That photo didn't make it. Try again?", { tone: 'warn' }))
      .finally(() => setBusy(false));
  }, [busy, onReady]);
  return { busy, pick };
}
