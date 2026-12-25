// The change digest: one collapsed inbox line per changed plan, sent once its edits settle (spec 4.11).
import { now, type Member } from '@/core/sdk';
import { day, deviceZone, notify } from '@/core/services';
import { link } from '@/core/nav';
import { DIGEST_QUIET_MS, FEATURE, type Occ } from '../model';
import { describeChange } from '../logic/change';
import { background } from './core';

interface Waiting { before: Occ | null; after: Occ | null; path: string; timer: ReturnType<typeof setTimeout> }

const waiting = new Map<string, Waiting>();
let people: { me: Member; partner: Member | null } | null = null;

export const digestKey = (key: string): string => `${FEATURE}:chg:${key}`;

/** Who is signed in; set by the runner, so a digest can word itself after the screen has gone. */
export function setDigestPeople(p: { me: Member; partner: Member | null }): void {
  people = p;
}

function send(key: string, w: Waiting): void {
  if (!people?.partner) return;
  const line = describeChange(w.before, w.after, { me: people.me, today: day.today(), now: now(), tz: deviceZone() });
  if (line) background('a change notice', notify.partner({ feature: FEATURE, kind: 'info', title: line, link: link(FEATURE, w.path), key: digestKey(key) }));
}

/** Remembers how a plan looked before its first change and (re)starts the quiet period. */
export function queueDigest(key: string, before: Occ | null, after: Occ | null, path: string): void {
  if (!people?.partner) return;
  const cur = waiting.get(key);
  if (cur) clearTimeout(cur.timer);
  const next: Waiting = {
    before: cur ? cur.before : before,
    after,
    path,
    timer: setTimeout(() => {
      waiting.delete(key);
      send(key, next);
    }, DIGEST_QUIET_MS),
  };
  waiting.set(key, next);
}

/** Send everything that is waiting now: the page is being hidden or the feature closed. */
export function flushDigest(): void {
  const all = [...waiting];
  waiting.clear();
  for (const [key, w] of all) {
    clearTimeout(w.timer);
    send(key, w);
  }
}
