// Side by side: the beats, who holds the paddle, how long a turn is, and the reducer (spec 4.5). Pure.
import { rng } from '@/core/gamekit';
import type { Check, Length, MemberId, RoomState, Step } from '../types';
import { isActiveRoom } from './state';

export type Beat = string;
type Members = readonly [MemberId, MemberId];

/** The steps of a length, always in this order (spec 2.2). */
export function stepsOf(length: Length): Step[] {
  if (length === 'quick') return ['thanks', 'week', 'ask'];
  if (length === 'standard') return ['thanks', 'well', 'week', 'topic', 'ask', 'plan'];
  return ['thanks', 'well', 'week', 'topic', 'deeper', 'refresh', 'ask', 'plan'];
}

/** Seat 0 is whoever takes the paddle first, seat 1 the other. */
export const seats = (firstUp: MemberId, members: Members): Members => (members[0] === firstUp ? members : [members[1], members[0]]);

/** `order` is [first up, the other]. A topic turn exists only for a member whose toggle is on. */
export function beatsFor(length: Length, topics: Partial<Record<MemberId, boolean>> | undefined, order: Members): Beat[] {
  if (length === 'quick') return ['thanks.0', 'thanks.1', 'week', 'ask.0', 'ask.1', 'close'];
  const turns = order.flatMap((m, i) => (topics?.[m] ? [`topic.${i}.speak`, `topic.${i}.echo`, `topic.${i}.after`] : []));
  return ['thanks.0', 'thanks.1', 'well.0', 'well.1', 'week', 'gate', ...turns, 'ask.0', 'ask.1', 'plan', 'close'];
}

export const partOf = (beat: Beat): string => beat.split('.')[0];
/** The step a beat belongs to; the gate is part of the topic step. */
export function stepOf(beat: Beat): Step | 'close' {
  const part = partOf(beat);
  return part === 'gate' ? 'topic' : (part as Step | 'close');
}
export const isCalmBeat = (beat: Beat): boolean => stepOf(beat) === 'topic';

/**
 * Who has the paddle; null while you hold it together. The first speaker alternates by step: thanks and topics
 * start with whoever went first, "what went well" and the wishes with the other one.
 */
export function holderOf(beat: Beat, order: Members): MemberId | null {
  const [part, seat] = beat.split('.');
  if (seat !== '0' && seat !== '1') return null;
  const flipped = part === 'well' || part === 'ask';
  return order[(Number(seat) ^ (flipped ? 1 : 0)) as 0 | 1];
}

const LIMITS: Record<Length, Record<string, number>> = {
  quick: { thanks: 45, week: 90, ask: 60 },
  standard: { thanks: 75, well: 75, week: 180, speak: 150, echo: 60, ask: 75, plan: 120 },
  long: { thanks: 120, well: 120, week: 300, speak: 300, echo: 90, ask: 120, plan: 180 },
};
/** Seconds for one turn, the same for both of you, always. null where nothing is timed. */
export function limitOf(beat: Beat, length: Length): number | null {
  const [part, , phase] = beat.split('.');
  return LIMITS[length][part === 'topic' ? phase : part] ?? null;
}

export type RoomAction =
  | { type: 'next' | 'back' | 'skipStep' | 'again' | 'resume' | 'toAsk' | 'setAside' }
  | { type: 'setTopic'; member: MemberId; on: boolean }
  | { type: 'breather'; backAt: number }
  | { type: 'finish'; together: boolean };

const DURING_BREATHER = new Set<RoomAction['type']>(['resume', 'toAsk', 'setAside', 'breather']);

export function newRoom(host: MemberId, firstUp: MemberId, length: Length, now: number): RoomState {
  return { host, length, firstUp, beat: 'thanks.0', beatAt: now, startedAt: now, lastAt: now };
}

/** Ending strips the topic toggles and the topic beat in the same step, so the document keeps no trace of either. */
function ended(room: RoomState, now: number, how: 'finished' | 'set-aside', together?: boolean): RoomState {
  const { topics: _topics, tries: _tries, breather: _breather, ...rest } = room;
  return { ...rest, beat: 'close', beatAt: now, lastAt: now, endedAt: now, endedHow: how, ...(together === undefined ? {} : { together }) };
}

/** One tap. Returns the same object when the action does not apply. */
export function roomReduce(room: RoomState, action: RoomAction, now: number, members: Members): RoomState {
  if (room.endedAt !== undefined) return room;
  if (room.breather && !DURING_BREATHER.has(action.type)) return room;
  const order = seats(room.firstUp, members);
  const beats = beatsFor(room.length, room.topics, order);
  const at = beats.indexOf(room.beat);
  const move = (beat: Beat | undefined): RoomState => {
    if (!beat || beat === room.beat) return room;
    const { tries, ...rest } = room;
    const sameTurn = beat.startsWith('topic.') && beat.slice(0, 7) === room.beat.slice(0, 7);
    return { ...rest, ...(sameTurn && tries ? { tries } : {}), beat, beatAt: now, lastAt: now };
  };
  switch (action.type) {
    case 'next': return move(at < 0 ? 'ask.0' : beats[at + 1]);
    case 'back': return move(at < 0 ? 'ask.0' : beats[at - 1]);
    case 'skipStep': return move(beats.slice(Math.max(at, 0)).find((b) => stepOf(b) !== stepOf(room.beat)));
    case 'setTopic': {
      const topics = { ...room.topics, [action.member]: action.on };
      const stillThere = beatsFor(room.length, topics, order).includes(room.beat);
      const next = { ...room, topics, lastAt: now };
      return stillThere ? next : { ...next, beat: 'ask.0', beatAt: now };
    }
    case 'again': {
      if (!/^topic\.[01]\.echo$/.test(room.beat)) return room;
      return { ...room, beat: room.beat.replace('echo', 'speak'), tries: (room.tries ?? 0) + 1, beatAt: now, lastAt: now };
    }
    case 'breather': return { ...room, breather: { backAt: action.backAt }, lastAt: now };
    case 'resume': {
      if (!room.breather) return room;
      const { breather: _over, ...rest } = room;
      return { ...rest, beatAt: now, lastAt: now };
    }
    case 'toAsk': {
      const { breather: _over, tries: _tries, ...rest } = room;
      return { ...rest, beat: 'ask.0', beatAt: now, lastAt: now };
    }
    case 'finish': return ended(room, now, 'finished', action.together);
    case 'setAside': return ended(room, now, 'set-aside');
  }
}

/** The turn's share of its time, 0 to 1. It never advances anything. */
export const ringFill = (room: RoomState, now: number): number | null => {
  const limit = limitOf(room.beat, room.length);
  return limit === null ? null : Math.min(1, Math.max(0, (now - room.beatAt) / (limit * 1000)));
};

/** Takes turns: whoever did not start the last session that ended starts this one. */
export function nextFirstUp(checks: readonly Check[], members: Members, checkId: string, now: number): MemberId {
  const last = checks
    .filter((c) => c.data.mode === 'room' && c.data.room && !isActiveRoom(c, now))
    .sort((a, b) => (b.data.room?.endedAt ?? b.data.room?.lastAt ?? 0) - (a.data.room?.endedAt ?? a.data.room?.lastAt ?? 0))[0];
  const before = last?.data.room?.firstUp;
  if (before && members.includes(before)) return members[0] === before ? members[1] : members[0];
  return rng(checkId).pick([...members].sort());
}

const zoneOffset = (ts: number, zone: string): number => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(ts);
  const n = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second')) - Math.floor(ts / 1000) * 1000;
};
/** "Tomorrow, same time": the same clock reading on the next local day, also across a daylight-saving change. */
export function sameTimeTomorrow(now: number, zone: string): number {
  const plain = now + 86_400_000;
  return plain + zoneOffset(now, zone) - zoneOffset(plain, zone);
}

/** A merge patch that turns `before` into `after`: keys that are gone become null, which removes them. */
export function roomPatch(before: RoomState, after: RoomState): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(after)) if (v !== before[k as keyof RoomState]) out[k] = v;
  for (const k of Object.keys(before)) if (!(k in after)) out[k] = null;
  return out;
}
