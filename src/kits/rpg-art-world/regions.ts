// The ten places as data: horizons, landmarks and motifs, all flat shapes. Coordinates are in the 360-wide backdrop box.
import type { MotifId, RegionId } from './types';

/** Colour roles. far, deep and pale are mixes of the region's own a and b, so a place never leaves its palette. */
export type Tone = 'a' | 'b' | 'c' | 'far' | 'deep' | 'pale' | 'stage' | 'paper' | 'amber';
export interface Shape { d: string; k: Tone; w?: number; o?: number }
export type HorizonId = 'sea-flat' | 'trunks' | 'marsh-low' | 'cliffs-right' | 'stacks' | 'pools' | 'mirror' | 'floes' | 'trench' | 'roots';

export const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const oval = (x: number, y: number, rx: number, ry: number): string => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
/** A cloud on a flat base, w units wide. */
const cloud = (x: number, y: number, w: number): string => `M${x} ${y}c${-w * 0.08} ${-w * 0.16} ${w * 0.1} ${-w * 0.26} ${w * 0.22} ${-w * 0.18}c${w * 0.06} ${-w * 0.2} ${w * 0.36} ${-w * 0.2} ${w * 0.42} ${-w * 0.02}c${w * 0.16} ${-w * 0.08} ${w * 0.36} ${w * 0.02} ${w * 0.3} ${w * 0.2}Z`;

/** What stands on the horizon, given its height. Drawn over the field and under the ground band. */
export const HORIZONS: Record<HorizonId, (h: number) => Shape[]> = {
  'sea-flat': (h) => [
    { d: dot(66, h - 92, 17), k: 'pale' },
    { d: `${cloud(212, h - 84, 62)}${cloud(18, h - 58, 40)}`, k: 'pale' },
    { d: `M-10 ${h - 30}C26 ${h - 54} 74 ${h - 52} 122 ${h - 30}ZM232 ${h - 30}C276 ${h - 48} 330 ${h - 58} 372 ${h - 30}Z`, k: 'far' },
    { d: `M0 ${h - 32}H360V${h + 10}H0Z`, k: 'b' },
    { d: `M28 ${h - 21}H70M112 ${h - 14}H140M210 ${h - 23}H262M306 ${h - 13}H340M170 ${h - 9}H196`, k: 'pale', w: 2.4, o: 0.6 },
  ],
  'trunks': (h) => [
    { d: `M60 0H84L80 ${h}H66ZM168 0H180V${h}H166ZM250 0H270L266 ${h}H252Z`, k: 'far' },
    { d: `M12 0H40C36 ${h * 0.4} 42 ${h * 0.7} 46 ${h + 6}H8C14 ${h * 0.6} 8 ${h * 0.3} 12 0ZM116 0H132C136 ${h * 0.5} 128 ${h * 0.8} 136 ${h + 6}H110C118 ${h * 0.7} 112 ${h * 0.4} 116 0ZM312 0H346C340 ${h * 0.4} 348 ${h * 0.7} 354 ${h + 6}H306C314 ${h * 0.6} 308 ${h * 0.3} 312 0Z`, k: 'b' },
    { d: `M40 ${h * 0.34}C58 ${h * 0.24} 66 ${h * 0.32} 74 ${h * 0.44}C58 ${h * 0.46} 46 ${h * 0.44} 40 ${h * 0.34}ZM116 ${h * 0.5}C100 ${h * 0.4} 92 ${h * 0.48} 84 ${h * 0.6}C98 ${h * 0.62} 110 ${h * 0.6} 116 ${h * 0.5}ZM132 ${h * 0.22}C150 ${h * 0.12} 158 ${h * 0.2} 164 ${h * 0.32}C150 ${h * 0.34} 138 ${h * 0.32} 132 ${h * 0.22}ZM312 ${h * 0.42}C292 ${h * 0.32} 284 ${h * 0.4} 276 ${h * 0.54}C292 ${h * 0.56} 306 ${h * 0.52} 312 ${h * 0.42}Z`, k: 'b' },
    { d: `M92 0H122L64 ${h + 4}H20ZM196 0H238L190 ${h + 4}H132ZM300 0H322L288 ${h + 4}H252Z`, k: 'c', o: 0.18 },
  ],
  'marsh-low': (h) => [
    { d: dot(286, h - 96, 15), k: 'pale' },
    { d: `M0 ${h - 26}C40 ${h - 44} 90 ${h - 36} 128 ${h - 24}C168 ${h - 38} 214 ${h - 32} 246 ${h - 22}C290 ${h - 40} 330 ${h - 34} 360 ${h - 28}V${h + 8}H0Z`, k: 'far' },
    { d: `M0 ${h - 8}C30 ${h - 20} 66 ${h - 16} 96 ${h - 6}C130 ${h - 16} 190 ${h - 14} 220 ${h - 4}C262 ${h - 18} 320 ${h - 14} 360 ${h - 6}V${h + 8}H0Z`, k: 'deep' },
    { d: `M-20 ${h - 62}H150M190 ${h - 46}H390M40 ${h - 24}H250`, k: 'b', w: 13, o: 0.3 },
    { d: `${dot(52, h - 34, 2.4)}${dot(148, h - 52, 2)}${dot(238, h - 70, 2.4)}${dot(326, h - 30, 2)}${dot(196, h - 24, 1.8)}`, k: 'c' },
  ],
  'cliffs-right': (h) => [
    { d: `${cloud(30, h - 76, 66)}${cloud(134, h - 104, 44)}`, k: 'pale' },
    { d: `M0 ${h - 18}H360V${h + 8}H0Z`, k: 'far' },
    { d: `M18 ${h - 9}H52M96 ${h - 11}H122M150 ${h - 6}H190`, k: 'b', w: 2.4, o: 0.7 },
    { d: `M224 ${h + 6}V${h - 34}L240 ${h - 38}V${h - 70}L262 ${h - 74}V${h - 108}L300 ${h - 114}L360 ${h - 110}V${h + 6}Z`, k: 'b' },
    { d: `M240 ${h - 38}H296M262 ${h - 74}H330M284 ${h - 14}H344M300 ${h - 52}H360M318 ${h - 92}H360`, k: 'a', w: 2.6, o: 0.75 },
    { d: `M250 ${h + 2}L286 ${h - 24}L262 ${h - 48}L304 ${h - 74}L286 ${h - 92}L306 ${h - 112}`, k: 'deep', w: 2.6 },
  ],
  'stacks': (h) => [
    { d: `M0 ${h - 16}H360V${h + 8}H0Z`, k: 'far' },
    { d: `M26 ${h + 4}L40 ${h - 92}L92 ${h - 84}L82 ${h + 4}ZM150 ${h + 4}L142 ${h - 62}L190 ${h - 68}L200 ${h + 4}ZM268 ${h + 4}L282 ${h - 112}L340 ${h - 104}L330 ${h + 4}Z`, k: 'b' },
    { d: `M38 ${h - 70}L89 ${h - 62}M34 ${h - 44}L87 ${h - 36}M30 ${h - 18}L84 ${h - 12}M145 ${h - 38}L193 ${h - 44}M148 ${h - 14}L197 ${h - 18}M279 ${h - 86}L338 ${h - 78}M276 ${h - 58}L335 ${h - 50}M272 ${h - 30}L332 ${h - 24}`, k: 'far', w: 3 },
    { d: `M56 ${h - 84}L72 ${h - 82}M58 ${h - 28}L70 ${h - 27}M164 ${h - 28}L176 ${h - 30}M304 ${h - 70}L318 ${h - 68}M300 ${h - 98}L314 ${h - 96}`, k: 'c', w: 4 },
    { d: `M10 ${h - 5}H60M112 ${h - 8}H142M214 ${h - 5}H258`, k: 'pale', w: 2.4, o: 0.6 },
  ],
  'pools': (h) => [
    { d: `M70 ${h}L138 ${h - 78}C146 ${h - 84} 158 ${h - 84} 166 ${h - 78}L248 ${h}ZM234 ${h}L296 ${h - 50}C304 ${h - 56} 314 ${h - 54} 320 ${h - 48}L372 ${h}Z`, k: 'far' },
    { d: `M138 ${h - 78}C146 ${h - 84} 158 ${h - 84} 166 ${h - 78}L170 ${h - 74}C160 ${h - 70} 158 ${h - 60} 152 ${h - 66}C148 ${h - 56} 142 ${h - 70} 134 ${h - 73}Z`, k: 'c' },
    { d: `M0 ${h - 12}C80 ${h - 20} 280 ${h - 20} 360 ${h - 12}V${h + 8}H0Z`, k: 'deep' },
    { d: `${oval(52, h - 4, 40, 6)}${oval(154, h - 8, 28, 4)}${oval(246, h - 6, 34, 5)}${oval(334, h - 3, 30, 5)}`, k: 'b' },
    { d: `M40 ${h - 16}C32 ${h - 30} 50 ${h - 38} 42 ${h - 54}M66 ${h - 14}C60 ${h - 24} 74 ${h - 32} 66 ${h - 44}M246 ${h - 16}C238 ${h - 30} 256 ${h - 42} 246 ${h - 60}M334 ${h - 14}C326 ${h - 26} 342 ${h - 36} 334 ${h - 50}`, k: 'paper', w: 5, o: 0.26 },
  ],
  'mirror': (h) => [
    { d: dot(262, h - 66, 20), k: 'b' },
    { d: `${cloud(34, h - 52, 88)}${cloud(170, h - 94, 56)}`, k: 'b' },
    { d: `M120 ${h}L126 ${h - 9}H176L184 ${h}ZM146 ${h - 12}V${h - 46}L122 ${h - 14}ZM151 ${h - 12}V${h - 40}L172 ${h - 14}ZM292 ${h}L296 ${h - 6}H326L331 ${h}ZM310 ${h - 9}V${h - 30}L296 ${h - 10}Z`, k: 'c' },
  ],
  'floes': (h) => [
    { d: `M-10 ${h - 96}C60 ${h - 142} 120 ${h - 72} 200 ${h - 108}C260 ${h - 136} 310 ${h - 96} 370 ${h - 128}V${h - 100}C310 ${h - 70} 262 ${h - 110} 202 ${h - 82}C126 ${h - 48} 64 ${h - 112} -10 ${h - 66}Z`, k: 'c', o: 0.34 },
    { d: `M-10 ${h - 70}C70 ${h - 104} 130 ${h - 44} 210 ${h - 74}C270 ${h - 96} 320 ${h - 62} 370 ${h - 86}V${h - 74}C316 ${h - 48} 268 ${h - 82} 210 ${h - 60}C130 ${h - 32} 66 ${h - 88} -10 ${h - 54}Z`, k: 'b', o: 0.24 },
    { d: `M10 ${h}L22 ${h - 16}L62 ${h - 20}L84 ${h - 8}L80 ${h}ZM98 ${h}L112 ${h - 34}L136 ${h - 42}L160 ${h - 12}L164 ${h}ZM184 ${h}L190 ${h - 10}L226 ${h - 12}L236 ${h}ZM248 ${h}L262 ${h - 26}L292 ${h - 30}L306 ${h}ZM318 ${h}L324 ${h - 14}L350 ${h - 16}L366 ${h}Z`, k: 'b' },
    { d: `M22 ${h - 16}L46 ${h - 9}L84 ${h - 8}M112 ${h - 34}L128 ${h - 14}L160 ${h - 12}M262 ${h - 26}L280 ${h - 12}L302 ${h - 10}`, k: 'far', w: 2.6 },
    { d: `${dot(40, h - 122, 1.6)}${dot(148, h - 128, 1.4)}${dot(236, h - 118, 1.6)}${dot(318, h - 58, 1.4)}${dot(92, h - 46, 1.4)}`, k: 'paper' },
  ],
  'trench': (h) => [
    { d: `M0 0H70C58 ${h * 0.24} 92 ${h * 0.4} 74 ${h * 0.62}C64 ${h * 0.8} 96 ${h * 0.92} 112 ${h + 6}H0ZM360 0H284C300 ${h * 0.2} 262 ${h * 0.42} 284 ${h * 0.6}C296 ${h * 0.78} 262 ${h * 0.9} 246 ${h + 6}H360Z`, k: 'far' },
    { d: `M52 ${h * 0.36}H96L88 ${h * 0.44}H56ZM44 ${h * 0.7}H92L82 ${h * 0.78}H48ZM264 ${h * 0.3}H312L306 ${h * 0.38}H270ZM268 ${h * 0.68}H320L314 ${h * 0.76}H276Z`, k: 'b' },
    { d: `M78 ${h * 0.36}C78 ${h * 0.24} 92 ${h * 0.22} 92 ${h * 0.3}M66 ${h * 0.7}C66 ${h * 0.56} 82 ${h * 0.54} 82 ${h * 0.62}M284 ${h * 0.3}C284 ${h * 0.18} 270 ${h * 0.16} 270 ${h * 0.24}M300 ${h * 0.68}C300 ${h * 0.54} 284 ${h * 0.52} 284 ${h * 0.6}`, k: 'b', w: 2.4 },
    { d: `${dot(92, h * 0.33, 11)}${dot(82, h * 0.65, 11)}${dot(270, h * 0.27, 11)}${dot(284, h * 0.63, 11)}`, k: 'c', o: 0.2 },
    { d: `${dot(92, h * 0.33, 4.4)}${dot(82, h * 0.65, 4.4)}${dot(270, h * 0.27, 4.4)}${dot(284, h * 0.63, 4.4)}`, k: 'c' },
  ],
  'roots': (h) => [
    { d: `M84 0C96 ${h * 0.4} 60 ${h * 0.6} 78 ${h + 6}M226 0C214 ${h * 0.3} 250 ${h * 0.6} 232 ${h + 6}`, k: 'far', w: 16 },
    { d: `M20 0H66C62 ${h * 0.34} 34 ${h * 0.6} 44 ${h + 6}H18C10 ${h * 0.6} 34 ${h * 0.3} 20 0ZM138 0H184C186 ${h * 0.3} 160 ${h * 0.5} 166 ${h + 6}H142C132 ${h * 0.6} 150 ${h * 0.3} 138 0ZM286 0H338C332 ${h * 0.3} 316 ${h * 0.5} 330 ${h + 6}H302C292 ${h * 0.6} 306 ${h * 0.3} 286 0Z`, k: 'b' },
    { d: `M52 ${h * 0.4}C76 ${h * 0.5} 88 ${h * 0.7} 96 ${h + 4}M166 ${h * 0.42}C192 ${h * 0.5} 200 ${h * 0.76} 198 ${h + 4}M304 ${h * 0.44}C282 ${h * 0.54} 270 ${h * 0.74} 266 ${h + 4}`, k: 'b', w: 8 },
    { d: `M36 0C44 ${h * 0.3} 26 ${h * 0.6} 30 ${h}M160 0C164 ${h * 0.3} 146 ${h * 0.6} 152 ${h}M312 0C316 ${h * 0.3} 304 ${h * 0.6} 314 ${h}`, k: 'far', w: 2.4, o: 0.6 },
    { d: `${dot(112, h * 0.5, 3.6)}${dot(216, h * 0.36, 3)}${dot(250, h * 0.7, 3.6)}${dot(94, h * 0.26, 2.6)}`, k: 'c' },
  ],
};

/** The big thing you came to see. Drawn around its own foot, about 150 wide and 100 high. */
export const LANDMARKS: Partial<Record<RegionId, readonly Shape[]>> = {
  // The harbor wall, its three bollards, and the Ropewalk's long roof.
  'pebble-harbor': [
    { d: 'M-70 -14V-46H70V-14Z', k: 'pale' },
    { d: 'M-82 -44L-66 -76H66L82 -44Z', k: 'c' },
    { d: 'M-60 -76V-92H-46V-76Z', k: 'c' },
    { d: 'M-73 -60H73M-40 -76L-46 -44M0 -76V-44M40 -76L46 -44', k: 'pale', w: 2, o: 0.4 },
    { d: 'M-54 -36H-42V-26H-54ZM-30 -36H-18V-26H-30ZM-6 -36H6V-14H-6ZM18 -36H30V-26H18ZM42 -36H54V-26H42Z', k: 'amber' },
    { d: 'M-96 -15H96V2H-96Z', k: 'deep' },
    { d: 'M-96 -9H96M-70 -15V-9M-30 -9V2M14 -15V-9M50 -9V2', k: 'b', w: 1.6 },
    { d: 'M-64 -15V-22C-64 -27 -54 -27 -54 -22V-15ZM-6 -15V-22C-6 -27 4 -27 4 -22V-15ZM54 -15V-22C54 -27 64 -27 64 -22V-15Z', k: 'deep' },
  ],
  // A ring of stones, and an arch somebody still clips.
  'greenhush': [
    { d: 'M-52 0C-56 -46 -40 -92 0 -92C40 -92 56 -46 52 0H34C38 -42 26 -72 0 -72C-26 -72 -38 -42 -34 0Z', k: 'b' },
    { d: 'M-50 -40C-62 -46 -64 -58 -58 -64C-50 -60 -46 -52 -50 -40ZM-34 -76C-42 -88 -38 -98 -30 -100C-26 -92 -26 -84 -34 -76ZM2 -90C0 -104 8 -110 16 -108C18 -100 12 -92 2 -90ZM38 -72C50 -80 58 -76 60 -68C54 -62 46 -62 38 -72ZM52 -34C62 -40 70 -36 70 -28C64 -22 56 -24 52 -34Z', k: 'b' },
    { d: 'M-24 0C-22 -34 -14 -54 0 -54C14 -54 22 -34 24 0Z', k: 'c', o: 0.3 },
    { d: 'M-86 2C-88 -10 -78 -16 -70 -12C-62 -10 -62 0 -64 2ZM-22 4C-22 -6 -12 -8 -6 -4C-2 -2 -2 2 -4 4ZM10 4C10 -8 22 -10 28 -4C32 0 30 4 28 4ZM62 2C60 -12 72 -18 82 -12C90 -8 90 0 88 2Z', k: 'pale' },
  ],
  // Three stalls on stilts, one string of lights.
  'the-mutterings': [
    { d: 'M-74 0V-30M-42 0V-30M-18 0V-38M18 0V-38M42 0V-28M76 0V-28', k: 'deep', w: 4 },
    { d: 'M-80 -30H-36V-54H-80ZM-24 -38H24V-66H-24ZM36 -28H82V-52H36Z', k: 'deep' },
    { d: 'M-86 -52L-78 -70H-38L-30 -52ZM-30 -64L-20 -86H20L30 -64ZM30 -50L38 -68H80L88 -50Z', k: 'b' },
    { d: 'M-72 -48H-44V-37H-72ZM-15 -58H15V-46H-15ZM45 -46H74V-35H45Z', k: 'amber', o: 0.85 },
    { d: 'M-58 -70Q-30 -58 0 -86Q32 -62 60 -68Q84 -62 100 -76', k: 'deep', w: 1.8 },
    { d: `${dot(-44, -65, 3)}${dot(-24, -68, 3)}${dot(16, -73, 3)}${dot(38, -66.5, 3)}${dot(80, -67, 3)}`, k: 'c' },
  ],
  // The post tower. The wind-sock is the only thing up here that agrees with the wind.
  'tin-whistle-cliffs': [
    { d: 'M-14 0L-9 -74H9L14 0Z', k: 'b' },
    { d: 'M-16 -74H16V-90H-16Z', k: 'deep' },
    { d: 'M-20 -90L0 -106L20 -90Z', k: 'c' },
    { d: 'M-10 -86H-2V-78H-10ZM2 -86H10V-78H2Z', k: 'amber' },
    { d: 'M-12 -24L12 -30M-10 -48L10 -53', k: 'c', w: 6 },
    { d: 'M0 -106V-124', k: 'deep', w: 2.6 },
    { d: 'M0 -124L34 -119V-111L0 -112Z', k: 'c' },
    { d: 'M12 -122V-112M23 -120V-111', k: 'b', w: 4 },
    { d: 'M-4 0V-14C-4 -19 4 -19 4 -14V0Z', k: 'deep' },
    { d: 'M-26 2V-10H-14V2ZM16 2V-7H26V2Z', k: 'deep' },
  ],
};

export interface MotifArt { d: string; /** a line of this width instead of a fill */ w?: number; /** 1: free to turn, 0: grows upright */ turn: 0 | 1; sky?: boolean }
/** One small repeating shape per place, about 20 units, centred. */
export const MOTIFS: Record<MotifId, MotifArt> = {
  pebbles: { d: 'M-9 2C-10 -5 -2 -8 4 -6C11 -4 11 4 5 6C-1 8 -8 8 -9 2Z', turn: 1 },
  fronds: { d: 'M0 12C-11 4 -9 -6 0 -13C9 -6 11 4 0 12ZM0 16V-7', w: 1.6, turn: 0 },
  reeds: { d: 'M0 14V-2M-3 -3V-10C-3 -14 3 -14 3 -10V-3C3 0 -3 0 -3 -3Z', w: 1.8, turn: 0 },
  bunting: { d: 'M-14 -5Q0 1 14 -5L11 5L6 -3L1 8L-3 -2L-9 5Z', turn: 0, sky: true },
  shelves: { d: 'M-10 -8H10V8H-10ZM-4 -8V8M1 -8V8M6 -8V8', w: 2, turn: 1 },
  steam: { d: 'M2 12C-8 5 7 1 -1 -5C-5 -8 1 -12 3 -13', w: 3.2, turn: 0, sky: true },
  ripples: { d: 'M-12 3Q0 -7 12 3M-7 7Q0 1 7 7', w: 2.4, turn: 0 },
  floes: { d: 'M-11 3L-7 -6L4 -8L11 -1L6 7Z', turn: 1 },
  lamps: { d: 'M-4 13C-5 2 -4 -8 4 -8V-4M1 0A3.600 3.600 0 1 0 7 0A3.600 3.600 0 1 0 1 0Z', w: 2.2, turn: 0 },
  roots: { d: 'M-3 -13C2 -5 -4 0 -2 13M-1 0C4 2 7 6 7 12', w: 3.4, turn: 0 },
};

export interface RegionArt { horizon: HorizonId; landmark?: 'left' | 'right' }
/** Where the small battle landmark stands; the scene variant always puts it centre right. */
export const REGION_ART: Record<RegionId, RegionArt> = {
  'pebble-harbor': { horizon: 'sea-flat', landmark: 'right' },
  'greenhush': { horizon: 'trunks', landmark: 'right' },
  'the-mutterings': { horizon: 'marsh-low', landmark: 'left' },
  'tin-whistle-cliffs': { horizon: 'cliffs-right', landmark: 'left' },
  'ledger-shoals': { horizon: 'stacks' },
  'emberglass-springs': { horizon: 'pools' },
  'the-becalm': { horizon: 'mirror' },
  'winterline': { horizon: 'floes' },
  'belowdecks': { horizon: 'trench' },
  'the-first-mooring': { horizon: 'roots' },
};
