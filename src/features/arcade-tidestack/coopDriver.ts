// The shared well on the play surface: my three pieces with no clock at all, and the replay of a turn.
// Both speak the same event language as the simulation, so the board, the sounds and the words are shared.

import { applyCoop, placements, playCoop, turnComplete, voyageStream, type CoopAction, type CoopOutcome, type CoopState } from './coop';
import type { Driver, DriverStatus } from './driver';
import { dropY, spawnPiece, tryRotate, tryShift, tryStepDown, type Piece, type PieceKind } from './pieces';
import type { Picture } from './render/well';
import { CLEARING_STEPS, COOP_DROP_GUARD_STEPS, ENTRY_STEPS, IN, PIECES_PER_TURN } from './rules';
import type { SimEvent } from './sim';

const NEVER: readonly SimEvent[] = Object.freeze([]) as readonly SimEvent[];
/** My pieces still to come, then the partner's three. */
const SHOWN = PIECES_PER_TURN * 2 - 1;

/** What an action did, in the words of the simulation. */
export function eventsOf(outcome: CoopOutcome, action: CoopAction, dropped: number): SimEvent[] {
  if (action.t === 'pocket') return outcome.bailed ? [{ t: 'pocket' }, { t: 'bail' }] : [{ t: 'pocket' }];
  const out: SimEvent[] = [{ t: 'lock', cells: outcome.covered, tone: outcome.tone, dropped }];
  if (outcome.bailed) {
    out.push({ t: 'bail' });
    return out;
  }
  if (outcome.cleared.length > 0) {
    out.push({ t: 'clear', rows: outcome.cleared, chain: 1, points: 0, pearlRows: outcome.pearlRows, lowTide: 0, cleanRaft: false });
  }
  if (outcome.tideTo !== outcome.tideFrom) {
    out.push({ t: 'tide', from: outcome.tideFrom, to: outcome.tideTo, cause: outcome.tideTo > outcome.tideFrom ? 'timer' : 'clear' });
  }
  return out;
}

function fillFrom(pic: Picture, state: CoopState, piece: Piece | null): void {
  pic.cells = state.cells;
  pic.tide = state.tide;
  pic.piece = piece;
  pic.landing = piece ? dropY(state.cells, piece) : 0;
  pic.pocket = state.pocket;
  pic.pocketUsed = state.pocketUsed;
  pic.waiting = 0;
  pic.rail = null;
  pic.echo = null;
}

export interface TurnDriver extends Driver {
  readonly state: CoopState;
  readonly actions: readonly CoopAction[];
  readonly done: boolean;
  /** Back to where the piece appeared. */
  lift(): void;
  /** Take back the last thing I did this turn. */
  undo(): void;
}

export interface TurnOptions {
  start: CoopState;
  actions?: readonly CoopAction[];
  /** Member colours for the owner dots. */
  mine: string;
  theirs: string;
  onChange?: (actions: readonly CoopAction[], outcome: CoopOutcome | null) => void;
}

export function turnDriver({ start, actions: before = [], mine, theirs, onChange }: TurnOptions): TurnDriver {
  let actions: CoopAction[] = [...before];
  let state = playCoop(start, actions).state;
  let piece: Piece | null = null;
  let hold = 0;
  let age = Number.POSITIVE_INFINITY;
  const next: PieceKind[] = [];
  const owners: string[] = [];
  const status: DriverStatus = { phase: 'falling', score: 0, tide: 0, rows: 0 };

  const refresh = (): void => {
    const stream = voyageStream(state.seed);
    const myRest = Math.max(0, PIECES_PER_TURN - 1 - placements(actions));
    const done = turnComplete(state, actions);
    next.length = 0;
    owners.length = 0;
    // When my turn is done the piece in hand is already the partner's first.
    if (done) next.push(state.current);
    for (let i = 0; next.length < (done ? PIECES_PER_TURN : myRest + PIECES_PER_TURN); i++) next.push(stream.at(state.drawn + i));
    for (let i = 0; i < next.length; i++) owners.push(!done && i < myRest ? mine : theirs);
  };
  const deal = (): void => {
    piece = turnComplete(state, actions) ? null : spawnPiece(state.cells, state.current, state.tide);
  };
  deal();
  refresh();

  const act = (action: CoopAction, dropped: number): SimEvent[] => {
    const step = applyCoop(state, action);
    state = step.state;
    actions = [...actions, action];
    refresh();
    onChange?.(actions, step.outcome);
    return eventsOf(step.outcome, action, dropped);
  };

  return {
    get state() {
      return state;
    },
    get actions() {
      return actions;
    },
    get done() {
      return turnComplete(state, actions);
    },
    lift() {
      if (hold === 0) deal();
    },
    undo() {
      if (actions.length === 0) return;
      actions = actions.slice(0, -1);
      state = playCoop(start, actions).state;
      hold = 0;
      age = Number.POSITIVE_INFINITY;
      deal();
      refresh();
      onChange?.(actions, null);
    },
    tick(inputs) {
      if (hold > 0) {
        hold -= 1;
        if (hold > 0) return NEVER;
        deal();
        age = 0;
        return piece ? [{ t: 'spawn', kind: piece.kind }] : NEVER;
      }
      age += 1;
      let out: SimEvent[] | null = null;
      const say = (e: SimEvent): void => void (out ??= []).push(e);
      for (let i = 0; i < inputs.length && piece && hold === 0; i++) {
        const code = inputs[i];
        if (code === IN.DROP && age <= COOP_DROP_GUARD_STEPS) continue;
        if (code === IN.LEFT || code === IN.RIGHT) {
          if (tryShift(state.cells, piece, code === IN.LEFT ? -1 : 1)) say({ t: 'move' });
        } else if (code === IN.CW || code === IN.CCW) {
          const turned = tryRotate(state.cells, piece, code === IN.CW ? 1 : -1, true);
          if (turned !== 'none') say({ t: 'rotate', nudged: turned !== 'plain' });
        } else if (code === IN.DOWN) tryStepDown(state.cells, piece);
        else if (code === IN.DROP) {
          const from: number = piece.y;
          piece.y = dropY(state.cells, piece);
          const { kind, rot, x, y } = piece;
          const events = act({ t: 'place', kind, rot, x, y }, from - y);
          piece = null;
          hold = events.length > 1 ? CLEARING_STEPS : ENTRY_STEPS;
          events.forEach(say);
        } else if (code === IN.POCKET && !state.pocketUsed) {
          act({ t: 'pocket' }, 0).forEach(say);
          deal();
        }
      }
      return out ?? NEVER;
    },
    sinceSpawn: () => Number.POSITIVE_INFINITY,
    fill(pic) {
      fillFrom(pic, state, piece);
      pic.next = next;
      pic.nextOwners = owners;
      pic.nextCount = SHOWN;
    },
    status() {
      status.phase = turnComplete(state, actions) ? 'done' : hold > 0 ? 'clearing' : 'falling';
      status.score = state.placed;
      status.tide = state.tide;
      status.rows = state.stageRows;
      return status;
    },
  };
}

export interface ReplayDriver extends Driver {
  readonly state: CoopState;
  readonly finished: boolean;
}

const REPLAY = { start: 24, fall: 26, rest: 16 } as const;

export interface ReplayOptions {
  /** After each action, with the well as it is then. */
  onChange?: (state: CoopState) => void;
  /** Once, at the end. */
  onDone?: () => void;
}

/** Plays a turn back: each piece drops into place in about half a second. */
export function replayDriver(start: CoopState, actions: readonly CoopAction[], { onChange, onDone }: ReplayOptions = {}): ReplayDriver {
  let state = start;
  let at = 0;
  let clock: number = REPLAY.start;
  let piece: Piece | null = null;
  let fromY = 0;
  let falling = false;
  let finished = false;
  const status: DriverStatus = { phase: 'replay', score: 0, tide: 0, rows: 0 };
  const none: PieceKind[] = [];

  return {
    get state() {
      return state;
    },
    get finished() {
      return finished;
    },
    tick() {
      if (finished) return NEVER;
      clock -= 1;
      const action = actions[at];
      if (falling && action?.t === 'place' && piece) {
        const p = 1 - Math.max(0, clock) / REPLAY.fall;
        piece.y = Math.round(fromY + (action.y - fromY) * p * p);
      }
      if (clock > 0) return NEVER;
      if (!action) {
        finished = true;
        onDone?.();
        return NEVER;
      }
      if (action.t === 'place' && !falling) {
        const spawned = spawnPiece(state.cells, action.kind, state.tide);
        fromY = Math.max(action.y, spawned?.y ?? action.y);
        piece = { kind: action.kind, rot: action.rot, x: action.x, y: fromY };
        falling = true;
        clock = REPLAY.fall;
        return [{ t: 'spawn', kind: action.kind }];
      }
      falling = false;
      piece = null;
      at += 1;
      clock = REPLAY.rest;
      try {
        const step = applyCoop(state, action);
        state = step.state;
        onChange?.(state);
        return eventsOf(step.outcome, action, action.t === 'place' ? fromY - action.y : 0);
      } catch (error) {
        // A turn that no longer fits its well: show the well as it is instead of a wrong picture.
        console.warn('Tidestack: a replay stopped early', error);
        at = actions.length;
        return NEVER;
      }
    },
    sinceSpawn: () => Number.POSITIVE_INFINITY,
    fill(pic) {
      fillFrom(pic, state, piece);
      pic.landing = piece && falling ? actionY(actions[at], piece.y) : 0;
      pic.next = none;
      pic.nextOwners = null;
      pic.nextCount = 0;
    },
    status() {
      status.phase = finished ? 'done' : 'replay';
      status.score = state.placed;
      status.tide = state.tide;
      status.rows = state.stageRows;
      return status;
    },
  };
}
const actionY = (action: CoopAction | undefined, fallback: number): number => (action?.t === 'place' ? action.y : fallback);

/** A well nobody is touching. */
export function stillDriver(state: CoopState, theirs: string): Driver {
  const stream = voyageStream(state.seed);
  const next = [state.current, ...Array.from({ length: PIECES_PER_TURN - 1 }, (_, i) => stream.at(state.drawn + i))];
  const owners = next.map(() => theirs);
  const status: DriverStatus = { phase: 'waiting', score: state.placed, tide: state.tide, rows: state.stageRows };
  return {
    tick: () => NEVER,
    sinceSpawn: () => 0,
    fill(pic) {
      fillFrom(pic, state, null);
      pic.next = next;
      pic.nextOwners = owners;
      pic.nextCount = state.status === 'sailing' ? next.length : 0;
    },
    status: () => status,
  };
}
