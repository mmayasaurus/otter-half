// Small housekeeping of features (`atStart` in the manifest), once per sign-in, on whatever screen the app opened.
import type { Feature } from '@/core/registry';

/** Long enough after the first screen that nobody waits for it. */
export const START_DELAY_MS = 2_500;

/** Runs them one after another; one that fails keeps nobody else from running. */
export async function runStarters(features: readonly Feature[]): Promise<void> {
  for (const feature of features) {
    if (!feature.atStart) continue;
    try {
      await feature.atStart();
    } catch (error) {
      console.error(`[shell] atStart of ${feature.id} failed`, error);
    }
  }
}
