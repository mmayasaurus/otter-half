// Which kit the hooks and the gate talk to. Apart from instance.ts so that ./testing can swap it without the app's real one.
import type { Kit } from './kit';

let kit: Kit | null = null;

export const currentKit = (): Kit | null => kit;
export const keepKit = (made: Kit): Kit => (kit = made);

/** For the demo page and component tests: runs the hooks and the gate on another kit. Returns the way back. */
export function swapKit(other: Kit): () => void {
  const was = kit;
  kit = other;
  return () => { kit = was; };
}
