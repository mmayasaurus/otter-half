// The look a piece is drawn in: from the board around it, else from the member's own comfort settings.
import { createContext, useMemo } from 'react';
import { useComfort } from '@/kits/table-core-kit';
import { boardTheme, pieceStyle } from './looks';
import type { BoardTheme, PieceStyle, Tone } from './types';

export interface BoardLookContext {
  theme: BoardTheme;
  style: PieceStyle;
  tones: readonly [Tone, Tone];
  /** Pieces inside are drawn small enough for the simple art. */
  simple: boolean;
}

export const LookContext = createContext<BoardLookContext | null>(null);
export const DEFAULT_TONES: readonly [Tone, Tone] = ['dark', 'light'];

/** The member's own board and pieces; until their settings have loaded, the first of each. */
export function useBoardLook(): { theme: BoardTheme; style: PieceStyle } {
  const [comfort] = useComfort();
  return useMemo(
    () => ({ theme: boardTheme(comfort.boardTheme), style: pieceStyle(comfort.pieceStyle) }),
    [comfort.boardTheme, comfort.pieceStyle],
  );
}
