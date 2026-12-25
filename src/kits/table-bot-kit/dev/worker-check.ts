// Runs the kit against a real Web Worker in a real browser and prints what happened as JSON.
import { connectBot, decide } from '../index';
import { spec } from './spec';

const view = { path: 5, turn: 0 as const };

/** The longest gap between animation frames while `work` runs: how long the page would have felt stuck. */
async function longestGap<T>(work: () => Promise<T>): Promise<{ value: T; frames: number; gapMs: number }> {
  let last = performance.now();
  let gapMs = 0;
  let frames = 0;
  let going = true;
  const tick = (t: number): void => {
    gapMs = Math.max(gapMs, t - last);
    last = t;
    frames += 1;
    if (going) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const value = await work();
  going = false;
  return { value, frames, gapMs: Math.round(gapMs) };
}

async function check() {
  const connect = () => connectBot(() => new Worker(new URL('./check.worker.ts', import.meta.url), { type: 'module' }), spec);
  // A busy dev server can need longer than the two seconds a handle waits for its worker, so try a few times.
  let handle = connect();
  let tries = 1;
  while ((await handle.warm()) !== 'worker' && tries < 10) {
    handle.dispose();
    handle = connect();
    tries += 1;
  }
  const { where } = handle.status;
  let same = 0;
  for (let i = 0; i < 10; i++) {
    const move = await handle.choose(view, 0, 'ripple', `s${i}`, { pace: 0 });
    if (move.way === decide(spec, view, 0, 'ripple', `s${i}`).move.way) same += 1;
  }
  const inWorker = await longestGap(() => handle.choose(view, 0, 'surge', 'long', { pace: 0 }));
  const workerInfo = handle.lastInfo;
  handle.dispose();

  const fallback = connectBot(() => { throw new Error('no worker'); }, spec);
  const onPage = await longestGap(() => fallback.choose(view, 0, 'surge', 'long', { pace: 0 }));
  return {
    where, tries, same,
    worker: { frames: inWorker.frames, gapMs: inWorker.gapMs, info: workerInfo },
    inline: { frames: onPage.frames, gapMs: onPage.gapMs, info: fallback.lastInfo },
  };
}

const out = document.getElementById('out')!;
check().then(
  (r) => { out.textContent = JSON.stringify(r, null, 2); out.dataset.done = 'yes'; },
  (e: unknown) => { out.textContent = String(e); out.dataset.done = 'failed'; },
);
