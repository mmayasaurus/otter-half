// The sixteen fixed illustration palettes (spec 6.7). Slots: a main, b secondary, c accent, d outline, e highlight.
import type { Palette, PaletteId } from '../types';

const p = (a: string, b: string, c: string, d: string, e: string): Palette =>
  ({ a: `#${a}`, b: `#${b}`, c: `#${c}`, d: `#${d}`, e: `#${e}` });

export const PALETTES: Readonly<Record<PaletteId, Palette>> = {
  driftwood: p('B08968', 'DDB892', '7F5539', '4A3426', 'F1E3CF'),
  kelp: p('4F7F5B', '86A873', 'C9B458', '24452F', 'DDEBC8'),
  sand: p('E6CFA3', 'F3E4C2', 'C89F6B', '6E5636', 'FFF6E0'),
  coral: p('EE7F6D', 'F7B09C', 'C9503F', '6B2A22', 'FFE3D8'),
  pearl: p('D9D0EC', 'EFEAF8', 'A996D6', '4B3F6B', 'FBF8FF'),
  storm: p('6E8094', 'A9B7C6', '3F5266', '24303D', 'E3EAF1'),
  lantern: p('F4B942', 'FBE08A', 'E0872B', '6A4312', 'FFF4CC'),
  seaglass: p('7CC6B2', 'B8E3D6', '3F9C8A', '1F5148', 'E9F8F2'),
  moss: p('7A9A4E', 'A9C27A', '54702F', '2F3F1B', 'E6F0CF'),
  ember: p('C8553D', 'E89B6C', '8F2D1F', '4A1710', 'FBE1CF'),
  midnight: p('2F3E63', '5A6C9A', 'F2C14E', '141C33', 'C9D4F0'),
  reed: p('C2B280', 'E0D6AE', '8D7B45', '4C4222', 'F6F1DA'),
  shellpink: p('E9B7B0', 'F6D9D2', 'C9837B', '6A3B37', 'FFF1EE'),
  slate: p('7B8589', 'AEB6B8', '51595C', '2A2F31', 'E6EAEB'),
  foam: p('CFE6EA', 'EAF5F6', '8FC1CB', '2F5560', 'F8FDFD'),
  sunwarm: p('F2A65A', 'F8D08B', 'D9772B', '6B3A12', 'FFF0D6'),
};

export const PALETTE_IDS = Object.keys(PALETTES) as PaletteId[];

const NAMES: Record<PaletteId, string> = {
  driftwood: 'Driftwood', kelp: 'Kelp', sand: 'Sand', coral: 'Coral', pearl: 'Pearl', storm: 'Storm',
  lantern: 'Lantern', seaglass: 'Seaglass', moss: 'Moss', ember: 'Ember', midnight: 'Midnight', reed: 'Reed',
  shellpink: 'Shellpink', slate: 'Slate', foam: 'Foam', sunwarm: 'Sunwarm',
};

/** Display name of a palette, used for tint variants ("Storm", "Seaglass"). */
export function paletteName(id: PaletteId): string {
  return NAMES[id];
}

export function isPaletteId(id: unknown): id is PaletteId {
  return typeof id === 'string' && Object.prototype.hasOwnProperty.call(PALETTES, id);
}
