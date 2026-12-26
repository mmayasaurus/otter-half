// The rules every tale keeps (spec 4.13). Run in a test over every tale; nothing here ships to a phone's reader.
import type { ChoiceId, Half, Tale, TaleMeta, TaleNode } from '../types';

export type IssueCode =
  | 'id' | 'shape' | 'cycle' | 'reach' | 'size' | 'path' | 'fork' | 'stakes' | 'third-way' | 'split' | 'text' | 'token' | 'meta';

export interface Issue {
  code: IssueCode;
  /** Node id, or `tale` for something about the whole graph. */
  at: string;
  message: string;
}

type Range = readonly [min: number, max: number];

export interface Limits {
  nodes: Range;
  endings: Range;
  pages: Range;
  forks: Range;
  splits: Range;
  words: Range;
  thirdWays: number;
  plainForks: number;
  splitReach: number;
  pageWords: Range;
  leadInWords: Range;
  halfWords: Range;
  paragraphs: number;
}

export const LIMITS: Limits = {
  nodes: [25, 40],
  endings: [3, 5],
  pages: [11, 18],
  forks: [4, 7],
  splits: [1, 2],
  words: [700, 1400],
  thirdWays: 2,
  plainForks: 2,
  splitReach: 2,
  pageWords: [15, 90],
  leadInWords: [8, 50],
  halfWords: [20, 70],
  paragraphs: 3,
};

const NODE_ID = /^[a-z][a-z0-9-]{0,23}$/;
const CHOICE_IDS: ChoiceId[] = ['a', 'b', 'c'];

export const countWords = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

const inRange = (n: number, [min, max]: Range): boolean => n >= min && n <= max;
const targets = (n: TaleNode): string[] => [
  ...(n.next ? [n.next] : []), ...(n.choices ?? []).map((c) => c.to), ...(n.compromise ? [n.compromise.to] : []),
];

export interface Measure {
  pages: Range;
  forks: Range;
  splits: Range;
  stops: Range;
  words: Range;
  /** Forks with something at stake on the way with the fewest of them. */
  stakes: number;
  paths: number;
}

interface Totals { min: Record<Count, number>; max: Record<Count, number>; stakes: number; paths: number }
type Count = 'pages' | 'forks' | 'splits' | 'stops' | 'words';
const COUNTS: Count[] = ['pages', 'forks', 'splits', 'stops', 'words'];

interface Graph {
  byId: Map<string, TaleNode>;
  /** Everything reachable from a node, itself included. */
  reach: Map<string, Set<string>>;
}

function endingsFrom(graph: Graph, id: string): string {
  return [...(graph.reach.get(id) ?? [])].map((n) => graph.byId.get(n)?.ending?.id).filter((e) => e !== undefined).sort().join('|');
}

/** Whether the options of a fork lead to different sets of endings. */
function hasStakes(graph: Graph, node: TaleNode): boolean {
  return new Set((node.choices ?? []).map((c) => endingsFrom(graph, c.to))).size > 1;
}

const pageWordsOf = (node: TaleNode): number => node.text.reduce((n, t) => n + countWords(t), 0);
const halvesOf = (node: TaleNode): Half[] => (node.split ? Object.values(node.split) : []);

function measureFrom(graph: Graph, start: string): Totals {
  const memo = new Map<string, Totals>();
  const visit = (id: string): Totals => {
    const known = memo.get(id);
    if (known) return known;
    const node = graph.byId.get(id) as TaleNode;
    const halves = halvesOf(node).map((h) => countWords(h.text));
    const own = { pages: 1, forks: node.choices ? 1 : 0, splits: node.split ? 1 : 0, stops: node.choices || node.split ? 1 : 0 };
    const rest = targets(node).map(visit);
    const pick = (key: Count, how: 'min' | 'max'): number => (rest.length ? Math[how](...rest.map((r) => r[how][key])) : 0);
    const total = (how: 'min' | 'max'): Record<Count, number> => ({
      pages: own.pages + pick('pages', how),
      forks: own.forks + pick('forks', how),
      splits: own.splits + pick('splits', how),
      stops: own.stops + pick('stops', how),
      words: pageWordsOf(node) + (halves.length ? Math[how](...halves) : 0) + pick('words', how),
    });
    const result: Totals = {
      min: total('min'),
      max: total('max'),
      stakes: (hasStakes(graph, node) ? 1 : 0) + (rest.length ? Math.min(...rest.map((r) => r.stakes)) : 0),
      paths: rest.length ? rest.reduce((n, r) => n + r.paths, 0) : 1,
    };
    memo.set(id, result);
    return result;
  };
  return visit(start);
}

/** Null when the graph has a cycle. */
function graphOf(tale: Tale): Graph | null {
  const byId = new Map(tale.nodes.map((n) => [n.id, n]));
  const reach = new Map<string, Set<string>>();
  const busy = new Set<string>();
  let cyclic = false;
  const visit = (id: string): Set<string> => {
    const known = reach.get(id);
    if (known) return known;
    if (busy.has(id)) {
      cyclic = true;
      return new Set();
    }
    busy.add(id);
    const all = new Set([id]);
    for (const t of targets(byId.get(id) as TaleNode)) for (const r of visit(t)) all.add(r);
    busy.delete(id);
    reach.set(id, all);
    return all;
  };
  for (const n of tale.nodes) visit(n.id);
  return cyclic ? null : { byId, reach };
}

/** Fewest and most of everything, over all paths. Only for a tale whose graph is sound. */
export function measure(tale: Tale): Measure {
  const graph = graphOf(tale);
  if (!graph) throw new Error(`[party-tales] ${tale.id} runs in a circle`);
  const t = measureFrom(graph, tale.start);
  const range = (key: Count): Range => [t.min[key], t.max[key]];
  return { pages: range('pages'), forks: range('forks'), splits: range('splits'), stops: range('stops'), words: range('words'),
    stakes: t.stakes, paths: t.paths };
}

/** Endings a couple can reach by agreeing at every fork: no third way needed. */
export function endingsByAgreeing(tale: Tale): string[] {
  const byId = new Map(tale.nodes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  const queue = [tale.start];
  for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (node?.next) queue.push(node.next);
    for (const c of node?.choices ?? []) queue.push(c.to);
  }
  return [...seen].map((id) => byId.get(id)?.ending?.id).filter((e): e is string => e !== undefined).sort();
}

export function validateTale(tale: Tale, limits: Limits = LIMITS, meta?: TaleMeta): Issue[] {
  const issues: Issue[] = [];
  const add = (code: IssueCode, at: string, message: string): void => void issues.push({ code, at, message });
  const range = (code: IssueCode, at: string, what: string, n: number, r: Range): void => {
    if (!inRange(n, r)) add(code, at, `${what}: ${n}, allowed ${r[0]} to ${r[1]}`);
  };

  const ids = new Set<string>();
  for (const n of tale.nodes) {
    if (!NODE_ID.test(n.id)) add('id', n.id, 'malformed id');
    if (ids.has(n.id)) add('id', n.id, 'id used twice');
    ids.add(n.id);
  }
  if (!ids.has(tale.start)) add('id', 'tale', `start ${tale.start} does not exist`);
  for (const n of tale.nodes) for (const t of targets(n)) if (!ids.has(t)) add('id', n.id, `leads to ${t}, which does not exist`);

  for (const n of tale.nodes) {
    const kinds = [n.next, n.choices, n.ending].filter((x) => x !== undefined).length;
    if (kinds !== 1) add('shape', n.id, 'needs exactly one of next, choices, ending');
    if (n.split && !n.next) add('shape', n.id, 'a split scene needs next');
    if (n.compromise && n.choices?.length !== 2) add('shape', n.id, 'a third way needs exactly two choices');
    if (n.choices) {
      if (n.choices.length < 2 || n.choices.length > 3) add('shape', n.id, 'a fork has two or three choices');
      if (n.choices.some((c, i) => c.id !== CHOICE_IDS[i])) add('shape', n.id, 'choice ids are a, b, c in order');
    }
  }

  for (const n of tale.nodes) checkText(n, limits, add, range);

  // The rest walks the graph, which must exist first.
  if (issues.some((i) => i.code === 'id' || i.code === 'shape')) return issues;
  const graph = graphOf(tale);
  if (!graph) {
    add('cycle', 'tale', 'the graph has a cycle');
    return issues;
  }

  const fromStart = graph.reach.get(tale.start) as Set<string>;
  for (const n of tale.nodes) {
    if (!fromStart.has(n.id)) add('reach', n.id, 'cannot be reached');
    if (!endingsFrom(graph, n.id)) add('reach', n.id, 'reaches no ending');
  }

  const endings = tale.nodes.flatMap((n) => (n.ending ? [n.ending.id] : []));
  range('size', 'tale', 'nodes', tale.nodes.length, limits.nodes);
  range('size', 'tale', 'endings', endings.length, limits.endings);
  if (new Set(endings).size !== endings.length) add('size', 'tale', 'two endings share an id');

  const m = measure(tale);
  for (const key of ['pages', 'forks', 'splits', 'words'] as const) {
    for (const n of new Set(m[key])) range('path', 'tale', `${key} on a path`, n, limits[key]);
  }
  if (m.stakes < 1) add('stakes', 'tale', 'a path has no fork that changes the endings');

  for (const n of tale.nodes) {
    if (!n.choices) continue;
    const to = targets(n);
    to.forEach((t, i) => to.forEach((other, j) => {
      if (i !== j && (t === other ? i < j : graph.reach.get(other)?.has(t))) add('fork', n.id, `${t} can be reached from ${other}`);
    }));
  }
  const forks = tale.nodes.filter((n) => n.choices);
  const third = forks.filter((n) => n.compromise).length;
  if (third < limits.thirdWays) add('third-way', 'tale', `${third} forks have a third way`);
  if (forks.length - third < limits.plainForks) add('third-way', 'tale', `${forks.length - third} forks are left to the tide`);

  for (const n of tale.nodes) if (n.split) checkSplit(n, graph, limits, add);
  if (meta) checkMeta(meta, endings.length, m, add);
  return issues;
}

type Add = (code: IssueCode, at: string, message: string) => void;

function checkSplit(split: TaleNode, graph: Graph, limits: Limits, add: Add): void {
  let at = graph.byId.get(split.next as string);
  for (let step = 1; at && step <= limits.splitReach; step++) {
    if (at.choices) return;
    if (at.split || at.ending) break;
    at = graph.byId.get(at.next as string);
  }
  add('split', split.id, `no fork within ${limits.splitReach} pages`);
}

function checkMeta(meta: TaleMeta, endings: number, m: Measure, add: Add): void {
  if (meta.endings !== endings) add('meta', 'tale', `card says ${meta.endings} endings, there are ${endings}`);
  if (meta.maxStops !== m.stops[1]) add('meta', 'tale', `card says ${meta.maxStops} stops, there are ${m.stops[1]}`);
  if (meta.words[0] !== m.words[0] || meta.words[1] !== m.words[1]) {
    add('meta', 'tale', `card says ${meta.words.join('-')} words, there are ${m.words.join('-')}`);
  }
}

function checkText(n: TaleNode, limits: Limits, add: Add, range: (code: IssueCode, at: string, what: string, n: number, r: Range) => void): void {
  range('text', n.id, n.split ? 'words in the lead-in' : 'words on the page', pageWordsOf(n), n.split ? limits.leadInWords : limits.pageWords);
  range('text', n.id, 'paragraphs', n.text.length, [1, limits.paragraphs]);
  const size = (what: string, text: string, r: Range): void => range('text', n.id, `${what} (characters)`, text.length, r);
  for (const c of n.choices ?? []) {
    size('label', c.label, [3, 48]);
    size('did', c.did, [3, 60]);
  }
  if (n.compromise) size('third way line', n.compromise.line, [1, 80]);
  for (const h of halvesOf(n)) {
    range('text', n.id, 'words in a half', countWords(h.text), limits.halfWords);
    for (const g of h.gists) size('ready-made line', g, [1, 80]);
  }
  if (n.ending) {
    size('ending title', n.ending.title, [3, 32]);
    size('epitaph', n.ending.line, [1, 120]);
    size('question', n.ending.ask, [1, 90]);
    size('glyph', n.ending.glyph, [1, 16]);
  }
  for (const text of stringsOf(n)) {
    if (/[{}]/.test(text.replace(/\{[ab]\}/g, ''))) add('token', n.id, `only {a} and {b} may stand in braces: ${text.slice(0, 40)}`);
  }
}

/** Every string a reader can see on this page. For the checks only: never call it from a screen. */
export function stringsOf(n: TaleNode): string[] {
  return [
    ...n.text,
    ...halvesOf(n).flatMap((h) => [h.text, ...h.gists]),
    ...(n.choices ?? []).flatMap((c) => [c.label, c.did]),
    ...(n.compromise ? [n.compromise.line] : []),
    ...(n.ending ? [n.ending.title, n.ending.line, n.ending.ask] : []),
  ];
}
