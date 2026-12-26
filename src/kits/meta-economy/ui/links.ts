// Is there a screen behind an unlock's link in this build? A button that leads nowhere is worse than none.
import { useFeature, useShellRoute } from '@/core/registry';

const FEATURE = /^\/f\/([^/?#]+)/;
/** Screens the shell itself always has. */
const BUILT_IN: readonly string[] = ['/', '/play'];

export function useLinkWorks(link: string | undefined): boolean {
  const id = link?.match(FEATURE)?.[1];
  const { feature } = useFeature(id);
  const { match } = useShellRoute(link ?? '');
  if (!link) return false;
  return id ? Boolean(feature) : BUILT_IN.includes(link) || Boolean(match);
}
