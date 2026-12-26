// Back from a part of the purse. All of them live on /purse?view=…, so the platform's "one level up" would skip the
// purse itself after a cold deep link (a notice, a feed line).
import { back, go } from '@/core/nav';

export function backToPurse(): void {
  const state = window.history.state as { ohDepth?: unknown } | null;
  if (typeof state?.ohDepth === 'number' && state.ohDepth > 0) back();
  else go('/purse', { replace: true });
}
