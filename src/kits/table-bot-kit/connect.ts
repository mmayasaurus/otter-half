// The handle a game screen holds: one request at a time, thinking beat, fallback and rescue.
import { BotCancelled, BotNoMoves, BotNotToMove } from './types';
import type {
  BotHandle, BotLevel, BotSpec, BotStatus, ChooseOptions, Decision, LevelTuning, SearchInfo, Seat,
} from './types';
import { mask, scrub } from './blind';
import { hintLevel, isLegal, leakMessage, movesFor, plan } from './decide';
import { SHORT_BEAT_MS, thinkingBeat } from './humanize';
import { checkSpec, strategyFor } from './levels';
import { openLink } from './link';
import type { Link } from './link';
import { hintSeed, pickOne, streamsFor } from './rand';
import type { Purpose } from './rand';
import { clock, warnOnce } from './util';

const SLICE_MS = 12;
/** On the main thread the search gets less time; depth and node caps stay, so capped results are unchanged. */
const inlineBox = (timeBoxMs: number): number => Math.min(timeBoxMs * 0.5, 300);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

interface Env {
  now(): number;
  wait(ms: number): Promise<void>;
  pace: number;
}

/** What to decide: the view is already masked and scrubbed. */
interface Question<S, M> {
  view: S;
  seat: Seat;
  level: BotLevel;
  seed: string;
  purpose: Purpose;
  legal: M[];
}

interface Request<S, M> {
  id: number;
  q: Question<S, M>;
  opts: ChooseOptions;
  start: number;
  cancelled: boolean;
  resolve(m: M): void;
  reject(e: unknown): void;
}

const cleanPace = (p: number): number => (Number.isFinite(p) ? Math.max(0, p) : 1);

function createHandle<S, M>(
  spec: BotSpec<S, M>,
  levels: Record<BotLevel, LevelTuning>,
  env: Env,
  open: ((onChange: () => void) => Link) | null,
): BotHandle<S, M> {
  const { game } = spec;
  const listeners = new Set<() => void>();
  let pace = cleanPace(env.pace);
  let ids = 0;
  let current: Request<S, M> | null = null;
  let disposed = false;
  let lastInfo: SearchInfo | null = null;
  let link: Link | null = null;
  let status: BotStatus = Object.freeze({ state: 'idle', where: open ? 'starting' : 'inline' });

  function refresh(): void {
    const where = link ? link.where() : 'inline';
    status = Object.freeze(
      disposed ? { state: 'disposed' as const, where }
        : current ? { state: 'thinking' as const, where, purpose: current.q.purpose, level: current.q.level, since: current.start }
          : { state: 'idle' as const, where },
    );
    for (const listener of [...listeners]) listener();
  }

  function dropCurrent(): void {
    const old = current;
    if (!old) return;
    current = null;
    old.cancelled = true;
    old.reject(new BotCancelled());
  }

  /** Mask and scrub on this thread, and check that there is something to decide. */
  function ask(given: S, seat: Seat, level: BotLevel, seedOf: (masked: S) => string, purpose: Purpose): Question<S, M> {
    const masked = mask(spec, given, seat);
    if (masked.leaked) warnOnce(env, 'leak', leakMessage(game.id));
    const seed = seedOf(masked.view);
    const view = scrub(spec, masked.view, streamsFor(seed, level, seat, purpose).blind);
    return { view, seat, level, seed, purpose, legal: movesFor(game, view, seat) };
  }

  function blankInfo(q: Question<S, M>, where: SearchInfo['where']): SearchInfo {
    return {
      strategy: strategyFor(spec, q.level).name, level: q.level, where, depth: 0, nodes: 0, searchMs: 0, thinkMs: 0,
      timedOut: false, blundered: false, nudged: false, gap: null, top: [],
    };
  }

  /** The game goes on whatever happens: a random legal move, the same one on either phone. */
  function rescue(
    q: Question<S, M>, where: SearchInfo['where'], degraded: 'strategy-error' | 'illegal-move', why: string,
  ): Decision<M> {
    warnOnce(env, degraded, `${game.id}: ${why}; playing a random legal move.`);
    const streams = streamsFor(q.seed, q.level, q.seat, q.purpose);
    const info = blankInfo(q, where);
    info.degraded = degraded;
    if (q.purpose === 'move') info.thinkMs = thinkingBeat([], null, levels[q.level], streams.delay());
    return { move: pickOne(streams.choose, q.legal), info };
  }

  /** null when the request was cancelled meanwhile. */
  async function search(req: Request<S, M>): Promise<Decision<M> | null> {
    const { q } = req;
    let lost = false;
    if (link && q.legal.length > 1) {
      await link.ready;
      if (req.cancelled) return null;
      if (link.where() === 'worker') {
        const { view, seat, level, seed, purpose } = q;
        const reply = await link.ask({ t: 'go', id: req.id, view, seat, level, seed, purpose }, levels[level].timeBoxMs);
        if (req.cancelled || reply.t === 'dropped') return null;
        if (reply.t === 'done') {
          const move = reply.move as M;
          return isLegal(game, q.legal, move)
            ? { move, info: reply.info }
            : rescue(q, 'worker', 'illegal-move', 'the worker answered with a move that is not legal');
        }
        if (reply.t === 'fail') {
          if (reply.message === 'BotNoMoves') throw new BotNoMoves();
          if (reply.message === 'BotNotToMove') throw new BotNotToMove();
          return rescue(q, 'worker', 'strategy-error', `the strategy failed (${reply.message})`);
        }
        lost = true;
      }
    }
    let found: Decision<M>;
    try {
      const p = plan(spec, q.view, q.seat, q.level, q.seed, { purpose: q.purpose, now: env.now, box: inlineBox });
      while (!p.step(env.now() + SLICE_MS)) {
        await env.wait(0); // let input and animation run
        if (req.cancelled) return null;
      }
      found = p.finish();
    } catch (e) {
      return rescue(q, 'inline', 'strategy-error', `the strategy failed (${e instanceof Error ? e.message : String(e)})`);
    }
    if (lost) found.info.degraded ??= 'worker-failed';
    return found;
  }

  async function work(req: Request<S, M>): Promise<void> {
    const found = await search(req);
    if (!found || req.cancelled) return;
    const base = req.opts.chained && req.q.purpose === 'move' ? SHORT_BEAT_MS : found.info.thinkMs;
    const beat = base * (req.opts.pace === undefined ? pace : cleanPace(req.opts.pace));
    const left = req.start + beat - env.now();
    if (left > 0) {
      await env.wait(left);
      if (req.cancelled) return;
    }
    current = null;
    lastInfo = { ...found.info, thinkMs: beat };
    refresh();
    req.resolve(found.move);
  }

  function start(q: Question<S, M>, opts: ChooseOptions, began: number): Promise<M> {
    dropCurrent();
    return new Promise<M>((resolve, reject) => {
      const req: Request<S, M> = { id: ++ids, q, opts, start: began, cancelled: false, resolve, reject };
      current = req;
      refresh();
      work(req).catch((e: unknown) => {
        if (req.cancelled) return;
        current = null;
        refresh();
        reject(e);
      });
    });
  }

  async function choose(view: S, seat: Seat, level: BotLevel, seed: string, opts: ChooseOptions = {}): Promise<M> {
    if (disposed) throw new BotCancelled('This Tide handle was disposed.');
    const began = env.now();
    let q: Question<S, M>;
    try {
      q = ask(view, seat, level, () => seed, 'move');
    } catch (e) {
      cancel(); // the position moved on, so an older answer is no use either
      throw e;
    }
    return start(q, opts, began);
  }

  async function hint(view: S, seat: Seat): Promise<M | null> {
    if (disposed) throw new BotCancelled('This Tide handle was disposed.');
    if (spec.hint === false) return null;
    const began = env.now();
    let q: Question<S, M>;
    try {
      q = ask(view, seat, hintLevel(spec), hintSeed, 'hint');
    } catch (e) {
      if (e instanceof BotNoMoves || e instanceof BotNotToMove) return null;
      throw e;
    }
    return start(q, {}, began);
  }

  function cancel(): void {
    if (!current) return;
    dropCurrent();
    refresh();
  }

  if (open) link = open(() => { if (link && !disposed) refresh(); });
  if (link && link.where() !== 'starting') refresh();

  return {
    choose,
    hint,
    cancel,
    dispose() {
      if (disposed) return;
      disposed = true;
      dropCurrent();
      link?.close();
      refresh();
      listeners.clear();
    },
    setPace(multiplier) {
      pace = cleanPace(multiplier);
    },
    async warm() {
      if (!link) return 'inline';
      await link.ready;
      return link.where() === 'worker' ? 'worker' : 'inline'; // a worker can still be lost after it was ready
    },
    get status() {
      return status;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get lastInfo() {
      return lastInfo;
    },
  };
}

/** Starts the game's worker and falls back to a time-sliced search on the main thread when it cannot be used. */
export function connectBot<S, M>(makeWorker: () => Worker, spec: BotSpec<S, M>): BotHandle<S, M> {
  const levels = checkSpec(spec);
  return createHandle(spec, levels, { now: clock, wait: sleep, pace: 1 }, (onChange) => openLink(makeWorker, spec, onChange));
}

/** A handle that never uses a worker. For tests, self-play and tooling. Default pace 0. */
export function localBot<S, M>(
  spec: BotSpec<S, M>,
  o: { pace?: number; now?: () => number; wait?: (ms: number) => Promise<void> } = {},
): BotHandle<S, M> {
  const levels = checkSpec(spec);
  return createHandle(spec, levels, { now: o.now ?? clock, wait: o.wait ?? sleep, pace: o.pace ?? 0 }, null);
}
