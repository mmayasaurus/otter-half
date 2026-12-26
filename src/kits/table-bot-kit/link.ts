// The page side of one worker: handshake, one search at a time, watchdog. Any failure ends the worker for good
// and the handle carries on searching on the main thread.
import { PROTOCOL_VERSION } from './types';
import type { BotSpec } from './types';
import type { FromWorker, GoMessage } from './protocol';
import type { Purpose } from './rand';

export const READY_TIMEOUT_MS = 2000;
export const WATCHDOG_MS = 1500;

export type Reply =
  | Extract<FromWorker, { t: 'done' | 'fail' }>
  | { t: 'lost' } // the worker failed before it answered
  | { t: 'dropped' }; // nobody wants this answer any more

export interface Link {
  where(): 'starting' | 'worker' | 'inline';
  ready: Promise<'worker' | 'inline'>;
  /** Search now, or as soon as the worker is free: a move and a hint can be wanted at the same time. */
  ask(go: GoMessage, timeBoxMs: number): Promise<Reply>;
  /** Forget searches of one kind that have not started. One under way runs out; the handle ignores its answer. */
  drop(purpose: Purpose): void;
  close(): void;
}

interface Ask {
  go: GoMessage;
  timeBoxMs: number;
  resolve(r: Reply): void;
}

export function openLink(makeWorker: () => Worker, spec: BotSpec<any, any>, onChange: () => void): Link {
  let where: 'starting' | 'worker' | 'inline' = 'starting';
  let worker: Worker | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy: Ask | null = null; // posted, maybe already cancelled by the handle
  let queue: Ask[] = []; // first come, first served
  let settleReady!: (w: 'worker' | 'inline') => void;
  const ready = new Promise<'worker' | 'inline'>((resolve) => (settleReady = resolve));

  function settle(to: 'worker' | 'inline'): void {
    clearTimeout(timer);
    where = to;
    settleReady(to);
  }

  function lose(): void {
    if (where === 'inline') return;
    settle('inline');
    worker?.terminate();
    worker = null;
    const waiting = busy ? [busy, ...queue] : queue;
    busy = null;
    queue = [];
    onChange();
    for (const ask of waiting) ask.resolve({ t: 'lost' });
  }

  function send(ask: Ask): void {
    busy = ask;
    timer = setTimeout(lose, ask.timeBoxMs + WATCHDOG_MS);
    try {
      worker!.postMessage(ask.go);
    } catch {
      lose(); // the view could not be cloned
    }
  }

  function receive(msg: FromWorker): void {
    if (where === 'inline') return;
    if (msg.t === 'ready') {
      if (where !== 'starting') return;
      if (msg.v !== PROTOCOL_VERSION || msg.game !== spec.game.id || msg.version !== spec.game.version) return lose();
      settle('worker');
      onChange();
      return;
    }
    if (!busy || msg.id !== busy.go.id) return;
    clearTimeout(timer);
    const answered = busy;
    busy = null;
    const next = queue.shift();
    if (next) send(next);
    answered.resolve(msg);
  }

  try {
    worker = makeWorker();
    worker.addEventListener('message', (e: MessageEvent) => receive(e.data as FromWorker));
    worker.addEventListener('error', (e: Event) => {
      e.preventDefault?.(); // handled here: the game goes on without the worker
      lose();
    });
    worker.addEventListener('messageerror', lose);
    timer = setTimeout(lose, READY_TIMEOUT_MS);
    worker.postMessage({ t: 'hello', v: PROTOCOL_VERSION });
  } catch {
    lose(); // no Worker here, or it could not be made
  }

  return {
    where: () => where,
    ready,
    ask: (go, timeBoxMs) =>
      new Promise((resolve) => {
        const ask: Ask = { go, timeBoxMs, resolve };
        if (where !== 'worker') return resolve({ t: 'lost' });
        if (!busy) return send(ask);
        queue.push(ask);
      }),
    drop(purpose) {
      const gone = queue.filter((ask) => ask.go.purpose === purpose);
      queue = queue.filter((ask) => ask.go.purpose !== purpose);
      for (const ask of gone) ask.resolve({ t: 'dropped' });
    },
    close: lose,
  };
}
