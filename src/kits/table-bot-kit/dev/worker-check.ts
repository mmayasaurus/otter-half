// Runs the kit against a real Web Worker in a real browser and prints what happened as JSON.
import { BOT_LEVELS, connectBot, decide, levelCard } from '../index';
import { spec } from './spec';

const view: Parameters<typeof spec.game.toMove>[0] = { path: 5, turn: 0 };
const other: typeof view = { path: 77, turn: 0 };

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

/** A hint asked for while the Tide is choosing, as in a phase where both seats may act: both must be answered. */
async function together(handle: ReturnType<typeof connectBot<typeof view, { way: number }>>): Promise<boolean> {
  const alone = await handle.hint(other, 0);
  const [move, hint] = await Promise.all([handle.choose(view, 0, 'ripple', 'pair', { pace: 0 }), handle.hint(other, 0)]);
  return move.way === decide(spec, view, 0, 'ripple', 'pair').move.way && alone !== null && hint?.way === alone.way;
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
  const moves: number[] = []; // the scenario compares the two phones
  for (let i = 0; i < 10; i++) {
    const move = await handle.choose(view, 0, 'ripple', `s${i}`, { pace: 0 });
    moves.push(move.way);
    if (move.way === decide(spec, view, 0, 'ripple', `s${i}`).move.way) same += 1;
  }
  const workerPair = await together(handle);
  const inWorker = await longestGap(() => handle.choose(view, 0, 'surge', 'long', { pace: 0 }));
  const workerInfo = handle.lastInfo;
  handle.dispose();

  const fallback = connectBot(() => { throw new Error('no worker'); }, spec);
  const inlinePair = await together(fallback);
  const onPage = await longestGap(() => fallback.choose(view, 0, 'surge', 'long', { pace: 0 }));
  return {
    where, tries, same, moves, workerPair, inlinePair,
    worker: { frames: inWorker.frames, gapMs: inWorker.gapMs, info: workerInfo },
    inline: { frames: onPage.frames, gapMs: onPage.gapMs, info: fallback.lastInfo },
  };
}

const at = (id: string): HTMLElement => document.getElementById(id)!;

/** The level cards as a rules sheet would word them, so their sentences can be read at phone size. */
for (const level of BOT_LEVELS) {
  const { name, blurb, facts } = levelCard(spec, level);
  const card = document.createElement('section');
  card.className = 'rounded-card bg-surface p-4 shadow-card';
  const add = (tag: string, className: string, text: string, parent: HTMLElement = card): HTMLElement => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    parent.append(el);
    return el;
  };
  add('h2', 'font-display text-lg', name);
  add('p', 'text-sm text-ink-2', blurb);
  const list = add('ul', 'mt-2 list-disc space-y-1 pl-5 text-sm', '');
  for (const fact of facts) add('li', '', fact, list);
  at('cards').append(card);
}

const done = (state: 'yes' | 'failed', summary: string, details: string): void => {
  at('summary').textContent = summary;
  at('out').textContent = details;
  at('root').dataset.done = state;
};
check().then(
  (r) => done('yes', `Searched in the ${r.where}. ${r.same} of 10 moves match. A hint and a move together: ${r.workerPair && r.inlinePair ? 'both answered' : 'one was lost'}.`,
    JSON.stringify(r, null, 2)),
  (e: unknown) => done('failed', 'Something went wrong.', String(e)),
);
