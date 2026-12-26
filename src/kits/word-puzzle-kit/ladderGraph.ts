// One-letter-change graphs. Words sit in buckets keyed by the word with one position blanked, so a word's
// neighbours are the union of its buckets. Built lazily, cached per dictionary. Searches run on word numbers:
// the full five-letter graph has more than twelve thousand words and phones have to walk it too.
import type { Dictionary, Word } from '@/kits/word-kit';
import { byCode } from './stream';
import { isExpected } from './tiers';

/** A finished breadth-first search. */
export interface LadderSearch {
  readonly start: Word;
  /** Steps from `start` to a word of the graph, or undefined when it is out of reach. */
  get(word: Word): number | undefined;
  /** Graph words exactly `d` steps away, a to z. */
  at(d: number): Word[];
  /** Everything reachable, nearest first, `start` itself in front. */
  toMap(): Map<Word, number>;
}
export interface LadderGraph {
  /** One-letter changes that are in the graph, a to z. The word itself need not be. */
  neighbours(word: Word): Word[];
  /** `start` need not be in the graph; every word in between is. */
  searchFrom(start: Word): LadderSearch;
}
/** `familiar`: words the app expects a player to know. `full`: every base word. Neither holds denied words. */
export type GraphKind = 'familiar' | 'full';

const A_TO_Z = /^[a-z]+$/;
/** Powers of 27 up to the longest word whose number still fits a double exactly. */
const POWERS = Array.from({ length: 11 }, (_, i) => 27 ** i);

/**
 * The bucket key of a word with one letter blanked. Up to eleven letters it is a number in base 27 (a = 1,
 * blank = 0), which is quicker to build and look up than a string.
 */
function patternAt(word: Word, blank: number): number | string {
  if (word.length > POWERS.length) return `${word.slice(0, blank)}_${word.slice(blank + 1)}`;
  let code = 0;
  for (let i = 0; i < word.length; i++) if (i !== blank) code += (word.charCodeAt(i) - 96) * POWERS[i];
  return code;
}

export function buildGraph(nodes: readonly Word[], length: number): LadderGraph {
  const idOf = new Map(nodes.map((word, id) => [word, id]));
  const buckets: number[][] = [];
  const bucketByPattern = new Map<number | string, number>();
  const bucketsOf = new Int32Array(nodes.length * length);
  nodes.forEach((word, id) => {
    for (let i = 0; i < length; i++) {
      const pattern = patternAt(word, i);
      let bucket = bucketByPattern.get(pattern);
      if (bucket === undefined) {
        bucket = buckets.push([]) - 1;
        bucketByPattern.set(pattern, bucket);
      }
      buckets[bucket].push(id);
      bucketsOf[id * length + i] = bucket;
    }
  });
  const bucketsAround = (word: Word): number[] =>
    word.length === length && A_TO_Z.test(word)
      ? Array.from(word, (_, i) => bucketByPattern.get(patternAt(word, i))).filter((b) => b !== undefined)
      : [];

  return {
    neighbours: (word) =>
      bucketsAround(word).flatMap((b) => buckets[b]).map((id) => nodes[id]).filter((w) => w !== word).sort(byCode),

    searchFrom(start) {
      const steps = new Int16Array(nodes.length).fill(-1);
      const queue: number[] = [];
      const opened = new Uint8Array(buckets.length); // every word of an opened bucket already has its distance
      const open = (bucket: number, step: number) => {
        if (opened[bucket]) return;
        opened[bucket] = 1;
        for (const id of buckets[bucket]) {
          if (steps[id] !== -1) continue;
          steps[id] = step;
          queue.push(id);
        }
      };
      const startId = idOf.get(start);
      if (startId !== undefined) steps[startId] = 0;
      for (const bucket of bucketsAround(start)) open(bucket, 1);
      for (let head = 0; head < queue.length; head++) {
        const id = queue[head];
        for (let i = 0; i < length; i++) open(bucketsOf[id * length + i], steps[id] + 1);
      }
      return {
        start,
        get(word) {
          if (word === start) return 0;
          const id = idOf.get(word);
          return id === undefined || steps[id] === -1 ? undefined : steps[id];
        },
        at: (d) => queue.filter((id) => steps[id] === d).map((id) => nodes[id]).sort(byCode),
        toMap: () => new Map([[start, 0], ...queue.map((id): [Word, number] => [nodes[id], steps[id]])]),
      };
    },
  };
}

const graphs = new WeakMap<Dictionary, Map<string, LadderGraph>>();

export function ladderGraph(dict: Dictionary, length: number, kind: GraphKind): LadderGraph {
  let cached = graphs.get(dict);
  if (!cached) graphs.set(dict, (cached = new Map()));
  const key = `${kind}:${length}`;
  let graph = cached.get(key);
  if (!graph) {
    const keep = kind === 'familiar'
      ? (w: Word) => isExpected(dict, w)
      : (w: Word) => !dict.isDenied(w);
    cached.set(key, (graph = buildGraph(dict.words(length).filter(keep), length)));
  }
  return graph;
}

export function isLadderStep(a: Word, b: Word): boolean {
  if (a.length !== b.length) return false;
  let changed = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) changed++;
  return changed === 1;
}

/** Distances measured from one word: a search, or the map `ladderDistances` hands out. */
export interface Distances { get(word: Word): number | undefined }

/** Fewest steps from `start` to any word at all, in the graph or not. Null when out of reach. */
export function distanceTo(graph: LadderGraph, distances: Distances, start: Word, word: Word): number | null {
  const known = distances.get(word);
  if (known !== undefined) return known;
  if (isLadderStep(start, word)) return 1;
  let best: number | null = null;
  for (const next of graph.neighbours(word)) {
    const d = distances.get(next);
    if (d !== undefined && (best === null || d + 1 < best)) best = d + 1;
  }
  return best;
}

/** A shortest path start..target; each rung is the alphabetically first word one step nearer the start. */
export function pathTo(graph: LadderGraph, search: LadderSearch, target: Word, length: number): Word[] {
  const path = [target];
  for (let d = length - 1, at = target; d > 0; d--) {
    at = graph.neighbours(at).find((w) => search.get(w) === d)!;
    path.push(at);
  }
  path.push(search.start);
  return path.reverse();
}
