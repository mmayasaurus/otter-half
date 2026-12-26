// From the revealed votes to the pages walked (spec 4.4 and 4.5). Recomputed from documents, never stored.
import { resolveFork } from './resolve';
import type { Pair, Seat, StopKind, Tale, TaleNode, Walk } from '../types';

const GUARD = 60;

const indexes = new WeakMap<Tale, Map<string, TaleNode>>();

function indexOf(tale: Tale): Map<string, TaleNode> {
  let index = indexes.get(tale);
  if (!index) {
    index = new Map(tale.nodes.map((n) => [n.id, n]));
    indexes.set(tale, index);
  }
  return index;
}

export function nodeOf(tale: Tale, id: string): TaleNode {
  const node = indexOf(tale).get(id);
  if (!node) throw new Error(`[party-tales] ${tale.id} has no page ${id}`);
  return node;
}

export const hasNode = (tale: Tale, id: string): boolean => indexOf(tale).has(id);

export function stopKind(node: TaleNode): StopKind | null {
  if (node.choices) return 'fork';
  return node.split ? 'split' : null;
}

/** Every page a node can lead to, the third way included. */
export function targetsOf(node: TaleNode): string[] {
  if (node.next) return [node.next];
  return [...(node.choices ?? []).map((c) => c.to), ...(node.compromise ? [node.compromise.to] : [])];
}

/** `answers[slot]` holds revealed stops only; the walk waits at the first one missing. */
export function walk(tale: Tale, firstTide: Seat, answers: readonly (Pair | undefined)[], seed: string): Walk {
  const out: Walk = { path: [], stops: [], tide: firstTide };
  let at = tale.start;
  let slot = 0;
  for (let steps = 0; steps < GUARD; steps++) {
    const node = nodeOf(tale, at);
    out.path.push(at);
    const page = out.path.length - 1;
    if (node.ending) return { ...out, ending: node.ending.id };
    const kind = stopKind(node);
    if (kind) {
      const pair = answers[slot];
      if (!pair) return { ...out, open: { slot, page, kind } };
      if (kind === 'fork') {
        const { how, to, pick, tideAfter } = resolveFork(node, pair.a, pair.b, out.tide, seed, slot);
        out.stops.push({ slot, page, kind, how, ...(pick ? { pick } : {}) });
        out.tide = tideAfter;
        at = to;
      } else {
        out.stops.push({ slot, page, kind });
        at = node.next ?? '';
      }
      slot += 1;
    } else {
      at = node.next ?? '';
    }
  }
  throw new Error(`[party-tales] ${tale.id} does not end`);
}

const longest = new WeakMap<Tale, Map<string, number>>();

/** Pages still to come after this one, on the longest way to an ending. */
export function longestRemaining(tale: Tale, id: string): number {
  let memo = longest.get(tale);
  if (!memo) {
    memo = new Map();
    longest.set(tale, memo);
  }
  const known = memo.get(id);
  if (known !== undefined) return known;
  const value = Math.max(0, ...targetsOf(nodeOf(tale, id)).map((t) => 1 + longestRemaining(tale, t)));
  memo.set(id, value);
  return value;
}

/** How far along page p is, 0 to 1. */
export function progress(tale: Tale, path: readonly string[], p: number): number {
  const id = path[p];
  const rest = id ? longestRemaining(tale, id) : 0;
  return p + rest === 0 ? 1 : p / (p + rest);
}

/** "We know this bit": the next page that is a stop, an ending, or not read before. */
export function skipTo(tale: Tale, path: readonly string[], p: number, readBefore: ReadonlySet<string>): number {
  for (let q = p + 1; q < path.length; q++) {
    const node = nodeOf(tale, path[q] as string);
    if (node.ending || stopKind(node) || !readBefore.has(node.id)) return q;
  }
  return Math.max(p, path.length - 1);
}

/** Whether page p can be left: an ordinary page, or a stop whose reveal has been seen. */
export function canLeave(w: Walk, p: number, shown: number): boolean {
  if (p >= w.path.length - 1) return false;
  const stop = w.stops.find((s) => s.page === p);
  return !stop || stop.slot < shown;
}

/** The furthest page reachable without another vote or reveal. */
export function clampPage(w: Walk, p: number): number {
  return Math.min(Math.max(0, p), w.path.length - 1);
}

/** As far towards `to` as the votes and reveals allow. */
export function advanceTo(w: Walk, from: number, to: number, shown: number): number {
  let p = clampPage(w, from);
  while (p < to && canLeave(w, p, shown)) p += 1;
  return p;
}

export type Phase = 'page' | 'vote' | 'sealed' | 'reveal' | 'after' | 'ending';

/** What there is to do on page p. */
export function phaseAt(w: Walk, p: number, shown: number, mineSealed: boolean): { phase: Phase; slot?: number } {
  if (w.open?.page === p) return { phase: mineSealed ? 'sealed' : 'vote', slot: w.open.slot };
  const stop = w.stops.find((s) => s.page === p);
  if (stop) return { phase: stop.slot < shown ? 'after' : 'reveal', slot: stop.slot };
  return { phase: w.ending && p === w.path.length - 1 ? 'ending' : 'page' };
}
