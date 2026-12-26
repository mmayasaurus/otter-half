// `table-nook.picks/{memberId}` (spec 5.2): hearts, quiet-card answers and the stamps I have watched arrive. Everybody
// writes only their own document, always with the smallest patch, so two devices never undo each other.
import { useMemo } from 'react';
import { db, now, useCollection } from '@/core/sdk';
import type { QuietAnswer } from '../logic/quiet';

const PICKS = 'table-nook.picks';

export interface PicksDoc {
  v: 1;
  favs?: Record<string, number>;
  quiet?: Record<string, QuietAnswer>;
  quietDay?: string;
  seen?: {
    stamps?: Record<string, 1>;
    trophies?: Partial<Record<'board' | 'hands' | 'dice', string>>;
    nights?: Record<string, 1>;
  };
}

export interface Picks {
  favs: ReadonlySet<string>;
  quiet: Record<string, QuietAnswer>;
  quietDay?: string;
  seenStamps: Record<string, 1>;
}

const read = (doc: PicksDoc | undefined): Picks => ({
  favs: new Set(Object.keys(doc?.favs ?? {})),
  quiet: doc?.quiet ?? {},
  ...(doc?.quietDay ? { quietDay: doc.quietDay } : {}),
  seenStamps: doc?.seen?.stamps ?? {},
});

export function usePicks(me: string, partner: string | null): { mine: Picks; theirs: Picks; loading: boolean } {
  const { docs, loading } = useCollection<PicksDoc>(PICKS);
  return useMemo(() => {
    const of = (id: string | null): Picks => read(docs.find((d) => d.id === id && !d.locked)?.data);
    return { mine: of(me), theirs: of(partner), loading };
  }, [docs, loading, me, partner]);
}

const patch = (me: string, change: Record<string, unknown>): Promise<unknown> => db.merge(PICKS, me, { v: 1, ...change } as never);

export const setHeart = (me: string, game: string, on: boolean): Promise<unknown> => patch(me, { favs: { [game]: on ? now() : null } });

/** My answer to a quiet card. An answered card also ends the questions for today. */
export const answerQuiet = (me: string, matchId: string, commitNo: number, choice: QuietAnswer['choice'], today: string): Promise<unknown> =>
  patch(me, { quiet: { [matchId]: { n: commitNo, choice, at: now() } }, quietDay: today });

export const forgetQuiet = (me: string, matchIds: readonly string[]): Promise<unknown> =>
  patch(me, { quiet: Object.fromEntries(matchIds.map((id) => [id, null])) });

export const markStampsSeen = (me: string, games: readonly string[]): Promise<unknown> =>
  patch(me, { seen: { stamps: Object.fromEntries(games.map((g) => [g, 1])) } });
