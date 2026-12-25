export type PaletteKey = 'a' | 't' | 'c' | 'v' | 'm' | 'p' | 'b' | 'r' | 's' | 'y' | 'k' | 'w';
export type PaperKey = 'sand' | 'sea' | 'sky' | 'night';
/** `.` is an empty grain, any palette letter is a traced one. A shipped picture is never edited: retire its id instead. */
export interface PuzzleSrc { id: string; title: string; art: readonly string[]; paper?: PaperKey }
export interface PageDef {
  id: string; title: string; blurb: string; size: 5 | 8 | 10 | 12 | 'mixed'; puzzles: readonly PuzzleSrc[];
}
