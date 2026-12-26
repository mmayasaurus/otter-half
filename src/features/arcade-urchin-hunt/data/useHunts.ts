// Starting hunts, and the few documents a hunt keeps outside the match: the sonar centre, private notes,
// the longest run of finds and the knot on the rope.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, now, useDoc, useMe, usePartner } from '@/core/sdk';
import { useMatches, type AiLevel, type UseMatches } from '@/core/match';
import { newSeed, recordOutcome } from '@/kits/arcade-kit';
import { packBits, unpackBits } from '../logic/grid';
import { HUNT_CELLS, HuntGame, type HuntConfig, type HuntMove, type HuntState } from '../logic/hunt';
import { nextStarter } from '../logic/starter';
import { GAME, NOTES, PINGS, RECORDS, chainRecordId, type NotesDoc, type PingDoc, type RecordDoc } from './docs';

export interface Hunts extends UseMatches<HuntState, HuntMove, HuntConfig> {
  /** Creates a hunt with the right starter; resolves with its id, or null (see `error`). */
  startHunt(opponent: 'partner' | 'bot', level?: AiLevel): Promise<string | null>;
}

export function useHunts(): Hunts {
  const me = useMe();
  const partner = usePartner();
  const matches = useMatches(HuntGame);
  const { active, finished, create } = matches;
  const startHunt = useCallback<Hunts['startHunt']>((opponent, level = 'medium') => {
    const seed = newSeed();
    if (opponent === 'bot') return create({ vs: 'ai', aiLevel: level, first: 'me', config: { seed, starter: 0 } });
    const past = [...active, ...finished].map((v) => ({ id: v.id, players: v.data.players, starter: v.data.state.starter }));
    return create({ vs: 'partner', first: 'me', config: { seed, starter: partner ? nextStarter(past, me.id, partner.id) : 1 } });
  }, [create, active, finished, me.id, partner]);
  return { ...matches, startHunt };
}

export interface Sonar {
  loading: boolean;
  /** Where my ping listened. */
  cell: number | null;
  listen(cell: number): void;
}

export function useSonar(matchId: string): Sonar {
  const me = useMe();
  const id = `${matchId}.${me.id}`;
  const { data, loading } = useDoc<PingDoc>(PINGS, id);
  const listen = useCallback((cell: number) => {
    void db.set(PINGS, id, { cell }, { private: true }).catch(() => undefined);
  }, [id]);
  return { loading, cell: typeof data?.cell === 'number' ? data.cell : null, listen };
}

const NOTE_DELAY_MS = 800;

/** My private kelp notes. Shown at once, stored after a short pause. */
export function useNotes(matchId: string): { loading: boolean; marks: Uint8Array; toggle(cell: number): boolean } {
  const me = useMe();
  const id = `${matchId}.${me.id}`;
  const { data, loading } = useDoc<NotesDoc>(NOTES, id);
  const stored = useMemo(() => unpackBits(data?.marks, HUNT_CELLS), [data?.marks]);
  const [draft, setDraft] = useState<Uint8Array | null>(null);
  const marks = draft ?? stored;
  const wait = useRef<{ timer: ReturnType<typeof setTimeout> | null; next: Uint8Array | null }>({ timer: null, next: null });

  const flush = useCallback(() => {
    const w = wait.current;
    if (w.timer) clearTimeout(w.timer);
    w.timer = null;
    if (!w.next) return;
    const packed = packBits(w.next);
    w.next = null;
    void db.merge(NOTES, id, { marks: packed }, { private: true }).catch(() => undefined);
  }, [id]);
  useEffect(() => {
    setDraft(null);
    return flush;
  }, [flush]);

  const toggle = useCallback((cell: number): boolean => {
    const next = (wait.current.next ?? marks).slice();
    next[cell] = next[cell] ? 0 : 1;
    wait.current.next = next;
    setDraft(next);
    if (wait.current.timer) clearTimeout(wait.current.timer);
    wait.current.timer = setTimeout(flush, NOTE_DELAY_MS);
    return next[cell] === 1;
  }, [marks, flush]);
  return { loading, marks, toggle };
}

/** One knot on the rope for a finished partner hunt. Safe from both phones: the key makes it count once. */
export async function settleHunt(matchId: string, winner: string): Promise<void> {
  await recordOutcome({ gameId: GAME, kind: 'versus', winner, key: `${GAME}:hunt:${matchId}` });
}

/** Keeps my longest run of finds in a single turn. */
export async function noteChain(meId: string, n: number): Promise<void> {
  if (n < 1) return;
  await db.load(RECORDS);
  const id = chainRecordId(meId);
  if ((db.get<RecordDoc>(RECORDS, id)?.data.n ?? 0) < n) await db.set(RECORDS, id, { n, at: now() });
}
