// Which paper card is next, and which ones I have read. Kept per person: somebody who joins later is taught too.
import { useCallback, useMemo, useState } from 'react';
import { db, useDoc } from '@/core/sdk';
import type { ChapterDef, ContentIndex, Id, MemberId } from '@/kits/rpg-engine';
import { idsRead, lessonsFor, nextLesson, triggersNow, type Lesson, type LessonMoment } from '../logic/lessons';
import type { SeenDoc } from '../logic/types';

const SEEN = 'rpg-battle.seen';
export interface LessonsView { card: Lesson | null; dismiss(): void; read: Lesson[] }

export function useLessons(o: {
  encounterId: Id; chapter: ChapterDef | undefined; c: ContentIndex; me: MemberId; moment: LessonMoment; words: { partner: string; basic: string };
}): LessonsView {
  const { encounterId, chapter, c, me, moment, words } = o;
  const { data, loading } = useDoc<SeenDoc>(SEEN, me);
  const { partner, basic } = words;
  const list = useMemo(() => lessonsFor(encounterId, chapter, c, { partner, basic }), [encounterId, chapter, c, partner, basic]);
  const seen = useMemo(() => data?.lessons ?? {}, [data]);
  // one card each time this part of the fight is entered; the next one waits for the next round
  const entry = `${moment.phase}:${moment.round}`;
  const [closed, setClosed] = useState('');
  const card = loading || closed === entry ? null : nextLesson(list, triggersNow(moment), seen);
  const dismiss = useCallback(() => {
    if (!card) return;
    setClosed(entry);
    const lessons = Object.fromEntries(idsRead(card).map((id) => [id, true as const]));
    void db.merge<SeenDoc>(SEEN, me, { v: 1, memberId: me, lessons }).catch(() => undefined);
  }, [card, entry, me]);
  return { card, dismiss, read: list.filter((l) => seen[l.id]) };
}
