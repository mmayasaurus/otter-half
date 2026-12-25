// Which live rooms are still worth showing, and which leftovers may be cleared away. Pure.
import { ROOM_IDLE_MS } from '../config';
import { roomClosed } from './duel';
import type { RoomState } from './types';

const DAY = 86_400_000;
const KEEP_DONE_DAYS = 45;
export const MAX_CHORES = 20;

export interface RoomDoc { id: string; state: RoomState }
export interface AnswerDoc { id: string; createdBy: string }

export const roomOver = (s: RoomState): boolean => (s.kind === 'duel' ? s.phase === 'done' : s.climb?.phase === 'over');
export const roomActive = (s: RoomState, at: number): boolean =>
  !roomOver(s) && (s.kind === 'duel' ? !roomClosed(s, at) : at - s.touchedAt <= ROOM_IDLE_MS);

/** 'duel-abc.g1.r4.member' belongs to the room 'duel-abc'. */
export const roomOfAnswer = (id: string): string => id.split('.g')[0]!;

export function roomChores(rooms: readonly RoomDoc[], answers: readonly AnswerDoc[], me: string, at: number): { rooms: string[]; answers: string[] } {
  const gone = rooms.filter(({ state }) => at - state.touchedAt > (roomOver(state) ? KEEP_DONE_DAYS : 1) * DAY && !roomActive(state, at)).map((r) => r.id);
  const byId = new Map(rooms.map((r) => [r.id, r.state]));
  const stale = answers.filter((doc) => {
    if (doc.createdBy !== me) return false;
    const room = byId.get(roomOfAnswer(doc.id));
    return !room || gone.includes(roomOfAnswer(doc.id)) || (roomOver(room) && at - room.touchedAt > DAY);
  }).map((doc) => doc.id);
  return { rooms: gone.slice(0, MAX_CHORES), answers: stale.slice(0, Math.max(0, MAX_CHORES - gone.length)) };
}
