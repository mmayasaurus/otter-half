// The unfinished check-in, kept on this device only (spec 3.2). Ignored after two hours.
import { del, get, set } from 'idb-keyval';
import { now } from '@/core/sdk';
import type { ShareLevel, WishChip } from './types';

const KEY = 'pet-checkin.draft';
export const DRAFT_TTL_MS = 2 * 60 * 60 * 1000;

export interface Draft {
  x: number;
  y: number;
  word?: string;
  wordCustom?: boolean;
  tags: string[];
  note: string;
  share: ShareLevel;
  /** The dial was turned by hand, so the starting rule no longer moves it. */
  dialTouched: boolean;
  wish: WishChip;
  oneThing: string;
  includeNote: boolean;
  /** only asked on the first Fluff-Up of a day */
  intent?: string;
}
interface Stored { me: string; at: number; draft: Draft }

export const emptyDraft = (share: ShareLevel): Draft =>
  ({ x: 0, y: 0, tags: [], note: '', share, dialTouched: false, wish: 'nothing', oneThing: '', includeNote: true });

/** Something worth asking about before it is thrown away. */
export const hasWritten = (d: Draft): boolean => Boolean(d.word || d.tags.length || d.note.trim() || d.intent);

export function usable(stored: unknown, me: string, at: number): Draft | null {
  const s = stored as Partial<Stored> | undefined;
  if (!s || s.me !== me || typeof s.at !== 'number' || at - s.at > DRAFT_TTL_MS || at < s.at - 60_000) return null;
  const d = s.draft;
  if (!d || typeof d.x !== 'number' || typeof d.y !== 'number' || !Array.isArray(d.tags)) return null;
  return { ...emptyDraft('me'), ...d };
}

export async function loadDraft(me: string): Promise<Draft | null> {
  try {
    return usable(await get(KEY), me, now());
  } catch {
    return null; // no storage on this device: the draft simply does not survive a reload
  }
}
export const saveDraft = (me: string, draft: Draft): Promise<void> =>
  set(KEY, { me, at: now(), draft } satisfies Stored).catch(() => undefined);
export const clearDraft = (): Promise<void> => del(KEY).catch(() => undefined);
