// The Sketchbook: ten pages of twelve pictures, all original, all solvable with no guessing.
import type { PageDef, PuzzleSrc } from './types';
import { pebbles } from './pebbles';
import { tideline } from './tideline';
import { shelf } from './shelf';
import { kelp } from './kelp';
import { harbour } from './harbour';
import { otter } from './otter';
import { weather } from './weather';
import { picnic } from './picnic';
import { night } from './night';
import { tides } from './tides';

export type { PageDef, PaletteKey, PaperKey, PuzzleSrc } from './types';

export const PAGES: readonly PageDef[] = [pebbles, tideline, shelf, kelp, harbour, otter, weather, picnic, night, tides];

export interface PackPuzzle extends PuzzleSrc { size: number; page: PageDef; /** 1 to 12, as printed on the tile. */ number: number }

export const PUZZLES: readonly PackPuzzle[] = PAGES.flatMap((page) =>
  page.puzzles.map((p, i) => ({ ...p, page, number: i + 1, size: p.art.length })));

const byId = new Map(PUZZLES.map((p) => [p.id, p]));
export const puzzleById = (id: string): PackPuzzle | undefined => byId.get(id);
export const pageById = (id: string): PageDef | undefined => PAGES.find((p) => p.id === id);
/** What a picture is called before it is uncovered: "Shell Shelf 4". */
export const puzzleLabel = (p: PackPuzzle): string => `${p.page.title} ${p.number}`;
