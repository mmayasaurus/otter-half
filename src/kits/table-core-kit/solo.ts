// Practice against the Tide (spec 4.12): one private document per member and slot, playable with no connection.
// The store owns the bot pump, undo by replay, and what a finished practice game is worth. No React.
import { catalogEntry, payFor } from './catalog';
import { COMFORT, comfortOf } from './comfort';
import { LEDGER, MESSAGES, TIDE_NAME } from './copy';
import { NAME_MAX, assertStep, pickFirstSeat, soloColl } from './machine';
import type { AnyTableGame } from './machine';
import { DEV, stablePlayers } from './matches';
import type { Doc, TablePort } from './port';
import { maskEvents } from './seal';
import { newSeed, seedWords } from './seed';
import { FORCED_DELAY_MS, playFailure } from './session';
import type { AnySession } from './session';
import { encodeMove } from './testing';
import { buildTrail, samePosition, trailEnd, trailRecords, trailStateAt, viewOf } from './trail';
import type { Trail, TrailMove } from './trail';
import { IllegalMoveError, TableError, otherSeat } from './types';
import type {
  BotChooser, MemberId, ModuleId, NewMatchOptions, Outcome, PlayResult, Seat, SeatInfo, SessionOptions, SoloDayDoc, SoloDoc, SoloSession, TableEvent,
  TableNotice, TurnRecord,
} from './types';

export const SOLO_DAY = 'table-core-kit.solo-day';
/** Practice games a day that pay a Shell. */
export const SOLO_SHELLS_A_DAY = 5;
export const BOT_DELAY_MS = 350;
const SLOT = /^[a-z0-9-]{1,12}$/;

export type SoloOptions = SessionOptions<any, any, any> & { bot: BotChooser<any, any> };
export type AnySoloSession = SoloSession<any, any, any>;

/** A Shell for the first few finished practice games of a day, counted on a private page of the member's own. */
export async function payPractice(port: TablePort, game: ModuleId, me: MemberId): Promise<void> {
  await port.load(SOLO_DAY);
  const today = port.today();
  const stored = port.get<SoloDayDoc>(SOLO_DAY, me)?.data;
  const n = stored?.day === today ? stored.n : 0;
  if (n >= SOLO_SHELLS_A_DAY) return;
  await port.set(SOLO_DAY, me, { day: today, n: n + 1 } satisfies SoloDayDoc, { private: true });
  await port.grant({ feature: game, reason: LEDGER.practice, key: `table:solo:${me}:${today}:${n + 1}`, shells: 1, xp: 0 });
}

export const isSoloDoc = (x: unknown): x is SoloDoc => {
  const d = x as Partial<SoloDoc> | null;
  return typeof d === 'object' && d !== null && typeof d.v === 'number' && typeof d.seed === 'string' && Array.isArray(d.moves) && 'game' in d;
};

export class SoloStore {
  private readonly coll: string;
  private listeners = new Set<() => void>();
  private snapshot: AnySoloSession | null = null;
  private mounts = 0;
  private cleanups: (() => void)[] = [];
  private loaded = false;
  private comfortReady = false;
  /** Any restart, undo or unmount moves this on; a late answer from the bot is then ignored. */
  private epoch = 0;
  private pumping = false;
  private justPlayed: AnySession['justPlayed'] = null;
  private notice: TableNotice | null = null;
  private forcedTimer: ReturnType<typeof setTimeout> | null = null;
  private forcedDone = '';
  private serial = 0;
  private trail: { seed: string; trail: Trail } | null = null;
  private work: Promise<void> = Promise.resolve();
  private readonly actions;

  constructor(
    readonly port: TablePort,
    readonly game: AnyTableGame,
    readonly slot: string,
    private opts: SoloOptions,
  ) {
    if (!SLOT.test(slot)) throw new Error(`[table] solo slot "${slot}" must be 1 to 12 characters of a-z, 0-9 and "-"`);
    this.coll = soloColl(game.id);
    const unavailable = (): Promise<never> => Promise.reject(new TableError('unavailable', MESSAGES.unavailable));
    this.actions = {
      markSeen: () => this.acknowledge(),
      play: (m: unknown) => this.play(m),
      undo: () => this.undo(),
      askTakeback: unavailable, answerTakeback: unavailable, offerDraw: unavailable, answerDraw: unavailable,
      shelve: unavailable, unshelve: unavailable, react: unavailable,
      resign: () => this.resign(),
      history: () => Promise.resolve(this.history()),
      stateAt: (n: number) => Promise.resolve(this.stateAt(n)),
      describe: (e: TableEvent) => this.game.describe(e, this.names()),
      sendGhost: () => undefined,
      dismissNotice: () => {
        this.notice = null;
        this.emit();
      },
      restart: (o: NewMatchOptions<unknown>) => this.restart(o),
      rematch: (o?: Partial<NewMatchOptions<unknown>>) => this.rematch(o),
    };
  }

  setOptions(opts: SoloOptions): void {
    this.opts = opts;
  }

  subscribe = (cb: () => void): (() => void) => {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  };

  getSnapshot = (): AnySoloSession => (this.snapshot ??= this.build());

  private emit(): void {
    this.snapshot = null;
    this.schedule();
    for (const cb of [...this.listeners]) cb();
  }

  /** Resolves when queued writes and payouts are done. For tests. */
  async idle(): Promise<void> {
    let seen: Promise<void> | null = null;
    while (seen !== this.work) {
      seen = this.work;
      await seen;
    }
  }

  private enqueue(what: string, run: () => Promise<unknown>): void {
    this.work = this.work.then(run).then(
      () => undefined,
      (err: unknown) => console.error(`[table] ${what} failed`, err),
    );
  }

  mount(): () => void {
    if (this.mounts++ === 0) this.start();
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      if (--this.mounts === 0) this.stop();
    };
  }

  private start(): void {
    const { port } = this;
    this.cleanups = [
      port.subscribe(this.coll, () => this.emit()),
      port.subscribe(COMFORT, () => this.emit()),
      port.subscribeEnv(() => this.emit()),
    ];
    const ready = (coll: string): Promise<unknown> =>
      port.load(coll).catch((err: unknown) => console.error('[table] could not load', coll, err));
    void ready(this.coll).then(() => {
      this.loaded = true;
      this.emit();
    });
    void ready(COMFORT).then(() => {
      this.comfortReady = true;
      this.emit();
    });
    void ready(SOLO_DAY);
    this.emit();
  }

  private stop(): void {
    this.epoch += 1;
    this.pumping = false;
    for (const off of this.cleanups) off();
    this.cleanups = [];
    if (this.forcedTimer) clearTimeout(this.forcedTimer);
    this.forcedTimer = null;
  }

  // ---- reading -----------------------------------------------------------------------------------------------

  private id(): string | null {
    const me = this.port.me()?.id;
    return me ? `${me}.${this.slot}` : null;
  }

  private doc(): SoloDoc | null {
    const id = this.id();
    const doc: Doc<unknown> | undefined = id ? this.port.get(this.coll, id) : undefined;
    // an older rules version is simply gone: practice is never worth an error screen
    return doc && isSoloDoc(doc.data) && doc.data.v === this.game.version ? doc.data : null;
  }

  private moves(d: SoloDoc): TrailMove[] {
    const me = this.port.me()?.id ?? '';
    return d.moves.map((text, i) => {
      const seat: Seat = text[0] === '1' ? 1 : 0;
      return { n: i + 1, seat, by: seat === d.mySeat ? me : 'tide', code: text.slice(2), at: d.updatedAt, ...(text[1] === '!' ? { auto: true } : {}) };
    });
  }

  private trailOf(d: SoloDoc): Trail {
    const known = this.trail?.seed === d.seed ? this.trail.trail : undefined;
    const trail = buildTrail(this.game, { rules: d.rules, seed: d.seed, firstSeat: d.firstSeat, headStart: d.headStart }, this.moves(d), known);
    this.trail = { seed: d.seed, trail };
    return trail;
  }

  private names(): [string, string] {
    const [a, b] = this.getSnapshot().seats;
    return [a.name, b.name];
  }

  private seats(mySeat: Seat): [SeatInfo, SeatInfo] {
    const m = this.port.me();
    const mine: SeatInfo = { seat: mySeat, who: m?.id ?? '', name: m?.name ?? 'You', color: m?.color ?? 'var(--color-primary)', otter: m?.otter ?? null, isMe: true };
    const tide: SeatInfo = { seat: otherSeat(mySeat), who: 'tide', name: TIDE_NAME, color: 'var(--color-primary)', otter: null, isMe: false };
    return mySeat === 0 ? [mine, tide] : [tide, mine];
  }

  /** The seat this member has in every partner match, so practice looks the same. */
  private stableSeat(): Seat {
    const me = this.port.me();
    const partner = this.port.partner();
    return me && partner && stablePlayers(me, partner)[1] === me.id ? 1 : 0;
  }

  private outcomeOf(d: SoloDoc): Outcome | null {
    return d.calledOff ? null : (d.over ?? null);
  }

  private build(): AnySoloSession {
    const d = this.doc();
    const id = this.id();
    const { actions } = this;
    const base = {
      ...actions,
      matchId: `solo:${this.slot}`, game: this.game.id, mode: 'solo' as const, rules: undefined as unknown, tags: {} as Record<string, string>,
      seats: this.seats(d?.mySeat ?? this.stableSeat()), me: d?.mySeat ?? this.stableSeat(), view: undefined as never, toMove: null,
      myTurn: false, legal: [] as unknown[], commitNo: 0, outcome: null, calledOff: false, online: this.port.online(), busy: false,
      catchUp: null, justPlayed: this.justPlayed, canUndo: 'no' as const, takebacks: [0, 0] as [number, number], asking: null, canOfferDraw: false, partnerHere: false, ghost: null,
      notice: this.notice, fair: { words: [] as string[], verify: () => Promise.resolve(this.verify()) }, empty: false,
    } satisfies Partial<AnySoloSession>;
    if (!d || !id) return { ...base, phase: this.loaded && id ? 'missing' : 'loading', empty: this.loaded && id !== null };
    const over = Boolean(d.over) || d.calledOff === true;
    const info = {
      rules: d.rules, rulesName: d.rulesName, presetId: d.presetId, headStart: d.headStart, botLevel: d.botLevel, commitNo: d.moves.length,
      empty: over && d.ack === true,
    };
    try {
      const toMove = over ? null : this.game.toMove(d.game);
      const myTurn = !over && (toMove === d.mySeat || toMove === 'both');
      const scores = this.game.scores?.(d.game);
      return {
        ...base, ...info, phase: over ? 'over' : 'active', view: viewOf(this.game, d.game, d.mySeat) as never, toMove, myTurn,
        legal: myTurn ? this.game.legalMoves(d.game, d.mySeat) : [],
        ...(scores ? { scores } : {}),
        outcome: this.outcomeOf(d), calledOff: d.calledOff === true, canUndo: over || this.undoLength(d) === null ? 'no' : 'free',
        fair: { words: seedWords(d.seed), verify: base.fair.verify, ...(over ? { finalState: d.game } : {}) },
      };
    } catch (err) {
      console.error(`[table] ${this.game.id}: the rules failed on a practice game`, err);
      return { ...base, ...info, phase: 'error', errorKind: 'engine' };
    }
  }

  // ---- writing -----------------------------------------------------------------------------------------------

  private store(d: SoloDoc): void {
    const id = this.id();
    if (!id) return;
    const write = this.port.set(this.coll, id, d, { private: true });
    this.enqueue('saving a practice game', () => write);
    this.emit();
  }

  private restart(o: NewMatchOptions<unknown>): void {
    const me = this.port.me();
    if (!me) return;
    const before = this.doc();
    this.epoch += 1;
    this.pumping = false;
    this.trail = null;
    this.justPlayed = null;
    this.notice = null;
    this.forcedDone = '';
    const now = this.port.now();
    const seed = newSeed(`${this.slot}${now}`);
    const firstSeat = o.first === 0 || o.first === 1 ? o.first : before && o.first !== 'random' ? otherSeat(before.firstSeat) : pickFirstSeat('random', seed);
    const rules = (o.rules ?? {}) as Record<string, unknown>;
    let state: unknown;
    try {
      state = this.game.setup(rules, { seed, n: 0 }, o.headStart ? { firstSeat, headStart: o.headStart } : { firstSeat });
      if (DEV) assertStep(this.game, state, []);
    } catch (err) {
      console.error('[table] setup failed', err);
      throw new TableError('setup', MESSAGES.setup);
    }
    const name = [...(o.rulesName ?? '').trim()].slice(0, NAME_MAX).join('');
    this.store({
      v: this.game.version, rules, ...(name ? { rulesName: name } : {}), ...(o.presetId ? { presetId: o.presetId } : {}),
      ...(o.headStart ? { headStart: o.headStart } : {}), seed, mySeat: this.stableSeat(), firstSeat, game: state, moves: [],
      botLevel: o.botLevel ?? 'swell', updatedAt: now,
    });
  }

  private rematch(o: Partial<NewMatchOptions<unknown>> = {}): Promise<{ matchId: string }> {
    const d = this.doc();
    if (!d) return Promise.reject(new TableError('unavailable', MESSAGES.unavailable));
    this.restart({ mode: 'solo', rules: d.rules, rulesName: d.rulesName, presetId: d.presetId, botLevel: d.botLevel, ...o });
    return Promise.resolve({ matchId: `solo:${this.slot}` });
  }

  /** Once a finished game's result has been looked at, the slot counts as empty. */
  private acknowledge(): void {
    const d = this.doc();
    if (d && (d.over || d.calledOff) && !d.ack) this.store({ ...d, ack: true });
  }

  /** Applies and stores one move. Throws what the rules throw. */
  private commit(d: SoloDoc, move: unknown, seat: Seat, by: 'me' | 'tide' | 'auto'): { events: TableEvent[]; finished: boolean } {
    const applied = this.game.apply(d.game, move, seat);
    if (DEV) assertStep(this.game, applied.state, applied.events);
    let over = this.game.outcome(applied.state);
    if (!over && this.game.toMove(applied.state) === null) {
      over = { kind: 'draw', reason: 'no-moves' };
      console.error(`[table] ${this.game.id}: nobody is to move and there is no outcome; recorded as a draw`);
    }
    const events = maskEvents(this.game, applied.events, d.mySeat);
    const next: SoloDoc = {
      ...d, game: applied.state, moves: [...d.moves, `${seat}${by === 'auto' ? '!' : ':'}${encodeMove(this.game, move)}`],
      ...(over ? { over } : {}), updatedAt: this.port.now(),
    };
    this.justPlayed = { key: `${d.seed}:${next.moves.length}:${++this.serial}`, by, events };
    this.store(next);
    if (over) this.enqueue('counting a practice game', () => this.finish(next, over));
    return { events, finished: over !== null };
  }

  private play(move: unknown, auto = false): Promise<PlayResult<any>> {
    const d = this.doc();
    const no = (reason: 'over' | 'not-your-turn' | 'illegal' | 'stale', message: string): Promise<PlayResult<any>> =>
      Promise.resolve(playFailure(reason, message));
    if (!d) return no('stale', MESSAGES.stale);
    if (d.over || d.calledOff) return no('over', MESSAGES.over);
    try {
      const toMove = this.game.toMove(d.game);
      if (toMove !== d.mySeat && toMove !== 'both') return no('not-your-turn', MESSAGES.notYourTurn(TIDE_NAME));
      const { events, finished } = this.commit(d, move, d.mySeat, auto ? 'auto' : 'me');
      return Promise.resolve({ ok: true, commitNo: d.moves.length + 1, events, finished });
    } catch (err) {
      if (err instanceof IllegalMoveError) return no('illegal', err.reason || MESSAGES.illegal);
      console.error('[table] a move could not be played', err);
      return no('stale', MESSAGES.stale);
    }
  }

  private resign(): Promise<void> {
    const d = this.doc();
    if (!d || d.over || d.calledOff) return Promise.resolve();
    this.epoch += 1;
    this.pumping = false;
    const counts = this.mine(d) >= payFor(this.game.id, d.presetId).minCommitsEach;
    const over: Outcome = { kind: 'win', winner: otherSeat(d.mySeat), reason: 'called' };
    const next: SoloDoc = { ...d, ...(counts ? { over } : { calledOff: true as const }), updatedAt: this.port.now() };
    this.store(next);
    if (counts) this.enqueue('counting a practice game', () => this.finish(next, over));
    return Promise.resolve();
  }

  private mine(d: SoloDoc): number {
    return d.moves.filter((m) => m.startsWith(`${d.mySeat}:`)).length;
  }

  /** How many moves remain after taking back my last decision, or null when that is not possible. */
  private undoLength(d: SoloDoc): number | null {
    const prefix = `${d.mySeat}:`;
    let at = d.moves.length - 1;
    while (at >= 0 && !d.moves[at]!.startsWith(prefix)) at -= 1;
    if (at < 0) return null;
    const { reveals } = this.game;
    if (reveals) {
      const { steps } = this.trailOf(d);
      if (steps.length < d.moves.length) return null;
      for (let i = at; i < steps.length; i++) if (reveals.call(this.game, steps[i]!.before, steps[i]!.move)) return null;
    }
    return at;
  }

  private undo(): Promise<boolean> {
    const d = this.doc();
    const keep = d && !d.over && !d.calledOff ? this.undoLength(d) : null;
    if (!d || keep === null) return Promise.resolve(false);
    this.epoch += 1;
    this.pumping = false;
    const moves = d.moves.slice(0, keep);
    const state = trailEnd(this.trailOf({ ...d, moves }));
    this.justPlayed = null;
    this.store({ ...d, moves, game: state, updatedAt: this.port.now() });
    return Promise.resolve(true);
  }

  /** Stats for the game, and a Shell for the first few finished practice games of the day. */
  private async finish(d: SoloDoc, over: Outcome): Promise<void> {
    const { port, game } = this;
    const me = port.me()?.id;
    if (!me || this.mine(d) < Math.max(1, payFor(game.id, d.presetId).minCommitsEach)) return;
    const score = catalogEntry(game.id).best === 'low' ? undefined : game.scores?.(d.game)[d.mySeat];
    await port.recordStats({
      feature: game.id, vs: 'ai', mode: d.botLevel, key: `solo:${d.seed}`,
      result: over.kind === 'win' ? (over.winner === d.mySeat ? 'win' : 'loss') : over.kind === 'draw' ? 'draw' : 'done',
      ...(score === undefined ? {} : { score }),
    });
    await payPractice(port, game.id, me);
  }

  // ---- the pumps ---------------------------------------------------------------------------------------------

  private schedule(): void {
    if (this.mounts === 0) return;
    const d = this.doc();
    if (this.forcedTimer) clearTimeout(this.forcedTimer);
    this.forcedTimer = null;
    if (!d || !this.loaded || !this.comfortReady || d.over || d.calledOff) return;
    let toMove: Seat | 'both' | null;
    try {
      toMove = this.game.toMove(d.game);
    } catch {
      return; // the snapshot is already in its error phase
    }
    const tide = otherSeat(d.mySeat);
    if (toMove === tide || toMove === 'both') this.pump(d, tide);
    if (toMove === d.mySeat || toMove === 'both') this.scheduleForced(d);
  }

  private pump(d: SoloDoc, tide: Seat): void {
    if (this.pumping) return;
    this.pumping = true;
    const epoch = this.epoch;
    const delay = comfortOf(this.port, this.port.me()?.id).speed === 'off' ? 0 : BOT_DELAY_MS;
    const current = (): SoloDoc | null => (epoch === this.epoch && this.mounts > 0 ? this.doc() : null);
    const run = async (): Promise<void> => {
      await new Promise((resolve) => setTimeout(resolve, delay));
      let choice: unknown;
      let failed = false;
      if (!current()) return;
      try {
        choice = await this.opts.bot(viewOf(this.game, d.game, tide), tide, d.botLevel, `${d.seed}/tide/${d.moves.length}`);
      } catch (err) {
        failed = true;
        console.error('[table] the Tide could not choose a move; playing a simple one', err);
      }
      const now = current();
      if (!now) return;
      this.pumping = false; // the store() inside commit() may start the next one
      const mayStill = this.game.toMove(now.game);
      if (mayStill !== tide && mayStill !== 'both') return;
      if (!failed) {
        try {
          this.commit(now, choice, tide, 'tide');
          return;
        } catch (err) {
          console.error('[table] the Tide chose a move the rules refuse; playing a simple one', err);
        }
      }
      const simple = this.game.forced?.(now.game, tide) ?? this.game.legalMoves(now.game, tide)[0];
      if (simple !== undefined && simple !== null) this.commit(now, simple, tide, 'tide');
    };
    run().catch((err: unknown) => {
      if (epoch === this.epoch) this.pumping = false;
      console.error('[table] the Tide is stuck', err);
    });
  }

  private scheduleForced(d: SoloDoc): void {
    const comfort = comfortOf(this.port, this.port.me()?.id);
    const key = `${d.seed}:${d.moves.length}`;
    if (!comfort.autoForced || key === this.forcedDone) return;
    const move = this.game.forced?.(d.game, d.mySeat) ?? null;
    if (move === null) return;
    const epoch = this.epoch;
    this.forcedTimer = setTimeout(
      () => {
        this.forcedTimer = null;
        if (epoch !== this.epoch) return;
        this.forcedDone = key;
        this.notice = { key: `${key}:forced`, kind: 'forced', text: MESSAGES.forced };
        void this.play(move, true);
      },
      comfort.speed === 'off' ? 0 : FORCED_DELAY_MS,
    );
  }

  // ---- history -----------------------------------------------------------------------------------------------

  private history(): TurnRecord<any, any>[] {
    const d = this.doc();
    return d ? trailRecords(this.game, this.trailOf(d), d.mySeat, Boolean(d.over)) : [];
  }

  private stateAt(n: number): any {
    const d = this.doc();
    return d ? viewOf(this.game, n >= d.moves.length ? d.game : trailStateAt(this.trailOf(d), n), d.mySeat) : undefined;
  }

  private verify(): { ok: boolean; commitsChecked: number; firstBad?: number } {
    const d = this.doc();
    if (!d) return { ok: false, commitsChecked: 0 };
    this.trail = null;
    const trail = this.trailOf(d);
    if (trail.firstBad !== undefined) return { ok: false, commitsChecked: trail.steps.length, firstBad: trail.firstBad };
    return { ok: samePosition(trailEnd(trail), d.game), commitsChecked: trail.steps.length };
  }
}
