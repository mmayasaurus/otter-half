// Words typed on this phone and not sent yet. They stay here, per member, so a reload or a closed app loses nothing.
import { getPref, setPref } from '@/core/prefs';

const KEY = 'meta-seasons.drafts';
const KEEP = 20;
type Drafts = Record<string, { text: string; at: number }>;

export const raftDraft = (memberId: string, n: number): string => `raft.${memberId}.${n}`;
export const prepDraft = (memberId: string, yourDayId: string, date: string): string => `prep.${memberId}.${yourDayId}.${date}`;

export function readDraft(id: string): string | null {
  return getPref<Drafts>(KEY, {})[id]?.text ?? null;
}

/** `null` forgets it. The oldest go first once there are more than twenty. */
export function keepDraft(id: string, text: string | null): void {
  const { [id]: old, ...rest } = getPref<Drafts>(KEY, {});
  if (text === null) {
    if (old) setPref(KEY, rest);
    return;
  }
  const others = Object.entries(rest).sort((a, b) => b[1].at - a[1].at).slice(0, KEEP - 1);
  setPref(KEY, { ...Object.fromEntries(others), [id]: { text, at: Date.now() } });
}
