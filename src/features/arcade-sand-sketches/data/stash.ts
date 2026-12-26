// The last strokes before the app is put away. A write to the phone's database that only starts while the page is
// closing can be dropped, so such a save is also noted here, where it lands at once, and picked up at the next start.
import { now } from '@/core/sdk';
import { C, type DraftDoc, type WorkDoc } from './model';

const KEY = 'arcade-sand-sketches.stash';
/** Anything older was either saved properly or has been overtaken. */
const FRESH_MS = 10 * 60_000;

export type Stash = { coll: typeof C.work; id: string; data: WorkDoc } | { coll: typeof C.drafts; id: string; data: DraftDoc };

let closing = false;
/** Runs `job` as the last thing this page may ever do. */
export function whileClosing(job: () => void): void {
  closing = true;
  try { job(); } finally { closing = false; }
}

/** Called with every private save: noted while closing, forgotten as soon as anything newer is saved or dropped. */
export function noteSave(save: Stash | null): void {
  try {
    if (save && closing) localStorage.setItem(KEY, JSON.stringify({ ...save, at: now() }));
    else if (localStorage.getItem(KEY)) localStorage.removeItem(KEY);
  } catch { /* private mode or a full phone: then only the database counts */ }
}

/** The save this member left behind a moment ago, if there is one. */
export function readStash(memberId: string): Stash | null {
  try {
    const note = JSON.parse(localStorage.getItem(KEY) ?? 'null') as (Stash & { at: number }) | null;
    if (!note || !(now() - note.at < FRESH_MS) || !note.data) return null;
    const mine = note.coll === C.work ? note.id.startsWith(`${memberId}.`) : note.coll === C.drafts && note.id === memberId;
    return mine ? note : null;
  } catch { return null; }
}
