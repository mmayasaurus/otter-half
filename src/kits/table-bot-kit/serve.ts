// The worker side. A game's bot.worker.ts is `serveBot(spec)` and nothing else.
import { BotNoMoves, BotNotToMove, PROTOCOL_VERSION } from './types';
import type { BotSpec } from './types';
import { plan, runPlan } from './decide';
import { checkSpec } from './levels';
import type { FromWorker, ToWorker } from './protocol';

/** Answer one message. Separate from `serveBot` so tests can wire it to a stand-in worker. */
export function answer<S, M>(spec: BotSpec<S, M>, msg: ToWorker, post: (m: FromWorker) => void): void {
  if (msg.t === 'hello') {
    post({ t: 'ready', v: PROTOCOL_VERSION, game: spec.game.id, version: spec.game.version });
    return;
  }
  if (msg.t !== 'go') return;
  try {
    const { purpose } = msg;
    const d = runPlan(plan(spec, msg.view as S, msg.seat, msg.level, msg.seed, { purpose, where: 'worker' }));
    post({ t: 'done', id: msg.id, move: d.move, info: d.info });
  } catch (e) {
    const known = e instanceof BotNoMoves || e instanceof BotNotToMove;
    post({ t: 'fail', id: msg.id, message: known ? e.name : e instanceof Error ? e.message : String(e) });
  }
}

interface WorkerScope {
  addEventListener(type: 'message', listener: (e: MessageEvent) => void): void;
  postMessage(message: unknown): void;
}

function workerScope(): WorkerScope | null {
  const g = globalThis as unknown as { DedicatedWorkerGlobalScope?: abstract new () => unknown };
  return g.DedicatedWorkerGlobalScope && globalThis instanceof g.DedicatedWorkerGlobalScope
    ? (globalThis as unknown as WorkerScope)
    : null;
}

/** Call inside the game's bot.worker.ts. Does nothing when not running in a worker. */
export function serveBot<S, M>(spec: BotSpec<S, M>): void {
  const scope = workerScope();
  if (!scope) return;
  checkSpec(spec);
  scope.addEventListener('message', (e) => answer(spec, e.data as ToWorker, (m) => scope.postMessage(m)));
}
