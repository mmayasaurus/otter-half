// What a phone SHOWS of a passed board, kept apart from what the document says (spec 3.3 and 4.7). It plays my own swap at
// once, acts out the partner's swaps, lets the meters trail the cascades, and always ends on the stored board.
// No React in here: `useSharedBoard` binds it to a screen, and the tests drive it with fake timers.
import { applyMove, deserializeState, isLegalMove, serializeState } from '@/kits/arcade-seaglass-kit';
import type { Move, SgState, Step } from '@/kits/arcade-seaglass-kit';
import { SWAPS_PER_TURN } from '../rules/constants';
import { gainOf, roundOf, type DuelState, type Pair, type SeatNo } from '../rules/duel';
import { isUnseenTurn, metersBefore, planCatchUp, recapComplete, type CatchUp } from '../rules/recap';

export const HOLD_MS = 500;
export const BEAT_MS = 450;
export const SENDING_AFTER_MS = 400;

/** The document as the stage needs it. */
export interface StageDoc { state: DuelState; moveCount: number }

export interface StageView {
  board: SgState;
  steps: Step[] | undefined;
  key: number;
  meters: Pair;
  /** The round of what is on screen: it turns when the cascade has settled, not when the document does. */
  round: number;
  /** idle: the stored board, nothing moving. mine: my swap plays or is being written. watch: the other side's swaps play. */
  phase: 'idle' | 'mine' | 'watch';
  /** While watching: which swap of the turn this is. `film` when it is a whole turn played back. */
  watch: { seat: SeatNo; swap: number; of: number; film: boolean } | null;
  /** The write of my swap is taking a while. */
  sending: boolean;
}

export interface StageEvents {
  /** The cascade of one swap has settled and the meters have moved. */
  onGain?(e: { seat: SeatNo; gain: Pair; before: Pair; after: Pair }): void;
  /** The shown board has caught up with a complete turn; `played` when it was acted out here. */
  onTurnShown?(e: { seat: SeatNo; turn: number; gain: Pair; played: boolean }): void;
  /** The finishing swap has just been acted out on this screen. */
  onFinish?(): void;
  onMismatch?(): void;
}

export interface StageOptions {
  mySeat: SeatNo | null;
  /** The setting "Replay partner's turn". */
  replays: boolean;
  /** The last turn of this match that this device has watched. */
  seenTurn: number;
  events?: StageEvents;
}

const add = (a: Pair, b: Pair): Pair => [a[0] + b[0], a[1] + b[1]];
const total = (gains: readonly Pair[]): Pair => gains.reduce<Pair>(add, [0, 0]);
type Play = Extract<CatchUp, { kind: 'play' }>;

export class Stage {
  private view: StageView;
  private readonly listeners = new Set<() => void>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  /** Serialised form of the board the last finished step left on screen. */
  private at: string;
  private held = true;
  /** Called when the board reports that the steps it was given are done; null when nobody waits for that. */
  private settled: (() => void) | null = null;
  /** My swap: the move count it was made on, until the document has moved past it. */
  private sent: { count: number; animating: boolean } | null = null;
  private acted = false;
  private told = 0;

  constructor(private doc: StageDoc, private readonly opts: StageOptions) {
    const { state } = doc;
    const film = opts.replays && isUnseenTurn(state, opts.mySeat, opts.seenTurn);
    const plan = planCatchUp(null, state, { replayUnseenTurn: film });
    this.at = plan.kind === 'play' ? plan.from : state.packed;
    this.view = {
      board: deserializeState(this.at), steps: undefined, key: 0, phase: 'idle', watch: null, sending: false,
      meters: plan.kind === 'play' ? metersBefore(state.meters, plan.gains) : state.meters,
      round: plan.kind === 'play' ? this.recapRound() : roundOf(state),
    };
  }

  // ---------- for the screen ----------

  get = (): StageView => this.view;
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  /** Nothing is moving and the stored board is on screen. */
  get rested(): boolean { return this.view.phase === 'idle' && this.at === this.doc.state.packed; }

  /** Nothing plays until the first `start()` (the deal card comes first); calling it again is harmless. */
  start(): void {
    this.held = false;
    this.catchUp();
  }

  /** The screen has gone. `start()` picks it up again. */
  stop(): void {
    this.clearTimers();
    this.held = true;
    // A film starts over from its first board; a swap of mine is in the document, or it is gone.
    if (this.view.phase === 'watch') this.put({ board: deserializeState(this.at), steps: undefined, phase: 'idle', watch: null });
    else if (this.view.phase === 'mine') this.show(this.doc.state.packed);
    this.sent = null;
  }

  sync(doc: StageDoc): void {
    if (doc.moveCount < this.doc.moveCount) return; // an older copy, still on its way through React
    this.doc = doc;
    if (this.sent) this.closeSwap();
    else this.catchUp();
  }

  stepsDone(): void {
    const next = this.settled;
    this.settled = null;
    next?.();
  }

  /** My gesture. An illegal pair only wiggles; a legal one is acted out at once and sent. */
  swap(move: Move, send: (move: Move) => Promise<boolean>): void {
    if (!this.rested || this.held) return;
    const { board } = this.view;
    const { state, moveCount } = this.doc;
    const r = applyMove(board, move);
    if (!isLegalMove(board, move)) return this.put({ steps: r.steps, key: this.view.key + 1 });
    const seat = state.turnSeat;
    const gain = gainOf(r.tally.byGlass, state.colours);
    this.sent = { count: moveCount, animating: true };
    this.at = serializeState(r.state);
    this.act(r.state, r.steps, { phase: 'mine' }, () => {
      if (!this.sent) return;
      this.sent.animating = false;
      this.raise(seat, gain);
      this.closeSwap();
    });
    this.later(SENDING_AFTER_MS, () => { if (this.sent && !this.arrived()) this.put({ sending: true }); });
    void send(move).then((ok) => {
      if (ok || !this.sent || this.sent.count !== moveCount || this.arrived()) return;
      this.clearTimers();
      this.sent = null;
      this.show(this.doc.state.packed);
      this.catchUp();
    });
  }

  /** Straight to the stored board and its meters. */
  skip(): void {
    if (this.view.phase !== 'watch') return;
    this.clearTimers();
    this.acted = true;
    this.show(this.doc.state.packed);
    this.rest();
  }

  /** The last turn of the other side, once more. */
  replay(): void {
    const { recap } = this.doc.state;
    if (!this.rested || this.held || !recapComplete(recap)) return;
    this.play({ kind: 'play', from: recap.before, moves: recap.moves, gains: recap.gains, seat: recap.seat });
  }

  // ---------- inside ----------

  private put(patch: Partial<StageView>): void {
    this.view = { ...this.view, ...patch };
    for (const fn of [...this.listeners]) fn();
  }

  private later(ms: number, fn: () => void): void {
    const timer = setTimeout(() => { this.timers.delete(timer); fn(); }, ms);
    this.timers.add(timer);
  }
  private clearTimers(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    this.settled = null;
  }

  /** A board without animation, with the stored meters. */
  private show(packed: string): void {
    this.at = packed;
    this.settled = null;
    this.put({
      board: deserializeState(packed), steps: undefined, meters: this.doc.state.meters, round: roundOf(this.doc.state),
      phase: 'idle', watch: null, sending: false,
    });
  }

  private act(board: SgState, steps: Step[], patch: Partial<StageView>, done: () => void): void {
    this.settled = done;
    this.put({ ...patch, board, steps, key: this.view.key + 1 });
  }

  private raise(seat: SeatNo, gain: Pair): void {
    const before = this.view.meters;
    const after = add(before, gain);
    this.put({ meters: after });
    this.opts.events?.onGain?.({ seat, gain, before, after });
  }

  private recapRound(): number { return Math.ceil((this.doc.state.recap?.turn ?? 1) / 2); }

  private arrived(): boolean { return !this.sent || this.doc.moveCount > this.sent.count; }

  /** My swap is over once it is both settled on screen and stored. */
  private closeSwap(): void {
    if (this.arrived() && this.view.sending) this.put({ sending: false });
    if (!this.sent || this.sent.animating || !this.arrived()) return;
    this.sent = null;
    this.acted = true;
    this.put({ phase: 'idle', sending: false });
    this.catchUp();
  }

  private catchUp(): void {
    if (this.held || this.sent || this.view.phase !== 'idle') return;
    const plan = planCatchUp(this.at, this.doc.state, { replayUnseenTurn: false });
    if (plan.kind === 'play') return this.play(plan);
    if (plan.kind === 'adopt') this.show(plan.packed);
    this.rest();
  }

  /** The stored board is on screen: settle the meters, and say what has just been shown. */
  private rest(): void {
    const { state } = this.doc;
    const { meters, round } = this.view;
    if (meters[0] !== state.meters[0] || meters[1] !== state.meters[1] || round !== roundOf(state)) {
      this.put({ meters: state.meters, round: roundOf(state) });
    }
    const { recap } = state;
    const played = this.acted;
    this.acted = false;
    if (recapComplete(recap) && recap.turn > this.told) {
      this.told = recap.turn;
      this.opts.events?.onTurnShown?.({ seat: recap.seat, turn: recap.turn, gain: total(recap.gains), played });
      if (state.over && played) this.opts.events?.onFinish?.();
    }
  }

  private play(plan: Play): void {
    const target = this.doc.state;
    const film = plan.moves.length > 1;
    const first = (target.recap?.moves.length ?? plan.moves.length) - plan.moves.length;
    const watch = (i: number): StageView['watch'] => ({ seat: plan.seat, swap: first + i + 1, of: SWAPS_PER_TURN, film });
    let board = deserializeState(plan.from);
    this.at = plan.from;
    this.put({
      board, steps: undefined, meters: metersBefore(target.meters, plan.gains), round: this.recapRound(), phase: 'watch', watch: watch(0),
    });

    const step = (i: number): void => {
      if (i === plan.moves.length) {
        this.at = serializeState(board);
        this.acted = true;
        // A different build, or a missed update: the stored board always wins.
        if (this.at !== target.packed) {
          this.opts.events?.onMismatch?.();
          this.show(this.doc.state.packed);
        } else this.put({ phase: 'idle', watch: null });
        this.catchUp();
        return;
      }
      const r = applyMove(board, plan.moves[i]);
      board = r.state;
      this.act(board, r.steps, { watch: watch(i) }, () => {
        this.raise(plan.seat, plan.gains[i]);
        this.later(BEAT_MS, () => step(i + 1));
      });
    };
    if (film) this.later(HOLD_MS, () => step(0));
    else step(0);
  }
}
