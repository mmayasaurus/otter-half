// Which of the settings documents are mine, and what is switched off for a bottle. Pure; the Worker gets `classOn` with
// the routing table.
import type { MemberId, Notice, NotifyPrefs, NotifyPrefsDoc } from '../types';

interface Written { id: string; data: NotifyPrefsDoc; createdBy?: MemberId }

/**
 * Anybody aboard can write a document under any id, so an id says who the settings are for, not who made them. Mine are
 * the ones I made; with several (two phones that started at sea) the newest speaks, and the smaller id on a tie.
 */
export function ownPrefs<T extends Written>(docs: readonly T[], me: MemberId): T | undefined {
  let best: T | undefined;
  for (const doc of docs) {
    if (doc.id !== me && !doc.id.startsWith(`${me}.`)) continue;
    if ((doc.createdBy ?? me) !== me || doc.data?.v !== 1) continue;
    const newer = (doc.data.updatedAt ?? 0) - (best?.data.updatedAt ?? 0);
    if (!best || newer > 0 || (newer === 0 && doc.id < best.id)) best = doc;
  }
  return best;
}

/** Is this bottle's class switched on: at large, and for the group its module belongs to? */
export function classOn(prefs: Pick<NotifyPrefs, 'classes' | 'muted'>, n: Pick<Notice, 'cls'> & { moduleId?: string }): boolean {
  if (prefs.classes[n.cls] === false) return false;
  const { moduleId } = n;
  if (!moduleId || !prefs.muted) return true;
  return !Object.entries(prefs.muted).some(([prefix, off]) =>
    prefix !== '' && moduleId.startsWith(prefix) && Array.isArray(off) && off.includes(n.cls));
}
