// Temporary bodies behind the final public signatures; replaced file by file as the real modules land.
import type { ReactElement } from 'react';
import type {
  BoardBeat, BotRng, Calibration, CurrentSpec, LevelDef, Move, MoveTally, Objective, ObjectiveStatus, SgState, Step,
} from './types';

function pending(name: string): never { throw new Error(`arcade-seaglass-kit: ${name} is still being built`); }

export function createState(_level: LevelDef, _seed: number): SgState { return pending('createState'); }
export function applyMove(_state: SgState, _move: Move): { state: SgState; steps: Step[]; tally: MoveTally } { return pending('applyMove'); }
export function isLegalMove(_state: SgState, _move: Move): boolean { return pending('isLegalMove'); }
export function legalMoves(_state: SgState): Move[] { return pending('legalMoves'); }
export function hintMove(_state: SgState): Move | null { return pending('hintMove'); }
export function objectiveStatus(_state: SgState): ObjectiveStatus[] { return pending('objectiveStatus'); }
export function starsFor(_level: LevelDef, _score: number): 0 | 1 | 2 | 3 { return pending('starsFor'); }
export function replay(_level: LevelDef, _seed: number, _moves: readonly Move[]): SgState { return pending('replay'); }
export function withExtraMoves(_state: SgState, _extra: number): SgState { return pending('withExtraMoves'); }
export function serializeState(_state: SgState): string { return pending('serializeState'); }
export function deserializeState(_packed: string, _level?: LevelDef): SgState { return pending('deserializeState'); }
export class SgCodecError extends Error {
  reason: 'format' | 'rules-version' | 'level';
  constructor(reason: 'format' | 'rules-version' | 'level', message?: string) {
    super(message ?? reason); this.name = 'SgCodecError'; this.reason = reason;
  }
}
export function sgSeed(..._parts: Array<string | number>): number { return pending('sgSeed'); }
export const VOYAGE_LEVELS: readonly LevelDef[] = [];
export function generateLevel(_index: number, _seed: number): LevelDef { return pending('generateLevel'); }
export function freePlayLevel(_seed: number, _moves: number): LevelDef { return pending('freePlayLevel'); }
export function validateLevel(_level: LevelDef): string[] { return pending('validateLevel'); }
export function calibrateLevel(_level: LevelDef, _runs?: number,
  _opts?: { skill?: number; seedBase?: number; moveCap?: number }): Calibration { return pending('calibrateLevel'); }
export function sgRng(_seed: number): BotRng { return pending('sgRng'); }
export function botMove(_state: SgState, _rng: BotRng, _skill: number,
  _opts?: { glassWeight?: readonly number[] }): Move { return pending('botMove'); }
export function comfortMoves(_level: LevelDef, _comfort: 'calm' | 'rolling' | 'choppy'): number { return pending('comfortMoves'); }
export function parseLevelArt(_rows: readonly string[], _rest: Omit<LevelDef, 'mask' | 'presets'>): LevelDef { return pending('parseLevelArt'); }
export function stateFromArt(_rows: readonly string[], _opts?: {
  level?: Partial<LevelDef>; floor?: readonly string[]; movesLeft?: number; rng?: number }): SgState { return pending('stateFromArt'); }

export interface SwapBoardProps {
  state: SgState;
  steps?: Step[];
  stepsKey?: string | number;
  onMove: (move: Move) => void;
  disabled?: boolean;
  hintAfterMs?: number | null;
  tintFor?: (glass: number) => 'mine' | 'theirs' | null;
  tintColors?: { mine: string; theirs: string };
  onStepsDone?: () => void;
  onBeat?: (beat: BoardBeat) => void;
  className?: string;
}
export function SwapBoard(_props: SwapBoardProps): ReactElement { return pending('SwapBoard'); }
export function ObjectiveBar(_props: { state: SgState; compact?: boolean }): ReactElement { return pending('ObjectiveBar'); }
export function MovesPill(_props: { movesLeft: number; label?: string }): ReactElement { return pending('MovesPill'); }
export function CurrentMarker(_props: { spec: CurrentSpec; movesUntil: number }): ReactElement { return pending('CurrentMarker'); }
export function SgSettingsRows(): ReactElement { return pending('SgSettingsRows'); }
export function useSgPrefs(): { hints: boolean; bigGlyphs: boolean } { return { hints: true, bigGlyphs: false }; }

export interface RunTotals { bestChain: number; tiles: number; specialsMade: number; reshuffles: number; }
export interface SwapGame {
  state: SgState;
  moves: Move[];
  lastTally?: MoveTally;
  totals: RunTotals;
  animating: boolean;
  play(move: Move): MoveTally;
  load(next: SgState | string, steps?: Step[]): void;
  restart(seed?: number): void;
  boardProps: Pick<SwapBoardProps, 'state' | 'steps' | 'stepsKey' | 'onMove' | 'onStepsDone'>;
}
export function useSwapGame(_level: LevelDef, _seed: number, _opts?: {
  initial?: SgState | string;
  onResolved?: (r: { move: Move; state: SgState; steps: Step[]; tally: MoveTally }) => void;
}): SwapGame { return pending('useSwapGame'); }

export const SG_HOWTO: ReadonlyArray<{ title: string; body: string }> = [];
export function objectiveLabel(_o: Objective): string { return pending('objectiveLabel'); }
export function describeCell(_state: SgState, _index: number): string { return pending('describeCell'); }
