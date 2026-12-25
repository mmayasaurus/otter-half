// Document ids (spec 5). Everything the platform accepts is 1 to 80 characters of [A-Za-z0-9._-].
import { PartyError } from './types';
import type { MemberId } from './types';

const ID_RE = /^[A-Za-z0-9._-]{1,80}$/;

export function assertId(id: string, what: string): string {
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new PartyError('invalid', what);
  return id;
}

export const entryId = (sid: string, step: number, member: MemberId): string => `${sid}.${step}.${member}`;
export const packId = (sid: string, member: MemberId): string => `${sid}.all.${member}`;
export const draftId = (sid: string, member: MemberId): string => `${sid}.draft.${member}`;
export const stepSeal = (sid: string, step: number): string => `${sid}.${step}`;
export const packSeal = (sid: string): string => `${sid}.all`;
export const outboxId = (day: string, member: MemberId): string => `${day}.${member}`;
export const handoffId = (playlistId: string, stepIndex: number): string => `${playlistId}.${stepIndex}`;
export const keepsakeIdOf = (targetId: string): string => `k.${targetId}`;
export const stampId = (roundKey: string, from: MemberId): string => `${roundKey}.${from}`;

/** Every id a session will ever need must fit, so check the longest one before the session exists. */
export function assertSessionId(sid: string, members: readonly MemberId[]): string {
  assertId(sid, 'session id');
  for (const m of members) assertId(draftId(sid, m), 'session id is too long');
  assertId(keepsakeIdOf(sid), 'session id is too long');
  return sid;
}

/** Entry, pack and draft ids of one session start with this. */
export const sessionPrefix = (sid: string): string => `${sid}.`;

/** The session an entry, pack or draft document belongs to. Session ids may contain dots themselves (handoffs). */
export function sessionIdOfEntry(id: string, author: MemberId): string | null {
  const tail = `.${author}`;
  if (!id.endsWith(tail)) return null;
  const m = id.slice(0, -tail.length).match(/^(.+)\.(?:\d+|all|draft)$/);
  return m ? m[1]! : null;
}
