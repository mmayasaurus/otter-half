// What a list of animation steps does to the pieces, and when (spec 4.8). Pure: no React, no timers.
import type { Comfort, Seat } from '@/kits/table-core-kit';
import { cellOf } from './geometry';
import type { BoardAnim, CellId, Geometry, Token } from './types';

export const DEFAULT_GAP_MS = 60;
export const REDUCED_GROUP_MS = 150;
export const FADE_MS = 150;

export const countOf = (t: Token | undefined): number => Math.max(0, Math.floor(t?.count ?? 0));
const otherSide = (s: Token['side']): Token['side'] => (s === 'neutral' ? s : s === 0 ? 1 : 0);

/** Index of the piece a step means: by id if given, else the first one on the cell. -1 when there is none. */
export function findToken(tokens: readonly Token[], id: string | undefined, cell: CellId | undefined): number {
  return id !== undefined ? tokens.findIndex((t) => t.id === id) : tokens.findIndex((t) => t.cell === cell);
}

function setPit(scene: Token[], cell: CellId, change: (count: number) => number): void {
  const i = scene.findIndex((t) => t.cell === cell);
  const old = scene[i];
  if (old) scene[i] = { ...old, count: change(countOf(old)) };
  else scene.push({ id: `pit${cell}`, cell, side: 'neutral', count: change(0) });
}

/** The scene with one pit's count changed; the pit is created if the View never sent it. */
export function changeCount(tokens: readonly Token[], cell: CellId, change: (count: number) => number): Token[] {
  const scene = [...tokens];
  setPit(scene, cell, change);
  return scene;
}

const withKind = (kind: string | undefined): Partial<Token> => (kind !== undefined ? { kind } : {});

/** Puts a piece on its cell as the newest one there; where pieces are stacked, that means on top. */
function land(scene: Token[], token: Token): void {
  const i = scene.findIndex((t) => t.id === token.id);
  if (i >= 0) scene.splice(i, 1);
  const pile = scene.flatMap((t) => (t.cell === token.cell && t.stack !== undefined ? [t.stack] : []));
  scene.push(token.stack === undefined && pile.length === 0 ? token : { ...token, stack: Math.max(-1, ...pile) + 1 });
}

/** Why a step cannot be played on this scene, or null when it can. */
export function stepProblem(tokens: readonly Token[], a: BoardAnim): string | null {
  switch (a.t) {
    case 'place':
      return a.side === undefined ? `place on cell ${a.cell} needs a side` : null;
    case 'remove': case 'flip': case 'promote': case 'pulse':
      return findToken(tokens, a.token, a.cell) < 0 ? `${a.t}: no piece ${a.token ?? `on cell ${a.cell}`}` : null;
    case 'move': case 'hop':
      return findToken(tokens, a.token, undefined) < 0 ? `${a.t}: no piece ${a.token}` : null;
    case 'drop':
      return findToken(tokens, a.token, undefined) < 0 && a.side === undefined ? `drop of a new piece ${a.token} needs a side` : null;
    default:
      return null;
  }
}

/** The scene after one step. A step that cannot be played changes nothing. */
export function applyAnim(tokens: readonly Token[], a: BoardAnim): Token[] {
  const scene = [...tokens];
  if (stepProblem(tokens, a)) return scene;
  switch (a.t) {
    case 'place':
      land(scene, { id: a.token ?? `tb-new-${a.cell}`, cell: a.cell, side: a.side as Seat, ...withKind(a.kind) });
      break;
    case 'remove':
      scene.splice(findToken(scene, a.token, a.cell), 1);
      break;
    case 'flip': {
      const i = findToken(scene, a.token, a.cell);
      const t = scene[i] as Token;
      scene[i] = { ...t, side: a.side ?? otherSide(t.side) };
      break;
    }
    case 'promote': {
      const i = findToken(scene, a.token, a.cell);
      const t = scene[i] as Token;
      scene[i] = a.kind !== undefined ? { ...t, kind: a.kind } : { ...t, crowned: true };
      break;
    }
    case 'move': case 'hop': case 'drop': {
      const old = scene.find((t) => t.id === a.token);
      land(scene, old ? { ...old, cell: a.to } : { id: a.token, cell: a.to, side: a.side as Seat, ...withKind(a.kind) });
      break;
    }
    case 'sow':
      setPit(scene, a.from, (n) => Math.max(0, n - a.path.length));
      for (const pit of a.path) setPit(scene, pit, (n) => n + 1);
      break;
    case 'scoop': {
      const sources = [...new Set(a.from)];
      const total = sources.reduce((sum, pit) => sum + countOf(scene.find((t) => t.cell === pit)), 0);
      for (const pit of sources) setPit(scene, pit, () => 0);
      setPit(scene, a.to, (n) => n + total);
      break;
    }
    case 'pulse': case 'line':
      break;
  }
  return scene;
}

// ---- time --------------------------------------------------------------------------------------------------

export const HOP_MS = 240;
export const SOW_LIFT_MS = 160;
export const DROP_BOUNCE_MS = 150;
export const LINE_BEAT_MS = 80;
export const LINE_DRAW_MS = 300;
export const PROMOTE_SWAP_MS = 100;
export const sowSeedMs = (seeds: number): number => (seeds > 0 ? Math.min(110, 1150 / seeds) : 0);

/** Path length in cells through the given stops; unknown cells are left out. */
export function pathCells(g: Geometry, stops: readonly CellId[]): number {
  const at = stops.map((id) => cellOf(g, id)).filter((c) => c !== undefined);
  let units = 0;
  for (let i = 1; i < at.length; i++) {
    const a = at[i - 1];
    const b = at[i];
    if (a && b) units += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return units / 100;
}

/** Height in units a dropped piece starts at: its old cell when it had one above, else 50 above the board. */
export function dropFrom(g: Geometry, a: Extract<BoardAnim, { t: 'move' | 'drop' | 'hop' }>, old: Token | undefined): number {
  const source = a.from ?? (old && old.cell !== a.to ? old.cell : undefined);
  const from = source !== undefined ? cellOf(g, source) : undefined;
  const to = cellOf(g, a.to);
  return from && to && from.y < to.y ? from.y : -50;
}

/** Fall time of a drop, without the bounce. */
export const fallMs = (g: Geometry, to: CellId, startY: number): number => {
  const k = Math.max(1, Math.round(((cellOf(g, to)?.y ?? 50) - startY) / 100));
  return Math.min(90 + 55 * k, 420);
};

function stepMs(scene: readonly Token[], a: BoardAnim, g: Geometry): number {
  if (stepProblem(scene, a)) return 0;
  switch (a.t) {
    case 'place': case 'remove':
      return 200;
    case 'move': {
      const from = a.from ?? scene.find((t) => t.id === a.token)?.cell ?? a.to;
      return Math.min(350, Math.max(210, 180 + 30 * pathCells(g, [from, ...(a.via ?? []), a.to])));
    }
    case 'hop':
      return HOP_MS * ((a.via?.length ?? 0) + 1);
    case 'drop':
      return fallMs(g, a.to, dropFrom(g, a, scene.find((t) => t.id === a.token))) + DROP_BOUNCE_MS;
    case 'flip':
      return 260;
    case 'promote':
      return 320;
    case 'pulse':
      return 420;
    case 'sow':
      return SOW_LIFT_MS + sowSeedMs(a.path.length) * a.path.length;
    case 'scoop':
      return 340;
    case 'line':
      return a.cells.length ? LINE_BEAT_MS * (a.cells.length - 1) + LINE_DRAW_MS : 0;
  }
}

export interface PlannedStep {
  anim: BoardAnim;
  /** The scene just before this step, in array order. */
  before: Token[];
  /** Id of the piece the step is about, resolved before anything starts. */
  token: string | null;
  problem: string | null;
  group: number;
  start: number;
  end: number;
}

/** Resolves every step in array order and lays the steps out in time, at 1×. */
export function planSteps(tokens: readonly Token[], anims: readonly BoardAnim[], g: Geometry, gapMs = DEFAULT_GAP_MS): { steps: PlannedStep[]; after: Token[] } {
  let scene = [...tokens];
  let group = -1;
  let groupStart = 0;
  let latest = 0;
  const steps = anims.map((anim): PlannedStep => {
    const delay = anim.delay ?? 0;
    const opens = !anim.with || group < 0;
    if (opens) {
      groupStart = group < 0 ? delay : latest + gapMs + delay;
      group += 1;
    }
    const start = opens ? groupStart : groupStart + delay;
    const end = start + stepMs(scene, anim, g);
    latest = Math.max(latest, end);
    const before = scene;
    const problem = stepProblem(scene, anim);
    const cell = 'cell' in anim ? anim.cell : undefined;
    const index = 'token' in anim && anim.token !== undefined ? findToken(scene, anim.token, undefined) : findToken(scene, undefined, cell);
    const token = anim.t === 'place' ? (anim.token ?? `tb-new-${anim.cell}`) : 'token' in anim && anim.token !== undefined ? anim.token : (scene[index]?.id ?? null);
    scene = applyAnim(scene, anim);
    return { anim, before, token, problem, group, start, end };
  });
  return { steps, after: scene };
}

/** Start and end of every step in ms at 1×. */
export function planTimeline(tokens: readonly Token[], a: BoardAnim[], g: Geometry, gapMs = DEFAULT_GAP_MS): { start: number; end: number }[] {
  return planSteps(tokens, a, g, gapMs).steps.map(({ start, end }) => ({ start, end }));
}

/** How long a run takes on this phone. */
export function animMs(tokens: readonly Token[], a: BoardAnim[], g: Geometry, speed: Comfort['speed'], reduced: boolean): number {
  if (speed === 'off' || a.length === 0) return 0;
  const { steps } = planSteps(tokens, a, g);
  const last = steps[steps.length - 1];
  const ms = reduced && last ? (last.group + 1) * REDUCED_GROUP_MS + last.group * DEFAULT_GAP_MS : Math.max(...steps.map((s) => s.end));
  return ms / speed;
}

/** Flips that spread outward from the piece just placed: nearer pieces turn first, equal distances together. */
export function rippleFlips(g: Geometry, origin: CellId, cells: CellId[], side: Seat): BoardAnim[] {
  const o = cellOf(g, origin);
  const distance = (id: CellId): number => {
    const c = cellOf(g, id);
    return o && c ? Math.round(Math.hypot(c.x - o.x, c.y - o.y)) : 0;
  };
  const ranks = [...new Set(cells.map(distance))].sort((a, b) => a - b);
  return cells
    .map((cell) => ({ cell, rank: ranks.indexOf(distance(cell)) }))
    .sort((a, b) => a.rank - b.rank || a.cell - b.cell)
    .map(({ cell, rank }) => ({ t: 'flip', cell, side, with: true, delay: 60 + 45 * rank }));
}

// ---- comparing scenes --------------------------------------------------------------------------------------

/** Equal content, whatever the array identity. */
export const sameTokens = (a: readonly Token[], b: readonly Token[]): boolean =>
  a === b || (a.length === b.length && a.every((t, i) => {
    const u = b[i] as Token;
    return t.id === u.id && t.cell === u.cell && t.side === u.side && t.kind === u.kind && countOf(t) === countOf(u)
      && Boolean(t.crowned) === Boolean(u.crowned) && (t.stack ?? 0) === (u.stack ?? 0);
  }));

/** Two tokens with the same key look alike and stand in the same place. */
export const lookKey = (t: Token, defaultKind: string): string => `${t.cell}|${t.side}|${t.kind ?? defaultKind}`;
