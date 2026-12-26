// The animator's engine: a queue of runs, one timeline of timers, and the scene the board draws meanwhile (spec 4.8).
// Timers decide what is true; element animations are decoration and may be missing.
import { sfx, type SfxName } from '@/core/fx';
import type { Comfort } from '@/kits/table-core-kit';
import { cellOf, flipPoint } from './geometry';
import { planJourney, type Journey } from './journey';
import {
  type Motion, type Point, appear, atSpeed, beats, fadeIn, fall, glide, glint, hops, settle, sowing, squash, swell, unsquash, vanish,
} from './motion';
import {
  DEFAULT_GAP_MS, DROP_BOUNCE_MS, HOP_MS, LINE_BEAT_MS, PROMOTE_SWAP_MS, REDUCED_GROUP_MS, SOW_LIFT_MS, type PlannedStep,
  applyAnim, changeCount, countOf, dropFrom, fallMs, lookKey, planSteps, sowSeedMs,
} from './scene';
import type { BoardAnim, BoardAnimator, CellId, Geometry, PawLook, RunOptions, Stroke, Token } from './types';
import { warn } from './warn';

const HOLD_MS = 4000;
/** A run started this soon after the last one carries on from its last frame. */
const CHAIN_MS = 34;
const MAX_FLIP_SOUNDS = 8;
/** Longest time a stack takes to close up or make room. */
const SHIFT_MS = 210;

/** Something that travels but is not a piece: a pebble in the air, a heap, a paw. */
export interface Extra {
  id: string;
  kind: 'pebble' | 'heap' | 'paw';
  x: number;
  y: number;
  motion: Motion | null;
  /** How long it stays, ms. */
  ms: number;
  count?: number;
  cell?: CellId;
  paw?: PawLook;
}
export interface SceneStroke extends Stroke { id: string; drawMs: number }

export interface Scene {
  running: boolean;
  tokens: readonly Token[];
  motions: ReadonlyMap<string, Motion>;
  /** Pieces on their way: drawn above the others, and not counted by a stack until they land. */
  flying: ReadonlySet<string>;
  /** Where stacked pieces are drawn while their stacks are changing. */
  pins: ReadonlyMap<string, Point>;
  /** Pits whose heap is in the air: drawn empty, numeral unchanged. */
  lifted: readonly CellId[];
  strokes: readonly SceneStroke[];
  extras: readonly Extra[];
  /** Cells to outline while a reduced-motion group fades in. */
  flash: readonly CellId[];
}

/** What the controller needs to know about its board, always up to date. */
export interface BoardHost {
  tokens(): readonly Token[];
  geometry(): Geometry;
  flip(): boolean;
  defaultKind(): string;
}

interface Job { anims: BoardAnim[]; options: RunOptions; resolve(): void }
interface Current { job: Job; after: Token[]; lines: Stroke[]; timers: ReturnType<typeof setTimeout>[]; frame?: number }
type Cue = { at: number; act: () => void };
const STILL = { motions: new Map<string, Motion>(), flying: new Set<string>(), pins: new Map<string, Point>(), lifted: [], extras: [], flash: [] } as const;

const uniqueIds = (tokens: readonly Token[]): Token[] => {
  const seen = new Set<string>();
  return tokens.filter((t) => !seen.has(t.id) && seen.add(t.id));
};

export class AnimatorController {
  speed: Comfort['speed'] = 1;
  reduced = false;

  private scene: Scene | null = null;
  private host: BoardHost | null = null;
  private queue: Job[] = [];
  private current: Current | null = null;
  private hold: ReturnType<typeof setTimeout> | undefined;
  private chain: ReturnType<typeof setTimeout> | undefined;
  private until: unknown;
  private untilKnown = false;
  /** Every position this chain of runs has shown, and whether the View has since moved on to another one. */
  private known: (readonly Token[])[] = [];
  private strayed = false;
  private serial = 0;
  private listeners = new Set<() => void>();

  readonly subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };
  readonly getScene = (): Scene | null => this.scene;
  readonly isBusy = (): boolean => this.current !== null;

  private set(next: Scene | null): void {
    this.scene = next;
    for (const cb of [...this.listeners]) cb();
  }
  private patch(p: Partial<Scene>): void {
    if (this.scene) this.set({ ...this.scene, ...p });
  }

  // ---- the board's side ------------------------------------------------------------------------------------

  connect(host: BoardHost): () => void {
    if (this.host && this.host !== host) warn('one animator serves one board; the newer board takes over');
    this.host = host;
    return () => {
      if (this.host !== host) return;
      this.release();
      this.host = null;
    };
  }

  /**
   * The View handed the board different pieces. During a run that is expected and changes nothing, but if they are not a
   * position the run passes through, the board goes to them as soon as the run ends.
   */
  tokensChanged(): void {
    const { host } = this;
    if (!this.current || !host) return this.release();
    const next = host.tokens();
    this.strayed = !this.known.some((k) => looksLike(k, next, host.defaultKind()));
  }

  // ---- the View's side -------------------------------------------------------------------------------------

  setUntil(until: unknown): void {
    const changed = this.untilKnown && !Object.is(until, this.until);
    this.until = until;
    this.untilKnown = true;
    if (changed) this.release();
  }

  run(anims: BoardAnim[], options: RunOptions = {}): Promise<void> {
    return new Promise((resolve) => {
      this.queue.push({ anims: Array.isArray(anims) ? anims : [], options, resolve });
      if (!this.current) this.next(false);
    });
  }

  /** Finishes everything queued: no motion, no more sounds, the final scene on the board. */
  skip(): void {
    const { current, scene } = this;
    if (!current) return;
    this.stopTimers(current);
    const jobs = [current.job, ...this.queue];
    let tokens = current.after;
    const lines = [...current.lines];
    for (const job of this.queue) {
      tokens = this.plan(tokens, job).after;
      lines.push(...linesOf(job.anims));
    }
    this.queue = [];
    this.current = null;
    if (scene) this.rest(tokens, lines);
    for (const job of jobs) job.resolve();
  }

  release(): void {
    this.skip();
    clearTimeout(this.hold);
    clearTimeout(this.chain);
    this.chain = undefined;
    if (this.scene) this.set(null);
  }

  // ---- running ---------------------------------------------------------------------------------------------

  private stopTimers(c: Current): void {
    c.timers.forEach(clearTimeout);
    if (c.frame !== undefined && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(c.frame);
  }

  private plan(tokens: readonly Token[], job: Job): { steps: PlannedStep[]; after: Token[] } {
    if (!this.host) return { steps: [], after: [...tokens] };
    try {
      return planSteps(tokens, job.anims, this.host.geometry(), job.options.gapMs ?? DEFAULT_GAP_MS);
    } catch (err) {
      console.error('[table-board-kit] these animation steps could not be read', err);
      return { steps: [], after: [...tokens] };
    }
  }

  /** Resolves queued runs that have nothing to show, and tells whether a real one is waiting. */
  private waiting(): boolean {
    while (this.queue[0] && (!this.host || this.queue[0].anims.length === 0)) this.queue.shift()?.resolve();
    return this.queue.length > 0;
  }

  private next(carryOn: boolean): void {
    if (!this.waiting()) return;
    const host = this.host as BoardHost;
    const job = this.queue.shift() as Job;
    const chained = this.scene !== null && (carryOn || this.chain !== undefined);
    clearTimeout(this.hold);
    clearTimeout(this.chain);
    this.chain = undefined;
    const tokens = chained ? [...(this.scene as Scene).tokens] : uniqueIds(host.tokens());
    const { steps, after } = this.plan(tokens, job);
    for (const s of steps) if (s.problem) warn(`step skipped: ${s.problem}`);
    const current: Current = { job, after, lines: linesOf(job.anims), timers: [] };
    this.current = current;
    if (!chained) [this.known, this.strayed] = [[tokens], false];
    this.known.push(after);
    this.scene = { ...STILL, running: true, tokens, strokes: chained ? (this.scene as Scene).strokes : [] };

    if (this.speed === 'off') {
      this.sound(job.anims[0] as BoardAnim, job.options, 'place');
      this.set({ ...this.scene, tokens: after, strokes: [...this.scene.strokes, ...strokesOf(current.lines, () => this.id('line'))] });
      let done = false;
      const finish = (): void => {
        if (!done && this.current === current) this.finish(current);
        done = true;
      };
      if (typeof requestAnimationFrame === 'function') current.frame = requestAnimationFrame(finish);
      current.timers.push(setTimeout(finish, 100)); // a hidden page gets no animation frames
      return;
    }

    const speed = this.speed;
    let cues: Cue[];
    let end: number;
    try {
      [cues, end] = this.reduced ? this.fadeCues(steps, job.options) : this.motionCues(steps, job.options, speed);
    } catch (err) {
      console.error('[table-board-kit] could not animate these steps', err);
      [cues, end] = [[], 0];
    }
    const times = [...new Set(cues.map((c) => c.at))].sort((a, b) => a - b);
    for (const at of times) {
      const due = cues.filter((c) => c.at === at);
      const act = (): void => {
        for (const c of due) c.act();
      };
      if (at <= 0) act();
      else current.timers.push(setTimeout(act, at / speed));
    }
    this.set(this.scene);
    current.timers.push(setTimeout(() => this.finish(current), end / speed));
  }

  private finish(c: Current): void {
    if (this.current !== c) return;
    this.stopTimers(c);
    this.current = null;
    if (this.waiting()) {
      this.scene = this.restScene(c.after, c.lines);
      this.next(true);
    } else {
      this.rest(c.after, c.lines);
    }
    c.job.resolve();
  }

  private restScene(tokens: readonly Token[], lines: readonly Stroke[]): Scene {
    const old = this.scene?.strokes ?? [];
    const kept = lines.map((l) => old.find((s) => s.cells === l.cells) ?? { ...l, id: this.id('line'), drawMs: 0 });
    return { ...STILL, running: false, tokens, strokes: [...old.filter((s) => !kept.includes(s)), ...kept] };
  }

  /** Holds the last frame until the View catches up, unless the View is already somewhere else. */
  private rest(tokens: readonly Token[], lines: readonly Stroke[]): void {
    if (this.strayed) return this.set(null);
    const scene = this.restScene(tokens, lines);
    const kind = this.host?.defaultKind() ?? 'disc';
    if (this.host && scene.strokes.length === 0 && looksLike(tokens, this.host.tokens(), kind)) return this.set(null);
    clearTimeout(this.chain);
    clearTimeout(this.hold);
    this.chain = setTimeout(() => (this.chain = undefined), CHAIN_MS);
    this.hold = setTimeout(() => this.release(), HOLD_MS);
    this.set(scene);
  }

  // ---- cues ------------------------------------------------------------------------------------------------

  private id(kind: string): string {
    this.serial += 1;
    return `${kind}-${this.serial}`;
  }

  private sound(a: BoardAnim, o: RunOptions, name: SfxName, volume = 1, pitch = 1): void {
    if (a.sfx === false) return;
    const v = a.sfx?.volume ?? volume;
    sfx.play(a.sfx?.name ?? name, { volume: o.quiet ? v * 0.6 : v, pitch: a.sfx?.pitch ?? pitch });
  }

  private apply(s: PlannedStep, tokens: readonly Token[]): Token[] {
    const a = s.anim;
    return applyAnim(tokens, 'cell' in a && s.token !== null ? { ...a, token: s.token } : a);
  }

  /** Reduced motion: each group is one cross-fade to its result. Nothing travels. */
  private fadeCues(steps: PlannedStep[], o: RunOptions): [Cue[], number] {
    const gap = o.gapMs ?? DEFAULT_GAP_MS;
    const groups = steps.length ? (steps[steps.length - 1] as PlannedStep).group + 1 : 0;
    const speed = this.speed === 'off' ? 1 : this.speed;
    const cues = Array.from({ length: groups }, (_, g): Cue => ({
      at: g * (REDUCED_GROUP_MS + gap),
      act: () => {
        const scene = this.scene as Scene;
        const mine = steps.filter((s) => s.group === g && !s.problem);
        const tokens = mine.reduce<readonly Token[]>((acc, s) => this.apply(s, acc), scene.tokens);
        const old = new Map(scene.tokens.map((t) => [t.id, t]));
        const changed = tokens.filter((t) => !sameLook(old.get(t.id), t));
        const gone = scene.tokens.filter((t) => !tokens.some((u) => u.id === t.id));
        const lines = linesOf(mine.map((s) => s.anim));
        this.scene = {
          ...scene, tokens, motions: new Map(changed.map((t) => [t.id, atSpeed(fadeIn(REDUCED_GROUP_MS), speed)])),
          strokes: [...scene.strokes, ...strokesOf(lines, () => this.id('line'))],
          flash: [...new Set([...changed, ...gone].map((t) => t.cell))],
        };
        this.set(this.scene);
        const lead = mine[0];
        if (lead) this.leadSound(lead.anim, o);
      },
    }));
    return [cues, groups ? groups * REDUCED_GROUP_MS + (groups - 1) * gap : 0];
  }

  private leadSound(a: BoardAnim, o: RunOptions): void {
    switch (a.t) {
      case 'flip': return this.sound(a, o, 'flip', 0.5);
      case 'remove': return this.sound(a, o, 'pop', 0.5, 0.9);
      case 'promote': return this.sound(a, o, 'levelup', 0.4);
      case 'sow': return this.sound(a, o, 'tick', 0.5);
      case 'scoop': return this.sound(a, o, 'splash', 0.5);
      case 'line': return this.sound(a, o, 'match', 0.5);
      case 'pulse': return undefined;
      default: return this.sound(a, o, 'place');
    }
  }

  private motionCues(steps: PlannedStep[], o: RunOptions, speed: number): [Cue[], number] {
    const host = this.host as BoardHost;
    const g = host.geometry();
    const flip = host.flip();
    const point = (id: CellId): Point | null => {
      const c = cellOf(g, id);
      return c ? flipPoint(g, c.x, c.y, flip) : null;
    };
    const points = (ids: CellId[]): Point[] => ids.map(point).filter((p) => p !== null);
    const cues: Cue[] = [];
    const cue = (at: number, act: () => void): void => void cues.push({ at, act });
    const move = (s: PlannedStep, motion: Motion | null): void => {
      const scene = this.scene as Scene;
      const motions = new Map(scene.motions);
      if (s.token !== null && motion) motions.set(s.token, atSpeed(motion, speed));
      this.set({ ...scene, motions });
    };
    /** A piece sets off for `spot`, and is in the air until the step ends. */
    const depart = (s: PlannedStep, spot: Point | undefined): void => {
      const { token } = s;
      if (token === null) return;
      cue(s.start, () => {
        const scene = this.scene as Scene;
        this.scene = { ...scene, flying: new Set([...scene.flying, token]), ...(spot ? { pins: new Map([...scene.pins, [token, spot]]) } : {}) };
      });
      cue(s.end, () => this.patch({ flying: new Set([...(this.scene as Scene).flying].filter((id) => id !== token)) }));
    };
    const change = (s: PlannedStep, motion: Motion | null): void => {
      this.scene = { ...(this.scene as Scene), tokens: this.apply(s, (this.scene as Scene).tokens) };
      move(s, motion);
    };
    const extra = (s: PlannedStep, e: Omit<Extra, 'id' | 'ms'>): void => {
      const item: Extra = { ...e, id: this.id(e.kind), motion: e.motion && atSpeed(e.motion, speed), ms: (s.end - s.start) / speed };
      cue(s.start, () => this.patch({ extras: [...(this.scene as Scene).extras, item] }));
      cue(s.end, () => this.patch({ extras: (this.scene as Scene).extras.filter((x) => x.id !== item.id) }));
    };
    const paw = (s: PlannedStep, at: Point | null | undefined, motion: Motion | null): void => {
      if (o.paw && at && !s.anim.with) extra(s, { kind: 'paw', x: at[0], y: at[1], motion, paw: o.paw });
    };
    let flips = 0;
    let trip: Journey | undefined;

    for (const [i, s] of steps.entries()) {
      if (!trip || s.group !== steps[i - 1]?.group) {
        const mates = steps.filter((x) => x.group === s.group);
        const { pins, shifts } = (trip = planJourney(g, flip, mates));
        const end = mates.reduce((m, x) => Math.max(m, x.end), 0);
        if (pins.size) {
          const ms = Math.min(SHIFT_MS, end - s.start);
          const moving = [...shifts].map(([id, path]) => [id, atSpeed(glide(path, ms, 0), speed)] as const);
          cue(s.start, () => this.patch({ pins, motions: new Map([...(this.scene as Scene).motions, ...moving]) }));
        }
        cue(end, () => {
          if (this.scene?.pins.size) this.patch({ pins: STILL.pins });
        });
      }
      if (s.problem) continue;
      const a = s.anim;
      const ms = s.end - s.start;
      switch (a.t) {
        case 'place':
          paw(s, trip.rest(s.token) ?? point(a.cell), null);
          cue(s.start, () => { change(s, appear(ms)); this.sound(a, o, 'place'); });
          break;
        case 'remove':
          cue(s.start, () => { move(s, vanish(ms)); this.sound(a, o, 'pop', 0.5, 0.9); });
          cue(s.end, () => change(s, null));
          break;
        case 'flip': {
          const i = flips++;
          cue(s.start, () => move(s, squash(ms / 2)));
          cue(s.start + ms / 2, () => {
            change(s, unsquash(ms / 2));
            if (i < MAX_FLIP_SOUNDS) this.sound(a, o, 'flip', 0.5, 1 + 0.03 * i);
          });
          break;
        }
        case 'promote':
          cue(s.start, () => { move(s, swell()); this.sound(a, o, 'levelup', 0.4); });
          cue(s.start + PROMOTE_SWAP_MS, () => change(s, settle(ms - PROMOTE_SWAP_MS)));
          break;
        case 'pulse':
          cue(s.start, () => move(s, beats(ms)));
          break;
        case 'move': case 'hop': {
          const path = trip.path(s, a);
          depart(s, path[path.length - 1]);
          const motion = path.length < 2 ? null : a.t === 'move' ? glide(path, ms) : hops(path);
          paw(s, path[path.length - 1], motion);
          if (a.t === 'move') {
            cue(s.start, () => { change(s, motion); this.sound(a, o, 'slide', 0.5); });
            cue(s.end, () => this.sound(a, o, 'place', 0.6));
          } else {
            cue(s.start, () => change(s, motion));
            for (let i = 0; i <= (a.via?.length ?? 0); i++) cue(s.start + HOP_MS * (i + 1), () => this.sound(a, o, 'place', 1, 1 + 0.06 * i));
          }
          break;
        }
        case 'drop': {
          const to = cellOf(g, a.to);
          const at = point(a.to);
          const top = dropFrom(g, a, s.before.find((t) => t.id === a.token));
          const time = fallMs(g, a.to, top);
          const spot = trip.path(s, a).pop();
          depart(s, spot);
          cue(s.start, () => change(s, to ? fall(to.y - top + (spot && at ? spot[1] - at[1] : 0), time) : null));
          cue(s.end - DROP_BOUNCE_MS, () => this.sound(a, o, 'place'));
          break;
        }
        case 'sow': {
          const each = sowSeedMs(a.path.length);
          cue(s.start, () => this.patch({ tokens: changeCount((this.scene as Scene).tokens, a.from, (n) => Math.max(0, n - a.path.length)) }));
          const path = points([a.from, ...a.path]);
          const rest = path[path.length - 1];
          if (rest && path.length > 1) {
            const motion = sowing(path, SOW_LIFT_MS, each);
            extra(s, { kind: 'pebble', x: rest[0], y: rest[1], motion });
            paw(s, rest, motion);
          }
          a.path.forEach((pit, i) => cue(s.start + SOW_LIFT_MS + each * (i + 1), () => {
            this.patch({ tokens: changeCount((this.scene as Scene).tokens, pit, (n) => n + 1) });
            this.sound(a, o, 'tick', 0.5, 0.9 + 0.03 * Math.min(i, 12));
          }));
          break;
        }
        case 'scoop': {
          const rest = point(a.to);
          const sources = [...new Set(a.from)];
          let first = true;
          for (const pit of sources) {
            const at = point(pit);
            const count = countOf(firstOn(s.before, pit));
            if (!rest || !at || !count || pit === a.to) continue;
            const motion = glide([at, rest], ms, 0.12);
            extra(s, { kind: 'heap', x: rest[0], y: rest[1], motion, count, cell: pit });
            if (first) paw(s, rest, motion);
            first = false;
          }
          cue(s.start, () => this.patch({ lifted: [...(this.scene as Scene).lifted, ...sources] }));
          cue(s.end, () => {
            this.scene = { ...(this.scene as Scene), lifted: (this.scene as Scene).lifted.filter((c) => !sources.includes(c)) };
            change(s, null);
            this.sound(a, o, 'splash', 0.5);
          });
          break;
        }
        case 'line': {
          if (!a.cells.length) break;
          a.cells.forEach((cell, i) => {
            const token = firstOn(s.before, cell)?.id ?? null;
            cue(s.start + LINE_BEAT_MS * i, () => move({ ...s, token }, glint(ms - LINE_BEAT_MS * (a.cells.length - 1))));
          });
          cue(s.start + LINE_BEAT_MS * (a.cells.length - 1), () => {
            const drawMs = (ms - LINE_BEAT_MS * (a.cells.length - 1)) / speed;
            this.patch({ strokes: [...(this.scene as Scene).strokes, { cells: a.cells, side: a.side, id: this.id('line'), drawMs }] });
            this.sound(a, o, 'match', 0.5);
          });
          break;
        }
      }
    }
    return [cues, steps.reduce((m, s) => Math.max(m, s.end), 0)];
  }
}

const firstOn = (tokens: readonly Token[], cell: CellId): Token | undefined => tokens.find((t) => t.cell === cell);
const linesOf = (anims: readonly BoardAnim[]): Stroke[] => anims.filter((a) => a.t === 'line').map(({ cells, side }) => ({ cells, side }));
const strokesOf = (lines: readonly Stroke[], id: () => string): SceneStroke[] => lines.map((l) => ({ ...l, id: id(), drawMs: 0 }));
const sameLook = (a: Token | undefined, b: Token): boolean =>
  a !== undefined && a.cell === b.cell && a.side === b.side && a.kind === b.kind && countOf(a) === countOf(b) && Boolean(a.crowned) === Boolean(b.crowned);

const portrait = (t: Token, kind: string): string => `${lookKey(t, kind)}|${countOf(t)}|${t.crowned ? 1 : 0}`;
/** Do two sets of pieces draw the same picture, whatever their ids? */
export function looksLike(a: readonly Token[], b: readonly Token[], kind: string): boolean {
  if (a.length !== b.length) return false;
  const left = a.map((t) => portrait(t, kind)).sort();
  const right = b.map((t) => portrait(t, kind)).sort();
  return left.every((k, i) => k === right[i]);
}

// ---- from the public object to its engine ------------------------------------------------------------------

const engines = new WeakMap<BoardAnimator, AnimatorController>();
export const bind = (face: BoardAnimator, c: AnimatorController): BoardAnimator => {
  engines.set(face, c);
  return face;
};
export const controllerOf = (a: BoardAnimator | undefined): AnimatorController | null => (a && engines.get(a)) ?? null;
