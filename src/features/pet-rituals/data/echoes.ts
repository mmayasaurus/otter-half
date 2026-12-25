// Breath echoes as shared documents: at most five per recorder. The recorder writes and deletes; the follower only
// ever adds a ripple.
import { useMemo } from 'react';
import { link } from '@/core/nav';
import { db, newId, now, useCollection, useSession } from '@/core/sdk';
import type { BatchOp, Json } from '@/core/sdk';
import { day, notify } from '@/core/services';
import { ECHO, ECHOES, MODULE } from '../constants';
import { BREATH_COPY } from '../content/breath';
import { echoLabel, sum, validEchoDoc } from '../logic/echo';
import type { EchoDoc } from '../logic/echo';
import { warn } from './warn';

export type Echo = EchoDoc & { id: string };
export interface Echoes { mine: Echo[]; theirs: Echo[]; loading: boolean }

export function useEchoes(): Echoes {
  const { me, partner } = useSession();
  const { docs, loading } = useCollection<unknown>(ECHOES);
  const meId = me?.id;
  const partnerId = partner?.id;
  return useMemo(() => {
    const all = docs.flatMap((d): Echo[] => (validEchoDoc(d.data) ? [{ ...d.data, id: d.id }] : [])).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
    return { mine: all.filter((e) => e.by === meId), theirs: all.filter((e) => e.by === partnerId), loading };
  }, [docs, meId, partnerId, loading]);
}

const echoKey = (by: string, at: number): string => `${MODULE}:echo:${by}:${day.key(at)}`;
/** Opening an echo takes its present out of the inbox. */
export const clearEchoNotice = (echo: Echo): void => {
  notify.clear(echoKey(echo.by, echo.at)).catch((error: unknown) => warn('clearing an echo notice', error));
};

export interface NewEcho { beats: number[]; input: 'hold' | 'tap'; note?: string; noteId?: string }

/** Keep an echo; my oldest beyond the limit goes in the same batch. */
export async function saveEcho(echo: NewEcho, who: { me: string; otter: string; mine: readonly Echo[]; paired: boolean }): Promise<string> {
  const id = newId();
  const at = now();
  const doc: EchoDoc = {
    v: 1, by: who.me, at, beats: echo.beats, totalMs: sum(echo.beats), cycles: echo.beats.length / 2, input: echo.input,
    ...(echo.note ? { note: echo.note } : {}), ...(echo.noteId ? { noteId: echo.noteId } : {}),
  };
  const ops: BatchOp[] = [
    { op: 'set', coll: ECHOES, id, data: doc as unknown as Json },
    ...who.mine.slice(ECHO.perRecorder - 1).map((old): BatchOp => ({ op: 'del', coll: ECHOES, id: old.id })),
  ];
  await db.batch(ops);
  if (who.paired) {
    notify.partner({
      feature: MODULE, kind: 'gift', title: BREATH_COPY.giftTitle(who.otter), body: echo.note ?? BREATH_COPY.giftBody(echoLabel(doc.totalMs)),
      link: link(MODULE, `/breath/echo/${id}`), key: echoKey(who.me, at),
    }).catch((error: unknown) => warn('telling my partner about an echo', error));
  }
  return id;
}

/** Let one of my echoes go. Its notice goes too when it was the newest I left that day. */
export async function deleteEcho(echo: Echo, mine: readonly Echo[]): Promise<void> {
  const that = day.key(echo.at);
  const newest = mine.find((e) => day.key(e.at) === that);
  await db.del(ECHOES, echo.id);
  if (newest?.id === echo.id) clearEchoNotice(echo);
}

/** One ripple back. False when the echo has drifted off: an increment would bring back an empty one. */
export async function rippleBack(id: string, otter: string): Promise<boolean> {
  if (!db.get(ECHOES, id)) return false;
  await db.inc(ECHOES, id, 'ripples', 1);
  notify.partner({ feature: MODULE, kind: 'info', title: BREATH_COPY.rippleTitle(otter), link: link(MODULE, '/breath'), key: `${MODULE}:ripple:${id}` })
    .catch((error: unknown) => warn('sending a ripple notice', error));
  return true;
}
