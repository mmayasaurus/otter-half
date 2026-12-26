// The second half of a double tap. A placement or a launch swaps what is under the thumb at once, so for a moment the
// controls that have just appeared there must not take a tap that was meant for the button they replaced.

/** Longer than any double tap, shorter than anybody needs to read a new button. */
export const QUIET_MS = 600;
/** The swap can come late: the turn only passes once the server has answered. */
const WATCH_MS = 6000;

/** All times are `performance.now()` times. Ask with `event.timeStamp`: a busy phone handles a tap long after it was made. */
export interface TapGuard {
  /** The player has just acted with a button. */
  acted: (at: number) => void;
  /** The controls in its place have changed. */
  changed: (at: number) => void;
  /** Whether a tap at this moment should be left out. */
  blocks: (at: number) => boolean;
}

export function createTapGuard(quietMs = QUIET_MS): TapGuard {
  let last = -Infinity;
  let until = -Infinity;
  return {
    acted: (at) => {
      last = at;
      until = at + quietMs;
    },
    changed: (at) => {
      if (at - last <= WATCH_MS) until = at + quietMs;
    },
    blocks: (at) => at < until,
  };
}
