// The handle a game screen holds: one move and one hint at a time, thinking beat, fallback and rescue.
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
import { decisionKey, hintSeed, pickOne, streamsFor } from './rand';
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
  key: number;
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
  // Apart, because in a phase where both seats may act I can ask for a hint while the Tide picks its own move.
  const pending: Record<Purpose, Request<S, M> | null> = { move: null, hint: null };
  let onPage: Promise<unknown> = Promise.resolve();
  let disposed = false;
  let lastInfo: SearchInfo | null = null;
  let link: Link | null = null;
  let status: BotStatus = Object.freeze({ state: 'idle', where: open ? 'starting' : 'inline' });

  function refresh(): void {
    const where = link ? link.where() : 'inline';
    const current = pending.move ?? pending.hint;
    status = Object.freeze(
      disposed ? { state: 'disposed' as const, where }
        : current ? { state: 'thinking' as const, where, purpose: current.q.purpose, level: current.q.level, since: current.start }
          : { state: 'idle' as const, where },
    );
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (e) {
        console.error('[the Tide] a status listener failed', e); // never at the price of the answer
      }
    }
  }

  /** Turn one pending request away. True when there was one. */
  function drop(purpose: Purpose): boolean {
    const old = pending[purpose];
    if (!old) return false;
    pending[purpose] = null;
    old.cancelled = true;
    link?.drop(purpose);
    old.reject(new BotCancelled());
    return true;
  }

  function dropAll(): boolean {
    const move = drop('move');
    return drop('hint') || move;
  }

  /** Mask and scrub on this thread, and check that there is something to decide. */
  function ask(given: S, seat: Seat, level: BotLevel, seedOf: (masked: S) => string, purpose: Purpose): Question<S, M> {
    const masked = mask(spec, given, seat);
    if (masked.leaked) warnOnce(env, 'leak', leakMessage(game.id));
    const key = decisionKey(seedOf(masked.view), level, seat, purpose);
    const view = scrub(spec, masked.view, streamsFor(key).blind);
    return { view, seat, level, key, purpose, legal: movesFor(game, view, seat) };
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
    const streams = streamsFor(q.key);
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
        const { view, seat, level, key, purpose } = q;
        const reply = await link.ask({ t: 'go', id: req.id, view, seat, level, key, purpose }, levels[level].timeBoxMs);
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
    const found = await inTurn(() => searchHere(req));
    if (found && lost) found.info.degraded ??= 'worker-failed';
    return found;
  }

  /** One search on the page at a time, so that a move and a hint do not eat each other's time box. */
  function inTurn<T>(run: () => Promise<T>): Promise<T> {
    const mine = onPage.then(run);
    onPage = mine.catch(() => {});
    return mine;
  }

  async function searchHere(req: Request<S, M>): Promise<Decision<M> | null> {
    if (req.cancelled) return null;
    const { q } = req;
    try {
      const p = plan(spec, q.view, q.seat, q.level, q.key, { purpose: q.purpose, now: env.now, box: inlineBox });
      while (!p.step(env.now() + SLICE_MS)) {
        await env.wait(0); // let input and animation run
        if (req.cancelled) return null;
      }
      return p.finish();
    } catch (e) {
      return rescue(q, 'inline', 'strategy-error', `the strategy failed (${e instanceof Error ? e.message : String(e)})`);
    }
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
    pending[req.q.purpose] = null;
    lastInfo = { ...found.info, thinkMs: beat };
    refresh();
    req.resolve(found.move);
  }

  function start(q: Question<S, M>, opts: ChooseOptions, began: number): Promise<M> {
    drop(q.purpose);
    return new Promise<M>((resolve, reject) => {
      const req: Request<S, M> = { id: ++ids, q, opts, start: began, cancelled: false, resolve, reject };
      pending[q.purpose] = req;
      refresh();
      work(req).catch((e: unknown) => {
        if (req.cancelled) return;
        pending[q.purpose] = null;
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
      if (drop('move')) refresh(); // the position moved on, so an older answer is no use either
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
    if (dropAll()) refresh();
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
      dropAll();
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
