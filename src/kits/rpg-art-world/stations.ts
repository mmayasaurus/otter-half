// The Ropewalk's six stations as data. Each level adds one thing. Coordinates are inside the station's own bay.
import { dot } from './cast';
import { AMBER, INK, PAPER, REGION_COLORS, ROPE, ROPE_SHADE, WOOD, WOOD_DARK, mix } from './palette';
import type { StationArtId } from './types';

const HARBOR = REGION_COLORS['pebble-harbor'];
export const SEA = HARBOR.b;
export const BRICK = HARBOR.c;
export const SAND = HARBOR.a;
export const WALL = mix(SAND, PAPER, 40);
export const IRON = mix(INK, PAPER, 14);
const IRON_LIGHT = mix(INK, PAPER, 42);
const BOARD = mix(WOOD, PAPER, 45);
const LEAF = '#5E9A78';
const LEAF_DARK = mix(LEAF, INK, 25);
export const GLASS = mix(SEA, PAPER, 74);
const COPPER = '#C9774B';

export interface Thing { d: string; c: string; w?: number; o?: number; /** Motion class, on a loop. */ m?: string }
export interface StationArt { bay: readonly [number, number, number, number]; levels: readonly [readonly Thing[], readonly Thing[], readonly Thing[]] }

export const STATIONS: Record<StationArtId, StationArt> = {
  'chart-table': {
    bay: [12, 80, 112, 90],
    levels: [
      [
        { d: 'M18 62V83M74 62V83', c: WOOD_DARK, w: 5 },
        { d: 'M8 57H84V63H8Z', c: WOOD },
        { d: 'M19 48H71L79 57H12Z', c: PAPER },
        { d: 'M24 54Q34 49 44 53T66 52', c: SEA, w: 2 },
      ],
      [
        { d: 'M12 20H66V44H12Z', c: BOARD },
        { d: 'M19 38L31 27L44 36L58 25', c: BRICK, w: 1.6 },
        { d: `${dot(19, 38, 2.6)}${dot(31, 27, 2.6)}${dot(44, 36, 2.6)}${dot(58, 25, 2.6)}`, c: INK },
      ],
      [
        { d: 'M93 83V52M86 83H100', c: IRON, w: 3 },
        { d: dot(93, 46, 15), c: AMBER, o: 0.24 },
        { d: 'M84 50L88 36H98L102 50Z', c: AMBER },
        { d: 'M52 56L47 43L42 56M47 43V39', c: '#D8A93F', w: 2.4 },
      ],
    ],
  },
  'bunkroom': {
    bay: [124, 80, 112, 90],
    levels: [
      [
        { d: 'M4 24L14 32M50 32L60 24M52 48L36 40M88 48L106 38', c: ROPE_SHADE, w: 2 },
        { d: 'M12 31Q32 56 52 31', c: SEA, w: 9 },
        { d: 'M32 47Q59 78 90 47', c: BRICK, w: 9 },
      ],
      [
        { d: 'M80 66H108V83H80Z', c: WOOD },
        { d: 'M80 66C80 58 108 58 108 66Z', c: WOOD_DARK },
        { d: 'M86 61V83M102 61V83M91 70H97', c: ROPE, w: 2.4 },
      ],
      [
        { d: 'M8 80H72V84H8Z', c: BRICK },
        { d: 'M18 82H24M34 82H40M50 82H56', c: PAPER, w: 3 },
        { d: dot(88, 30, 13), c: AMBER, o: 0.24 },
        { d: 'M83 25H93V36H83ZM85 25C85 20 91 20 91 25', c: AMBER },
        { d: 'M83 25H93M83 36H93M88 20V16', c: IRON, w: 2 },
      ],
    ],
  },
  'glasshouse': {
    bay: [236, 80, 112, 90],
    levels: [
      [
        { d: 'M10 66H30L27 83H13ZM36 70H52L50 83H38Z', c: BRICK },
        { d: 'M20 67C10 62 9 52 14 46C20 50 22 58 20 67ZM20 67C30 62 31 50 26 44C20 50 19 58 20 67ZM44 71C38 66 38 60 42 56C46 60 48 66 44 71Z', c: LEAF },
      ],
      [
        { d: 'M62 83V64L104 58V83Z', c: GLASS },
        { d: 'M62 83V64L104 58V83ZM76 62V83M90 60V83', c: PAPER, w: 2.4 },
        { d: 'M69 83C67 77 71 74 71 74C71 74 75 78 73 83ZM83 83C81 75 85 71 85 71C85 71 89 76 87 83ZM97 83C95 77 99 74 99 74C99 74 102 78 101 83Z', c: LEAF_DARK },
      ],
      [
        { d: 'M107 83C98 66 112 54 104 40C98 28 84 32 74 24', c: LEAF_DARK, w: 2.6 },
        { d: 'M104 66C94 66 92 60 94 57C101 57 105 61 104 66ZM107 50C115 47 115 40 112 38C106 40 104 45 107 50ZM100 35C98 25 102 21 106 22C108 28 105 33 100 35ZM86 29C82 37 76 38 73 35C75 29 80 27 86 29Z', c: LEAF },
        { d: `${dot(97, 48, 2.6)}${dot(92, 27, 2.6)}`, c: HARBOR.c },
      ],
    ],
  },
  'workbench': {
    bay: [12, 170, 112, 100],
    levels: [
      [
        { d: 'M14 74V93M68 74V93M14 86H68', c: WOOD_DARK, w: 5 },
        { d: 'M6 67H76V74H6Z', c: WOOD },
        { d: 'M54 57H70V67H54ZM48 58H52V66H48ZM45 61H54V63H45Z', c: IRON },
        { d: 'M16 65C16 59 32 59 32 65M20 65C20 62 28 62 28 65', c: ROPE, w: 2.4 },
      ],
      [
        { d: 'M10 21H66V52H10Z', c: BOARD },
        { d: 'M20 31V46M37 27V47M50 30L57 46M57 30L50 46', c: WOOD_DARK, w: 3 },
        { d: 'M14 26H26V32H14ZM34 38L37 49L40 38Z', c: IRON_LIGHT },
      ],
      [
        { d: 'M82 24V93M108 24V93M82 44H108M82 68H108M82 91H108', c: WOOD_DARK, w: 3 },
        { d: 'M88 35a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z', c: ROPE, w: 5 },
        { d: 'M88 58a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z', c: SEA, w: 5 },
        { d: 'M88 81a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z', c: BRICK, w: 5 },
      ],
    ],
  },
  'galley': {
    bay: [124, 170, 112, 100],
    levels: [
      [
        { d: 'M14 58V18H20V58ZM8 57H44V93H8Z', c: IRON },
        { d: 'M14 70H38V86H14Z', c: INK },
        { d: 'M19 86C16 79 24 78 24 72C30 76 34 81 31 86Z', c: AMBER },
        { d: 'M25 46H42V54C42 56 41 57 39 57H28C26 57 25 56 25 54ZM23 45H44V47.500H23Z', c: COPPER },
        { d: 'M31 41C27 37 35 34 31 29M37 41C33 37 41 34 37 29', c: PAPER, w: 2, m: 'rw-steam' },
      ],
      [
        { d: 'M52 45H108', c: WOOD, w: 4 },
        { d: 'M55 32H63V43H55ZM92 31H103V43H92Z', c: SEA },
        { d: 'M67 28H76V43H67Z', c: BRICK },
        { d: 'M80 34H88V43H80ZM54.500 29H63.500V32H54.500ZM66.500 25H76.500V28H66.500Z', c: ROPE },
      ],
      [
        { d: 'M60 47V54M78 47V56M96 47V53', c: IRON, w: 2.6 },
        { d: `${dot(60, 59, 6)}${dot(96, 58, 6)}`, c: COPPER },
        { d: dot(78, 62.5, 7.5), c: IRON },
      ],
    ],
  },
  'hearth': {
    bay: [236, 170, 112, 100],
    levels: [
      [
        { d: 'M6 50H50V93H6Z', c: BRICK },
        { d: 'M14 93V70C14 58 42 58 42 70V93Z', c: INK },
        { d: 'M19 92C14 82 26 81 25 70C34 75 42 84 36 92Z', c: AMBER, m: 'rw-foot rw-flame' },
        { d: 'M24 92C22 87 27 86 27 81C32 84 34 89 31 92Z', c: PAPER, o: 0.85 },
        { d: 'M2 44H54V50H2Z', c: WOOD_DARK },
      ],
      [
        { d: 'M52 93V66C52 56 82 56 82 66V93Z', c: mix(SEA, INK, 30) },
        { d: 'M47 72C47 67 55 67 55 73V82H79V73C79 67 87 67 87 72V93H47Z', c: SEA },
      ],
      [
        { d: 'M66 20H106V47H66Z', c: WOOD },
        { d: 'M69.500 23.500H102.500V43.500H69.500Z', c: '#0F3A44' },
        { d: 'M75 39L83 37L93 32L87 28', c: AMBER, w: 1.6 },
        { d: `${dot(75, 39, 2.2)}${dot(83, 37, 2)}${dot(93, 32, 2)}${dot(87, 28, 2)}`, c: PAPER },
      ],
    ],
  },
};

/** Seats, in the order they fill: hearth armchair, galley stool, bunkroom hammock, glasshouse bench. */
export const PERCHES: readonly (readonly [number, number])[] = [[300, 244], [180, 246], [180, 142], [292, 148]];
