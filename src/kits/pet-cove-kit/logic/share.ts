// Sharing rules (spec 4.9): which category a kind belongs to, the privacy-protective defaults, an item's level.
import type { CareItem, CareKind, ShareCategory, ShareLevel } from '../types';

export const CARE_KINDS: readonly CareKind[] = [
  'goal', 'checkin', 'reflection', 'gratitude', 'reframe', 'breath', 'grounding', 'release', 'movement', 'sound',
  'focus', 'rest', 'winddown', 'kindness', 'ritual',
];
export const SHARE_LEVELS: readonly ShareLevel[] = ['me', 'sky', 'full'];
export const SHARE_CATEGORIES: readonly ShareCategory[] = ['goals', 'checkin', 'journal', 'calm', 'rituals', 'rest'];

const CATEGORY: Record<CareKind, ShareCategory> = {
  goal: 'goals', kindness: 'goals',
  checkin: 'checkin',
  reflection: 'journal', gratitude: 'journal', reframe: 'journal',
  breath: 'calm', grounding: 'calm', release: 'calm', movement: 'calm', sound: 'calm', focus: 'calm',
  winddown: 'rituals', ritual: 'rituals',
  rest: 'rest',
};

export function isCareKind(v: unknown): v is CareKind {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(CATEGORY, v);
}
export function isShareLevel(v: unknown): v is ShareLevel {
  return v === 'me' || v === 'sky' || v === 'full';
}
export function categoryOf(kind: CareKind): ShareCategory {
  return CATEGORY[kind];
}

/** Remembered per category in my private doc; these apply until I change them. */
export const SHARE_DEFAULTS: Readonly<Record<ShareCategory, ShareLevel>> = {
  goals: 'me', checkin: 'me', journal: 'me', calm: 'me', rest: 'me', rituals: 'full',
};

export function isRaftMode(mode: CareItem['mode']): boolean {
  return mode === 'parallel' || mode === 'either' || mode === 'side-by-side';
}
/** The share level every entry of an item gets. */
export function shareFor(item: Pick<CareItem, 'mode' | 'share'>): ShareLevel {
  if (item.mode === 'mine') return 'me';
  if (item.mode === 'mine-flagged') return item.share === 'full' ? 'full' : 'sky';
  return 'full';
}
/** Whether an item's document is private to its owner. */
export function itemIsPrivate(item: Pick<CareItem, 'mode' | 'share'>): boolean {
  return item.mode === 'mine' || (item.mode === 'mine-flagged' && item.share !== 'full');
}
