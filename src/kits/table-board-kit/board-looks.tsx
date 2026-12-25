// The two pickers a game shows in the comfort sheet: `comfort: { looks: BOARD_LOOKS }`.
import type { ReactElement } from 'react';
import { DiscArt } from './art';
import { LOOK_HEADINGS } from './copy';
import { useBoardLook } from './look-context';
import { BOARD_THEMES, PIECE_STYLES } from './looks';
import type { BoardLook, BoardTheme, PieceStyle } from './types';

/** A 2 × 2 patch of board with one piece of each tone. */
export function Swatch({ theme, style }: { theme: BoardTheme; style: PieceStyle }): ReactElement {
  return (
    <svg width={56} height={56} viewBox="0 0 200 200" aria-hidden="true" className="block rounded-control">
      <rect width={200} height={200} fill={theme.ground} />
      <path d="M100 0H200V100H0V200H100Z" fill={theme.alt} />
      <g transform="translate(50 50)"><DiscArt ink={style.dark} tone="dark" texture={style.texture} simple /></g>
      <g transform="translate(150 150)"><DiscArt ink={style.light} tone="light" texture={style.texture} simple /></g>
    </svg>
  );
}

function ThemeSwatch({ theme }: { theme: BoardTheme }): ReactElement {
  return <Swatch theme={theme} style={useBoardLook().style} />;
}
function StyleSwatch({ style }: { style: PieceStyle }): ReactElement {
  return <Swatch theme={useBoardLook().theme} style={style} />;
}

export const BOARD_LOOKS: BoardLook[] = [
  {
    key: 'pieceStyle', label: LOOK_HEADINGS.pieceStyle,
    options: PIECE_STYLES.map((s) => ({ id: s.id, label: s.name, swatch: () => <StyleSwatch style={s} /> })),
  },
  {
    key: 'boardTheme', label: LOOK_HEADINGS.boardTheme,
    options: BOARD_THEMES.map((t) => ({ id: t.id, label: t.name, swatch: () => <ThemeSwatch theme={t} /> })),
  },
];
