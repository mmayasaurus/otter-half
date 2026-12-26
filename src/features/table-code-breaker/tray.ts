// The four slots a code is built in (spec 4.6). Pure.
import type { Code } from './rules';

export interface Tray {
  slots: (number | null)[];
  /** The slot the next thing goes to; null: the first empty one. */
  at: number | null;
}
export type TrayAction = { t: 'place'; sym: number } | { t: 'tap'; slot: number } | { t: 'back' } | { t: 'fill'; code: readonly number[] } | { t: 'clear' };

export const emptyTray = (slots: number): Tray => ({ slots: Array.from({ length: slots }, () => null), at: null });
/** The finished code, or null while a slot is empty. */
export const codeOf = (tray: Tray): Code | null => (tray.slots.includes(null) ? null : (tray.slots as Code));
export const isEmpty = (tray: Tray): boolean => tray.slots.every((s) => s === null);
/** Where the next thing lands; −1 when all are taken. */
export const nextSlot = (tray: Tray): number => tray.at ?? tray.slots.indexOf(null);

const withSlot = (tray: Tray, i: number, value: number | null): (number | null)[] => tray.slots.map((s, k) => (k === i ? value : s));

export function trayReducer(tray: Tray, a: TrayAction): Tray {
  switch (a.t) {
    case 'place': {
      const i = nextSlot(tray);
      return i < 0 ? tray : { slots: withSlot(tray, i, a.sym), at: null };
    }
    case 'tap':
      return { slots: withSlot(tray, a.slot, null), at: a.slot };
    case 'back': {
      const last = tray.slots.findLastIndex((s) => s !== null);
      return last < 0 ? tray : { slots: withSlot(tray, last, null), at: null };
    }
    case 'fill':
      return { slots: tray.slots.map((_, i) => a.code[i] ?? null), at: null };
    case 'clear':
      return emptyTray(tray.slots.length);
  }
}
