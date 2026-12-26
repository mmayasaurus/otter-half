// The one kit the app uses, built the first time anything needs it.
import { createKit } from './kit';
import type { Kit } from './kit';
import { createRealEnv } from './realEnv';

let kit: Kit | null = null;
export const theKit = (): Kit => (kit ??= createKit(createRealEnv()));

/** For the demo page and component tests: runs the hooks and the gate on another kit. Returns the way back. */
export function swapKit(other: Kit): () => void {
  const was = kit;
  kit = other;
  return () => { kit = was; };
}
