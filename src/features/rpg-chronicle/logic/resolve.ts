// Where an entry lives in the book: the answer to rpgLinks.yarn(id) (spec 4.9).
import type { Facts } from './facts';

const seg = encodeURIComponent;
export const chapterPath = (chapterId: string): string => `/c/${seg(chapterId)}`;
export const entryPath = (chapterId: string, entryId: string): string => `${chapterPath(chapterId)}/e/${seg(entryId)}`;
export const scenePath = (chapterId: string, runId: string): string => `${chapterPath(chapterId)}/s/${seg(runId)}`;
export const splicePath = (id: string): string => `/splices/${seg(id)}`;
export const slotPath = (family: string, tier: number): string => `/settled/${seg(family)}/${tier}`;

export function resolveEntry(f: Facts): string {
  if (f.kind === 'splice.first' && f.splice !== undefined) return splicePath(f.splice);
  if ((f.kind === 'run.scene' || f.kind === 'run.tieup') && f.runId !== undefined) return scenePath(f.chapterId, f.runId);
  return f.chapterId ? entryPath(f.chapterId, f.id) : '/c';
}

/** The nearest screen above an address that has none of its own. */
export function parentOf(path: string): string {
  const [first, second] = path.split('/').filter(Boolean);
  if (first === 'c') return second && path.split('/').filter(Boolean).length > 2 ? `/c/${second}` : '/c';
  if (first === 'splices' || first === 'settled') return `/${first}`;
  return '/';
}
