// The little picture inside each stamp: line art in a 40 × 40 box, drawn with one path so it takes the stamp's ink.
import type { ModuleId } from '@/kits/table-core-kit';

const o = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
/** A filled-looking spot: a ring so small that the pen closes it. */
const dot = (x: number, y: number): string => o(x, y, 0.9);
const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}Z`;
const WAVES = 'M4 34c4-4 8-4 12 0s8 4 12 0 6-3 8-2';

export const MOTIFS: Record<ModuleId, string> = {
  // boards
  'table-four-in-a-row': [o(8, 32, 4), o(16, 24, 4), o(24, 16, 4), o(32, 8, 4), 'M4 38h32M28 30h8M34 24v8'].join(''),
  'table-reversi': [o(20, 20, 14), 'M20 6a14 14 0 0 0 0 28M12 12v16M16 8v24M31 5l4 4-4 4M9 35l-4-4 4-4'].join(''),
  'table-mancala': ['M3 14c0-4 3-6 7-6h20c4 0 7 2 7 6v12c0 4-3 6-7 6H10c-4 0-7-2-7-6Z', o(11, 20, 4), o(20, 20, 4), o(29, 20, 4), dot(20, 4), dot(25, 3), dot(30, 4)].join(''),
  'table-dots-boxes': [dot(6, 6), dot(20, 6), dot(34, 6), dot(6, 20), dot(20, 20), dot(34, 20), dot(6, 34), dot(20, 34), dot(34, 34), 'M9 6h8M6 9v8M9 20h8M20 9v8M23 20h8M34 23v8'].join(''),
  'table-checkers': ['M6 24c0 3 6 5 14 5s14-2 14-5v-5c0-3-6-5-14-5S6 16 6 19ZM6 19c0 3 6 5 14 5s14-2 14-5', 'M10 9C14 2 26 2 30 9M30 9l1-5M30 9l-5-1'].join(''),
  'table-chess': 'M11 34h18M13 34c0-6 3-9 4-14h6c1 5 4 8 4 14M12 20h16M13 20V9h4v3h6V9h4v11M20 25v4',
  'table-sea-battle': ['M5 24h30l-4 8H10ZM20 24V7M20 9l10 9H20M8 6h6M27 5h7M4 12h6', 'M4 37c4-3 8-3 11 0s8 3 11 0 7-3 10-1'].join(''),
  'table-code-breaker': [o(14, 14, 8), 'M20 20l15 15M30 30l4-4M26 26l3-3', dot(14, 14)].join(''),
  'table-backgammon': 'M4 5l4 18 4-18M16 5l4 14 4-14M28 5l4 18 4-18M4 35l4-8 4 8M28 35l4-8 4 8M16 35l4-12 4 12M3 35h34M3 5h34',
  'table-gomoku': ['M6 3v34M20 3v34M34 3v34M3 20h34', o(6, 6, 3), o(13, 13, 3), o(20, 20, 3), o(27, 27, 3), o(34, 34, 3)].join(''),
  'table-ultimate-ttt': 'M14 4v32M26 4v32M4 14h32M4 26h32M16 16l8 8M24 16l-8 8M8 6v6M5 9h6M31 28v6M28 31h6',
  'table-morris': [box(4, 4, 32, 32), box(10, 10, 20, 20), box(16, 16, 8, 8), 'M20 4v12M20 24v12M4 20h12M24 20h12'].join(''),
  'table-go': ['M12 4v32M28 4v32M4 12h32M4 28h32', o(12, 12, 5), o(28, 12, 5), o(28, 28, 5)].join(''),
  'table-hex': 'M20 3l7 4v8l-7 4-7-4V7ZM13 15l-7 4v8l7 4 7-4v-8M27 15l7 4v8l-7 4-7-4M20 31v6',
  'table-race': ['M6 34C6 22 34 28 34 16S14 14 14 6', o(14, 6, 3), o(6, 34, 3), 'M24 34h10M29 29v10M27 8l5-3v8'].join(''),
  // cards and tiles
  'table-gin-rummy': 'M8 12l12-4 7 21-12 4ZM20 8l12 4-6 18M14 17l3 6M12 21l7-1',
  'table-golf': 'M12 35V5l16 5-16 6M4 35c5-3 27-3 32 0M24 28a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  'table-cribbage': [box(4, 12, 32, 16), dot(9, 17), dot(15, 17), dot(21, 17), dot(27, 17), dot(9, 23), dot(15, 23), dot(21, 23), dot(27, 23), 'M32 23V7M29 7h6'].join(''),
  'table-crazy-eights': [o(20, 13, 7), o(20, 27, 8.5), 'M4 8l4 4M36 8l-4 4M4 34l4-4M36 34l-4-4'].join(''),
  'table-dominoes': [box(4, 11, 32, 18), 'M20 11v18', dot(9, 16), dot(15, 24), dot(25, 16), dot(31, 24), dot(28, 20), dot(25, 24), dot(31, 16)].join(''),
  'table-go-fish': ['M5 20c6-10 18-10 25 0-7 10-19 10-25 0ZM30 20l6-6v12Z', dot(12, 18), 'M19 14c3 3 3 9 0 12M34 5v3M30 3v3'].join(''),
  'table-speed': 'M16 8h16l-6 24H10ZM3 14h7M2 20h6M3 26h4M24 13l-6 8h5l-4 7',
  'table-rummy': 'M5 13h9v20H5ZM16 9h9v20h-9ZM27 5h9v20h-9ZM8 18h3M19 14h3M30 10h3M8 37h22',
  // dice
  'table-yacht': ['M4 28h32c-2 5-5 8-9 8H13c-4 0-7-3-9-8ZM19 28V4l13 18H19M15 10 8 23h7', dot(14, 32), dot(20, 32), dot(26, 32)].join(''),
  'table-ten-thousand': [box(5, 17, 17, 17), dot(9.5, 21.5), dot(13.5, 25.5), dot(17.5, 29.5), 'M22 8l12 4-4 12-6-2M20 14l2-6M26 13l3 1'].join(''),
  'table-liars-dice': ['M10 6h20l4 22H6ZM6 28c4 3 24 3 28 0M12 11h16', box(16, 31, 7, 7), dot(19.5, 34.5)].join(''),
  'table-shut-the-box': 'M4 34h32V20H4ZM7 20V6h5v14M15 20V6h5v14M31 20l5-13M23 20h5l6-11M9 11h1M17 11h1',
  'table-deciders': [o(20, 16, 11), o(20, 16, 7), 'M8 36c8-4 16-4 24 0M20 12v8M17 14l3-2'].join(''),
};
/** For a game newer than this version of the hub. */
export const PLAIN_MOTIF = WAVES + o(20, 16, 9);
