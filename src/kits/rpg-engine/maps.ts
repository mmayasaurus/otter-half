import type {
  ChapterDef, ContentIndex, ExpeditionMap, ExpeditionPlan, FallbackLayout, FreeKind, Id, MapNode, NodeKind, PinDef, Pools, RegionRules,
} from './types';
import { GEN_V } from './constants';
import { rollInt, shuffled, stream, streamInt } from './rng';
import { arr, clone, int } from './util';

type Lane = 0 | 1 | 2;
const FREE: readonly FreeKind[] = ['untangle', 'knotty', 'scene', 'cache', 'trader'];
const ATTEMPTS = 20;
const LETTERS: Record<string, NodeKind> = {
  U: 'untangle', K: 'knotty', S: 'scene', C: 'cache', T: 'trader', M: 'camp', F: 'knotty',
};
const BUILT_IN: Record<5 | 9, FallbackLayout> = {
  9: ['.S.', 'U.U', 'SU.', '.UC', '.M.', 'U.S', 'CU.', '.UU', '.F.'],
  5: ['.S.', 'U.U', '.UC', '.M.', '.F.'],
};

const isFight = (k: NodeKind): boolean => k === 'untangle' || k === 'knotty';
const isFree = (k: NodeKind): k is FreeKind => (FREE as readonly string[]).includes(k);

/** The numbers a map is held to. A five-row map has only two free rows, so its minimums are scaled down. */
function limitsOf(rules: RegionRules | undefined, rows: number): {
  fights: [number, number]; min: (k: NodeKind) => number; max: (k: NodeKind) => number; noRepeat: readonly NodeKind[];
} {
  const short = rows < 9;
  const [lo, hi] = rules?.fightsPerRoute ?? [3, 5];
  return {
    fights: [short ? Math.min(lo, 2) : lo, hi],
    min: (k) => {
      const n = isFree(k) ? int(rules?.min?.[k]) : 0;
      return short ? Math.floor(n / 2) : n;
    },
    max: (k) => (isFree(k) ? (rules?.max?.[k] ?? (k === 'trader' ? 1 : 99)) : 99),
    noRepeat: rules?.noRepeat ?? ['scene'],
  };
}

// ---- working shape: rows of nodes, before ids become links ---------------------------------------------------

interface Draft { id: string; row: number; lane: Lane; kind?: NodeKind; defId?: Id; pin?: PinDef; fixed: boolean; next: Draft[]; prev: Draft[] }

const draft = (row: number, lane: Lane, pin?: PinDef, kind?: NodeKind): Draft => {
  const d: Draft = { id: `n${row}${lane}`, row, lane, fixed: kind !== undefined, next: [], prev: [] };
  if (kind !== undefined) d.kind = kind;
  if (pin) {
    d.pin = pin;
    d.defId = pin.defId;
  }
  return d;
};

const link = (a: Draft, b: Draft): void => {
  if (a.next.includes(b)) return;
  a.next.push(b);
  a.next.sort((x, y) => x.lane - y.lane);
  b.prev.push(a);
  b.prev.sort((x, y) => x.lane - y.lane);
};

const nearest = (from: Draft, row: readonly Draft[]): Draft =>
  row.reduce((best, n) => (Math.abs(n.lane - from.lane) < Math.abs(best.lane - from.lane) ? n : best));

function crosses(a: Draft, b: Draft, row: readonly Draft[]): boolean {
  return row.some((x) => x.next.some((y) => (x.lane < a.lane && y.lane > b.lane) || (x.lane > a.lane && y.lane < b.lane)));
}

/** Rows with nodes that are settled in advance: the trailhead, the camp, the finale and every pin. */
function fixedRows(plan: ExpeditionPlan, rules: RegionRules): Map<number, Draft[]> {
  const rows = plan.rows;
  const camp = rows === 9 ? 4 : 3;
  const out = new Map<number, Draft[]>();
  for (let row = 0; row < rows; row++) {
    const pins = arr(plan.pins).filter((p) => p.row === row);
    const nodes: Draft[] = [];
    for (const pin of pins) {
      for (const lane of pin.lanes?.length ? pin.lanes : ([1] as const)) {
        if (!nodes.some((n) => n.lane === lane)) nodes.push(draft(row, lane, pin, pin.kind));
      }
    }
    if (!nodes.length && row === 0) nodes.push(draft(row, 1, undefined, 'scene'));
    if (!nodes.length && row === camp) {
      const d = draft(row, 1, undefined, 'camp');
      if (rules.far?.campId !== undefined) d.defId = rules.far.campId;
      nodes.push(d);
    }
    if (!nodes.length && row === rows - 1) nodes.push(draft(row, 1, undefined, 'knotty'));
    if (nodes.length) out.set(row, nodes.sort((a, b) => a.lane - b.lane));
  }
  return out;
}

function linkRows(rows: Draft[][], next: () => number): void {
  for (let r = 0; r + 1 < rows.length; r++) {
    const from = rows[r]!;
    const to = rows[r + 1]!;
    if (from.length === 1 || to.length === 1) {
      for (const a of from) for (const b of to) link(a, b);
      continue;
    }
    for (const a of from) for (const b of to) if (a.lane === b.lane) link(a, b);
    for (const a of from) if (!a.next.length) link(a, nearest(a, to));
    for (const b of to) if (!b.prev.length) link(nearest(b, from), b);
    for (const a of from) {
      for (const b of to) {
        if (Math.abs(a.lane - b.lane) !== 1 || a.next.includes(b)) continue;
        const wants = streamInt(next, 100) < 40;
        if (wants && !crosses(a, b, from)) link(a, b);
      }
    }
  }
}

/** The fewest and most fights on any whole route. */
function fightRange(rows: readonly (readonly Draft[])[]): [number, number] {
  const lo = new Map<Draft, number>();
  const hi = new Map<Draft, number>();
  for (const row of rows) {
    for (const n of row) {
      const own = n.kind && isFight(n.kind) ? 1 : 0;
      lo.set(n, own + (n.prev.length ? Math.min(...n.prev.map((p) => lo.get(p)!)) : 0));
      hi.set(n, own + (n.prev.length ? Math.max(...n.prev.map((p) => hi.get(p)!)) : 0));
    }
  }
  const last = rows[rows.length - 1]!;
  return [Math.min(...last.map((n) => lo.get(n)!)), Math.max(...last.map((n) => hi.get(n)!))];
}

function assignKinds(rows: Draft[][], plan: ExpeditionPlan, rules: RegionRules, next: () => number): boolean {
  const limits = limitsOf(rules, plan.rows);
  const nodes = rows.flat();
  const usable = FREE.filter((k) => int(rules.weights[k]) >= 1 && arr(plan.pools?.[k]).length > 0);
  const total = (k: NodeKind): number => nodes.filter((n) => n.kind === k).length;
  const drawn = (k: NodeKind): number => nodes.filter((n) => !n.fixed && n.kind === k).length;
  const fits = (n: Draft, k: FreeKind): boolean =>
    !(k === 'knotty' && n.row < 3) &&
    !(limits.noRepeat.includes(k) && (n.prev.some((p) => p.kind === k) || n.next.some((p) => p.kind === k)));

  // What is already settled further along: free rows still to come, and the fights pinned after each row.
  const after = rows.map((_, r) => {
    let free = 0;
    let least = 0;
    let most = 0;
    for (const row of rows.slice(r + 1)) {
      if (!row[0]!.fixed) free++;
      else {
        const fights = row.map((n) => (isFight(n.kind!) ? 1 : 0));
        least += Math.min(...fights);
        most += Math.max(...fights);
      }
    }
    return { free, least, most };
  });
  const lo = new Map<Draft, number>();
  const hi = new Map<Draft, number>();
  for (const n of nodes) {
    const before = n.prev.length ? Math.min(...n.prev.map((p) => lo.get(p)!)) : 0;
    const beforeMost = n.prev.length ? Math.max(...n.prev.map((p) => hi.get(p)!)) : 0;
    const ahead = after[n.row]!;
    if (!n.fixed) {
      const allowed = usable.filter(
        (k) =>
          fits(n, k) && total(k) < limits.max(k) &&
          (isFight(k)
            ? beforeMost + 1 + ahead.most <= limits.fights[1]
            : before + ahead.free + ahead.least >= limits.fights[0]),
      );
      if (!allowed.length) return false;
      let x = streamInt(next, allowed.reduce((s, k) => s + int(rules.weights[k]), 0));
      n.kind = allowed.find((k) => (x -= int(rules.weights[k])) < 0)!;
    }
    const own = isFight(n.kind!) ? 1 : 0;
    lo.set(n, before + own);
    hi.set(n, beforeMost + own);
  }

  for (const k of FREE) {
    if (drawn(k) >= limits.min(k)) continue;
    if (!usable.includes(k)) return false;
    for (const n of shuffled(next, nodes.filter((d) => !d.fixed && d.kind !== k))) {
      if (drawn(k) >= limits.min(k)) break;
      const was = n.kind as FreeKind;
      if (drawn(was) - 1 < limits.min(was) || !fits(n, k) || total(k) >= limits.max(k)) continue;
      n.kind = k;
      const [least, most] = fightRange(rows);
      if (least < limits.fights[0] || most > limits.fights[1]) n.kind = was;
    }
    if (drawn(k) < limits.min(k)) return false;
  }
  const [least, most] = fightRange(rows);
  return least >= limits.fights[0] && most <= limits.fights[1];
}

function assignDefs(rows: Draft[][], pools: Pools, played: readonly Id[], next: () => number): void {
  const onRoute = new Map<Draft, Map<Id, number>>();
  const onMap = new Map<Id, number>();
  for (const n of rows.flat()) {
    const used = new Map<Id, number>();
    for (const p of n.prev) for (const [id, count] of onRoute.get(p)!) used.set(id, Math.max(used.get(id) ?? 0, count));
    if (n.defId === undefined && n.kind && isFree(n.kind)) {
      const kind = n.kind;
      let pool = arr(pools?.[kind]).slice();
      const keepLeast = (score: (id: Id) => number): void => {
        const best = Math.min(...pool.map(score));
        pool = pool.filter((id) => score(id) === best);
      };
      if (pool.length) {
        keepLeast((id) => used.get(id) ?? 0);
        keepLeast((id) => onMap.get(id) ?? 0);
        if (kind === 'scene') keepLeast((id) => (played.includes(id) ? 1 : 0));
        n.defId = pool[streamInt(next, pool.length)]!;
      }
    }
    if (n.defId !== undefined) {
      used.set(n.defId, (used.get(n.defId) ?? 0) + 1);
      onMap.set(n.defId, (onMap.get(n.defId) ?? 0) + 1);
    }
    onRoute.set(n, used);
  }
}

function finish(rows: Draft[][], rules: RegionRules, fallback: boolean): ExpeditionMap {
  const nodes = rows.flat().map((n): MapNode => {
    const node: MapNode = { id: n.id, row: n.row, lane: n.lane, kind: n.kind!, next: n.next.map((x) => x.id) };
    if (n.defId !== undefined) node.defId = n.defId;
    const tags: string[] = [];
    const lane = rules.laneTags?.[n.lane];
    if (lane) tags.push(lane);
    if (n.pin?.together) tags.push('together');
    if (n.pin?.then) tags.push(`then:${n.pin.then.kind}:${n.pin.then.defId}`);
    if (tags.length) node.tags = tags;
    return node;
  });
  const map: ExpeditionMap = {
    genV: GEN_V, nodes, start: rows[0]!.map((n) => n.id), finale: rows[rows.length - 1]![0]!.id,
  };
  if (fallback) map.fallback = true;
  return map;
}

// ---- plans ----------------------------------------------------------------------------------------------------

/** Far Lines have no authored plan: the trailhead and the finale come from the region's pools. */
function farPlan(i: { seed: string; chapterId: Id; index: number; rules: RegionRules; rows?: 5 | 9 }, chapter: ChapterDef | undefined): ExpeditionPlan {
  const rows = i.rows ?? 9;
  const pools: Pools = {};
  for (const k of FREE) {
    const own = arr(i.rules.far?.[k]);
    const ids = own.length ? own : arr(chapter?.expeditions).flatMap((e) => arr(e.pools?.[k]));
    pools[k] = ids.filter((id, n) => ids.indexOf(id) === n);
  }
  const camps = arr(chapter?.expeditions).flatMap((e) => arr(e.pins)).filter((p) => p.kind === 'camp');
  const campId = i.rules.far?.campId ?? camps[0]?.defId;
  const pick = (k: FreeKind, n: number): Id | undefined => {
    const pool = pools[k]!;
    return pool[rollInt(i.seed, `map|${i.chapterId}:${i.index}:far|pick#${n}`, pool.length)];
  };
  const pins: PinDef[] = [];
  const add = (row: number, kind: NodeKind, defId: Id | undefined): void => {
    if (defId !== undefined) pins.push({ row, kind, defId });
  };
  add(0, 'scene', pick('scene', 0));
  add(rows === 9 ? 4 : 3, 'camp', campId);
  const knotty = pick('knotty', 1);
  add(rows - 1, knotty === undefined ? 'untangle' : 'knotty', knotty ?? pick('untangle', 1));
  return { index: i.index, kind: 'story', title: '', level: 1, rows, pins, pools };
}

function fromLayout(plan: ExpeditionPlan, rules: RegionRules, seed: string, name: string): Draft[][] {
  const fits = arr(rules.fallbacks).filter((l) => l.length === plan.rows);
  const layout = fits.length ? fits[rollInt(seed, name + '|fallback', fits.length)]! : BUILT_IN[plan.rows];
  const stocked = FREE.find((k) => arr(plan.pools?.[k]).length > 0);
  const pinned = fixedRows(plan, rules);
  const rows: Draft[][] = [];
  for (let r = 0; r < plan.rows; r++) {
    const row: Draft[] = [];
    for (const lane of [0, 1, 2] as const) {
      let kind = LETTERS[layout[r]?.[lane] ?? '.'];
      if (kind && isFree(kind) && stocked && !arr(plan.pools?.[kind]).length) kind = stocked;
      if (kind) row.push(draft(r, lane, undefined, kind));
    }
    rows.push(pinned.get(r) ?? (row.length ? row : [draft(r, 1, undefined, stocked ?? 'scene')]));
  }
  return rows;
}

/** Deals an expedition's map. A better Chart Table (`chartLevel`) shows more of it; it never deals differently. */
export function generateExpedition(
  i: {
    seed: string; chapterId: Id; index: number; kind: 'story' | 'far' | 'short';
    rules: RegionRules; chartLevel: number; rows?: 5 | 9; playedSceneIds?: Id[];
  },
  c: ContentIndex,
): ExpeditionMap {
  const chapter = c.get<ChapterDef>('chapter', i.chapterId);
  let plan: ExpeditionPlan;
  if (i.kind === 'far') plan = farPlan(i, chapter);
  else {
    const found = arr(chapter?.expeditions).find((e) => e.index === i.index);
    if (!found) throw new RangeError(`rpg-engine: no expedition ${i.index} in chapter "${i.chapterId}"`);
    plan = found;
    const made = plan.fixedMap === undefined ? undefined : c.get<ExpeditionMap & { id?: Id }>('map', plan.fixedMap);
    if (made) {
      const { id: _id, ...map } = clone(made);
      return map;
    }
  }
  const name = `map|${i.chapterId}:${i.index}:${i.kind}`;
  const played = arr(i.playedSceneIds);
  const camp = plan.rows === 9 ? 4 : 3;

  for (let t = 0; t < ATTEMPTS; t++) {
    const next = stream(i.seed, `${name}|a${t}`);
    const pinned = fixedRows(plan, i.rules);
    const rows: Draft[][] = [];
    for (let r = 0; r < plan.rows; r++) {
      const ready = pinned.get(r);
      if (ready) {
        rows.push(ready);
        continue;
      }
      const span = i.rules.nodesPerRow ?? [2, 3];
      const [min, max] = Array.isArray(span) ? span : r < camp ? span.early : span.late;
      const count = min + streamInt(next, max - min + 1);
      const lanes = count === 3 ? ([0, 1, 2] as const) : ([[0, 1], [1, 2], [0, 2]] as const)[streamInt(next, 3)]!;
      rows.push(lanes.map((lane) => draft(r, lane)));
    }
    linkRows(rows, next);
    if (!assignKinds(rows, plan, i.rules, next)) continue;
    assignDefs(rows, plan.pools, played, next);
    return finish(rows, i.rules, false);
  }

  const rows = fromLayout(plan, i.rules, i.seed, name);
  const next = stream(i.seed, `${name}|fallback`);
  linkRows(rows, next);
  assignDefs(rows, plan.pools, played, next);
  return finish(rows, i.rules, true);
}

// ---- checking a map -------------------------------------------------------------------------------------------

/** Problem codes for a map; an empty list means it is valid. */
export function validateMap(m: ExpeditionMap, rules?: RegionRules): string[] {
  const out: string[] = [];
  const add = (code: string): void => {
    if (!out.includes(code)) out.push(code);
  };
  const nodes = arr(m.nodes);
  const byId = new Map<string, MapNode>();
  for (const n of nodes) {
    if (byId.has(n.id)) add('duplicate-id');
    byId.set(n.id, n);
  }
  const starts = arr(m.start).filter((id) => byId.has(id));
  if (!starts.length || starts.length !== m.start.length) add('no-start');
  if (!byId.has(m.finale)) add('no-finale');

  const rowOf = (r: number): MapNode[] => nodes.filter((n) => n.row === r);
  for (const n of nodes) {
    const to = arr(n.next).map((id) => byId.get(id));
    if (n.id !== m.finale && !to.length) add('dead-end');
    for (const t of to) {
      if (!t) {
        add('dead-end');
        continue;
      }
      if (t.row !== n.row + 1) add('bad-link');
      else {
        const far = Math.abs(t.lane - n.lane);
        const nearerOn = rowOf(t.row).some((x) => Math.abs(x.lane - n.lane) < far);
        const nearerIn = rowOf(n.row).some((x) => Math.abs(x.lane - t.lane) < far);
        if (far > 1 && nearerOn && nearerIn) add('bad-link');
      }
      for (const other of rowOf(n.row)) {
        if (other.lane <= n.lane) continue;
        if (arr(other.next).some((id) => (byId.get(id)?.lane ?? 9) < t.lane)) add('crossing');
      }
    }
  }

  // Walk row by row: per node, the fewest fights and camps and the most fights on any route that reaches it.
  const seen = new Map<string, { lo: number; hi: number; camps: number }>();
  const ordered = nodes.slice().sort((a, b) => a.row - b.row || a.lane - b.lane);
  for (const n of ordered) {
    const before = ordered.filter((p) => p.row < n.row && arr(p.next).includes(n.id) && seen.has(p.id)).map((p) => seen.get(p.id)!);
    if (starts.includes(n.id)) before.push({ lo: 0, hi: 0, camps: 0 });
    if (!before.length) {
      add('unreachable');
      continue;
    }
    const own = isFight(n.kind) ? 1 : 0;
    seen.set(n.id, {
      lo: Math.min(...before.map((b) => b.lo)) + own,
      hi: Math.max(...before.map((b) => b.hi)) + own,
      camps: Math.min(...before.map((b) => b.camps)) + (n.kind === 'camp' ? 1 : 0),
    });
  }
  const end = seen.get(m.finale);
  if (end && end.camps < 1) add('camp-missed');

  const rowCount = Math.max(0, ...nodes.map((n) => n.row)) + 1;
  const limits = limitsOf(rules, rowCount);
  for (const n of nodes) {
    if (limits.noRepeat.includes(n.kind) && arr(n.next).some((id) => byId.get(id)?.kind === n.kind)) add('repeat');
    if (n.kind === 'knotty' && n.row < 3) add('early-knotty');
    if (n.defId === undefined) add('no-def');
  }
  if (end && end.lo < limits.fights[0]) add('too-few-fights');
  if (end && end.hi > limits.fights[1]) add('too-many-fights');
  for (const k of FREE) {
    const n = nodes.filter((x) => x.kind === k).length;
    if (n < limits.min(k) || n > limits.max(k)) add('quota');
  }
  return out;
}

/** The last row that can be read from `atRow`: level 1 reads two rows ahead, level 5 six. */
export function revealedRows(atRow: number, chartLevel: number): number {
  return int(atRow) + 1 + Math.max(0, int(chartLevel));
}
