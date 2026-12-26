// Waymarks: what may be written, how it is cleaned, and when a folded note opens.
import type { ExpeditionMap, MemberId } from '@/kits/rpg-engine';
import { nodeOf } from './map';
import type { WaymarkDoc } from './types';

export const TEXT_MAX = 120;
export const COUNT_FROM = 100;
export const PER_AUTHOR = 12;

// Controls, zero-width marks and direction overrides. Joiners stay: they hold emoji families together.
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028\u2029\ufeff\u202a-\u202e\u2066-\u2069]/g;

export const lengthOf = (s: string): number => Array.from(s).length;
/** Plain text on one line, at most 120 characters. */
export function cleanText(raw: string): string {
  const flat = raw.normalize('NFC').replace(/[\t\n\r\u2028\u2029]+/g, ' ').replace(HIDDEN, '').replace(/ {2,}/g, ' ').trim();
  return Array.from(flat).slice(0, TEXT_MAX).join('').trim();
}

export const waymarkId = (expId: string, nodeId: string, from: MemberId): string => `${expId}.${nodeId}.${from}`;

/** The row the couple has reached: where they stand, or the stop that is open. */
export function reachedRow(e: { map: ExpeditionMap; at: string | null; openNodeId: string | null; status?: string }): number {
  const row = Math.max(nodeOf(e.map, e.at)?.row ?? -1, nodeOf(e.map, e.openNodeId)?.row ?? -1);
  return e.status === 'done' ? Infinity : row;
}
/** May this reader see the text? The author always may. */
export const isOpen = (w: Pick<WaymarkDoc, 'onArrival' | 'row' | 'from'>, reader: MemberId, reached: number): boolean =>
  !w.onArrival || w.from === reader || reached >= w.row;
export const isUnread = (w: WaymarkDoc, reader: MemberId): boolean => w.from !== reader && !w.readAt;

/** Unread first, then by row, then by age. */
export const listOrder = (marks: readonly WaymarkDoc[], reader: MemberId): WaymarkDoc[] =>
  [...marks].sort((a, b) => Number(isUnread(b, reader)) - Number(isUnread(a, reader)) || a.row - b.row || a.at - b.at);
