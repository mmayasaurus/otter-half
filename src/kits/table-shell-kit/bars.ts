// What the turn bar says and offers, as pure functions (spec 4.9 and 4.10). First matching row wins.
import type { BotLevel, Seat, TableMode, ToMove } from '@/kits/table-core-kit';
import { ACTIONS, STATUS, TIDE_THINKING, fill } from './copy';
import type { Hold } from './playMachine';
import type { PlayPhase, ShellBotLines, TableLayout } from './types';

export interface BarInput {
  phase: PlayPhase;
  mode: TableMode;
  hold: Hold;
  toMove: ToMove;
  me: Seat;
  commitNo: number;
  /** My half of a 'both' phase is on the table, the other one is not. */
  mineIn: boolean;
  /** Seat the Tide plays, if it plays. */
  tideSeat?: Seat;
  botLevel?: BotLevel;
  lines?: ShellBotLines;
  /** The person on the other side, or in team mode the other half of my side. */
  otherName: string;
  partnerHere: boolean;
  /** Short form of the result headline. */
  resultShort: string;
  proposal: 'none' | 'preview' | 'explicit';
  layout?: TableLayout;
  /** `layout.primaryLabel` worked out for this position. */
  customLabel?: string;
  canUndo: 'free' | 'live' | 'ask' | 'no';
  asking: boolean;
  /** My last commit went through 'instant-undo': the chip with the ring stands in for "Take it back". */
  chip: boolean;
  /** My last commit revealed something, less than four seconds ago. */
  revealed: boolean;
  /** A move sent with the bar's button is on its way. */
  sending: boolean;
  /** It has been on its way for longer than a blink. */
  slow: boolean;
}

/** My own last commit: the count when I tapped, and the number it got once it was in. */
export interface OwnCommit {
  both: boolean;
  from: number;
  n?: number;
}

/** Is my half of a 'both' phase the only one in? Not if the other one got there first, in the same second. */
export function onlyMineIn(mine: OwnCommit | null, commitNo: number, myTurn: boolean): boolean {
  if (!mine?.both || myTurn) return false;
  return mine.n === undefined ? commitNo <= mine.from + 1 : mine.n === mine.from + 1 && mine.n === commitNo;
}

/** '' while loading: the bar draws a skeleton. */
export function barStatus(i: BarInput): string {
  const name = { name: i.otherName };
  if (i.phase === 'loading') return '';
  if (i.phase === 'shelved') return STATUS.shelved;
  if (i.hold === 'offline') return STATUS.offline;
  if (i.hold === 'committing') return STATUS.committing;
  if (i.phase === 'over') return i.resultShort;
  if (i.proposal !== 'none') return STATUS.proposal;
  if (i.phase === 'play') return i.toMove === 'both' ? fill(i.layout?.bothStatus ?? STATUS.both, name) : STATUS.mine;
  if (i.toMove === null) return STATUS.committing; // the last move is still being shown
  if (i.mineIn && i.toMove !== i.me) return fill(STATUS.mineIn, name);
  if (i.tideSeat !== undefined && i.toMove === i.tideSeat) {
    const own = i.botLevel && i.lines?.thinking[i.botLevel];
    const list = own?.length ? own : TIDE_THINKING;
    return list[i.commitNo % list.length]!;
  }
  if (i.mode === 'team') return fill(STATUS.team, name);
  if (i.toMove === i.me) return STATUS.mine; // my turn in a moment, when the move on the table has landed
  return fill(i.partnerHere ? STATUS.here : STATUS.away, name);
}

export type PrimaryId = 'play' | 'retry' | 'unshelve' | 'result';
export interface PrimaryKind {
  id: PrimaryId;
  label: string;
  disabled?: boolean;
  loading?: boolean;
  note?: string;
}

export function barPrimary(i: BarInput): PrimaryKind | null {
  const label = i.customLabel ?? (i.layout?.multiStep ? ACTIONS.endTurn : ACTIONS.play);
  if (i.phase === 'shelved') return { id: 'unshelve', label: ACTIONS.unshelve };
  if (i.phase === 'over') return { id: 'result', label: ACTIONS.result };
  if (i.hold === 'offline') return { id: 'retry', label: ACTIONS.retry };
  if (i.hold === 'committing') return i.sending ? { id: 'play', label, disabled: true, loading: i.slow } : null;
  if (i.phase !== 'play') return null;
  if (i.proposal === 'preview') return { id: 'play', label };
  if (i.proposal === 'explicit') return { id: 'play', label, note: ACTIONS.explicitNote };
  return i.layout?.multiStep || i.customLabel !== undefined ? { id: 'play', label, disabled: true } : null;
}

export type SecondaryId = 'cancel' | 'chip' | 'undo' | 'ask' | 'none';
export interface SecondaryKind {
  id: SecondaryId;
  label: string;
  disabled?: boolean;
}

/** The undo ladder. */
export function barSecondary(i: BarInput): SecondaryKind | null {
  if (i.phase === 'shelved' || i.phase === 'over' || i.phase === 'loading') return null;
  if (i.proposal !== 'none' || i.hold === 'offline') return { id: 'cancel', label: ACTIONS.undo };
  if (i.hold === 'committing' || (i.phase !== 'play' && i.phase !== 'waiting')) return null;
  if (i.canUndo === 'live' && i.chip) return { id: 'chip', label: ACTIONS.undo };
  if (i.canUndo === 'live' || i.canUndo === 'free') return { id: 'undo', label: ACTIONS.takeBack };
  if (i.canUndo === 'ask') return i.asking ? null : { id: 'ask', label: ACTIONS.oops };
  return i.revealed ? { id: 'none', label: ACTIONS.tooLate, disabled: true } : null;
}
