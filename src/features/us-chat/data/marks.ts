// Stars and "For later": private documents holding a small snapshot, so lists need no month loaded (spec 4.12).
import { useMemo } from 'react';
import { db, now, useCollection } from '@/core/sdk';
import { COLL, markId } from '../model';
import type { Mark, Msg } from '../model';
import { snippetOf } from '../logic/preview';
import { background, labels, people } from './env';

export interface Marks { stars: ReadonlySet<string>; laters: ReadonlySet<string>; list: Mark[] }

export function useMarks(): Marks & { loading: boolean } {
  const { docs, loading } = useCollection<Mark>(COLL.marks);
  return useMemo(() => {
    const list = docs.map((d) => d.data).filter((m): m is Mark => Boolean(m));
    const ids = (tag: Mark['tag']): Set<string> => new Set(list.filter((m) => m.tag === tag).map((m) => m.id));
    return { stars: ids('star'), laters: ids('later'), list, loading };
  }, [docs, loading]);
}

/** Flip a mark. Returns true when it is now on. */
export function toggleMark(msg: Msg, tag: Mark['tag']): boolean {
  const id = markId(people().me.id, tag, msg.id);
  if (db.get(COLL.marks, id)) {
    background('removing a mark', db.del(COLL.marks, id));
    return false;
  }
  const thumb = msg.d.photos?.[0]?.thumb;
  const mark: Mark = {
    tag, m: msg.m, id: msg.id, by: msg.by, at: msg.d.at, kind: msg.d.kind, snippet: snippetOf(msg.d, labels),
    markedAt: now(), ...(thumb ? { thumb } : {}),
  };
  background('saving a mark', db.set(COLL.marks, id, mark, { private: true }));
  return true;
}

export function dropMark(tag: Mark['tag'], messageId: string): void {
  background('removing a mark', db.del(COLL.marks, markId(people().me.id, tag, messageId)));
}

export function restoreMark(mark: Mark): void {
  background('putting a mark back', db.set(COLL.marks, markId(people().me.id, mark.tag, mark.id), mark, { private: true }));
}
