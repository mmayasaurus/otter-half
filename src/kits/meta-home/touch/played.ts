// Touch ids this phone has already played: in memory, with the newest few kept for a reload of the same tab.
import { HOME } from '../config';

const KEY = 'meta-home.played';

function read(): string[] {
  try {
    const raw: unknown = JSON.parse(globalThis.sessionStorage?.getItem(KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return []; // storage blocked or unreadable: memory alone still dedupes this session
  }
}

let ids: Set<string> | null = null;
const all = (): Set<string> => (ids ??= new Set(read()));

export const played = {
  has: (id: string): boolean => all().has(id),
  add(id: string): void {
    const set = all();
    if (set.has(id)) return;
    set.add(id);
    try {
      globalThis.sessionStorage?.setItem(KEY, JSON.stringify([...set].slice(-HOME.PLAYED_IDS_KEEP)));
    } catch {
      // storage full or blocked: see read()
    }
  },
  set: (): ReadonlySet<string> => all(),
};
