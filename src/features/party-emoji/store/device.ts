// Two small things this phone remembers. Losing either changes nothing (spec 5.6).
import { KEY, RECENT_MAX } from '../config';
import { isKey } from '../content/keyboard';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode, blocked storage
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // full or blocked: the next visit starts without it
  }
}

export function recentKeys(): string[] {
  try {
    const list: unknown = JSON.parse(read(KEY.recent) ?? '[]');
    return Array.isArray(list) ? list.filter((e): e is string => typeof e === 'string' && isKey(e)).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
export const rememberKey = (e: string): void => write(KEY.recent, JSON.stringify([e, ...recentKeys().filter((r) => r !== e)].slice(0, RECENT_MAX)));

export const throwbackClosed = (today: string): boolean => read(KEY.throwback) === today;
export const closeThrowback = (today: string): void => write(KEY.throwback, today);
