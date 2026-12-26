import { useMemo } from 'react';
import { manifest } from '@/kits/rpg-content';
import { useFlags } from '@/kits/rpg-save';

/** Which pages are written down, whatever chapter wrote them. The list of chapters is part of the build and never changes. */
export function useAllFlags(): Record<string, number> {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- a constant list, so the hooks run in the same order every time
  const all = manifest.chapters.map((ch) => useFlags(ch.id));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one entry per chapter, always the same number
  return useMemo(() => Object.assign({}, ...all) as Record<string, number>, all);
}
