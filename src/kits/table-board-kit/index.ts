// @/kits/table-board-kit — boards, pieces, board input and board animation for every table game.
// Reference with examples: README.md next to this file.
export type {
  BoardAnim, BoardAnimator, BoardLook, BoardProps, BoardTheme, Cell, CellId, CellShape, EdgeGridProps, EdgeId, Geometry, Mark, MarkKind,
  PieceInk, PieceProps, PieceStyle, RunOptions, Stroke, Token, Tone,
} from './types';

export { at, cellAt, cellCenter, cellPxAt, cellTowards, pitBoard, rowCol, squareGrid } from './geometry';
export { graphBoard } from './riders/graph';
export { hexRhombus } from './riders/hex';
export { pointsBoard } from './riders/points';

export { Board } from './Board';
export { useSelectMove } from './useSelectMove';
export type { SelectMoveOptions } from './useSelectMove';

export { useBoardAnimator } from './animator';
export { animMs, applyAnim, planTimeline, rippleFlips } from './scene';

export { Checker, ChessPiece, Disc, Stone } from './pieces';
export { Pebbles } from './Pebbles';
export { PieceRow } from './PieceRow';

export { EdgeGrid } from './EdgeGrid';
export { allEdges, boxesOfEdge, edgeAt, edgeHitPx, edgeName, edgesOfBox } from './edges';

export { BOARD_THEMES, PIECE_STYLES } from './looks';
export { useBoardLook } from './look-context';
export { BOARD_LOOKS } from './board-looks';

/** What this build supports beyond taps. */
export const BOARD_CAPS: Readonly<{ drag: boolean; loupe: boolean }> = Object.freeze({ drag: true, loupe: true });
