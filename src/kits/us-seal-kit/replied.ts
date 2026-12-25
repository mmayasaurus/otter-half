// Which disclosures I have answered from the tray: a small private map, newest 150 only (spec 5.6). Pure.
import type { UsRef } from '@/kits/us-common-kit';
import { refKey } from '@/kits/us-common-kit';
import { shortHash } from './ids';

export const REPLIED = 'us-seal-kit.replied';
export const REPLIED_KEEP = 150;
export type RepliedMap = Record<string, number>;

export const repliedKey = (target: UsRef): string => shortHash(refKey(target));

export function withReplied(map: RepliedMap, key: string, at: number | null): RepliedMap {
  const rows = Object.entries(map).filter(([k, v]) => k !== key && typeof v === 'number');
  if (at !== null) rows.push([key, at]);
  return Object.fromEntries(rows.sort((a, b) => b[1] - a[1]).slice(0, REPLIED_KEEP));
}
