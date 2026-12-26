// Small things this phone remembers for itself. Private mode and full disks are fine: it just forgets.
import { FILTERS, SORTS } from './logic/bag';
import type { Filter, SortBy } from './logic/bag';

const VIEW = 'rpg-gear.view';
const TIDY = 'rpg-gear.tidyHidden';
const note = (uid: string): string => `rpg-gear.note.${uid}`;

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* not worth a word */ }
}

export interface ViewPrefs { sort: SortBy; filters: Filter[] }
export function readView(): ViewPrefs {
  try {
    const v = JSON.parse(read(VIEW) ?? '{}') as Partial<ViewPrefs> | null;
    return { sort: SORTS.find((s) => s === v?.sort) ?? 'new', filters: FILTERS.filter((f) => Array.isArray(v?.filters) && v.filters.includes(f)) };
  } catch { return { sort: 'new', filters: [] }; }
}
export const writeView = (v: ViewPrefs): void => write(VIEW, JSON.stringify(v));

export const readNote = (uid: string): string => read(note(uid)) ?? '';
export const writeNote = (uid: string, text: string): void => write(note(uid), text === '' ? null : text);

export const readTidyHidden = (): string | null => read(TIDY);
export const writeTidyHidden = (day: string): void => write(TIDY, day);
