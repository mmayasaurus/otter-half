// Session documents → the PartySession objects games see, with stable identities.
import { COLL } from './config';
import type { Doc } from './ports';
import type { Runtime } from './runtime';
import { ensureLoaded } from './runtime';
import { isStoredSession, sessionStatus, toPartySession } from './session-logic';
import { PartyError } from './types';
import type { PartySession, StoredSession } from './types';

const cache = new WeakMap<object, PartySession>();

/** Undefined for anything that is not a session. The same document gives the same object until its status changes. */
export function sessionOf(doc: Doc<StoredSession> | undefined, nowMs: number): PartySession | undefined {
  if (!doc || doc.locked || !isStoredSession(doc.data)) return undefined;
  const hit = cache.get(doc);
  if (hit && hit.status === sessionStatus(doc.data, doc.updatedAt, nowMs)) return hit;
  const fresh = toPartySession(doc.data, {
    id: doc.id, createdBy: doc.createdBy, createdAt: doc.createdAt, updatedAt: doc.updatedAt,
  }, nowMs);
  cache.set(doc, fresh);
  return fresh;
}

export function readSession(rt: Runtime, sid: string): PartySession | undefined {
  return sessionOf(rt.ports.docs.get<StoredSession>(COLL.sessions, sid), rt.ports.now());
}

/** The session as the cache has it this very moment. Rejects 'missing'. */
export function sessionNow(rt: Runtime, sid: string): PartySession {
  const s = readSession(rt, sid);
  if (!s) throw new PartyError('missing', sid);
  return s;
}

/** The same session's two step maps as they are stored, for stepsPatch(). */
export function storedSteps(rt: Runtime, sid: string): Pick<StoredSession, 'sealed' | 'watched'> | undefined {
  return rt.ports.docs.get<StoredSession>(COLL.sessions, sid)?.data;
}

/**
 * Makes sure this phone has the session, asking the server when it has not seen it yet. Rejects 'missing'. It returns
 * nothing on purpose: by the time the caller's await resumes, a call made in the same tick may already have changed the
 * session, so read it afterwards with sessionNow().
 */
export async function haveSession(rt: Runtime, sid: string): Promise<void> {
  const { docs } = rt.ports;
  if (docs.isLoading(COLL.sessions) || docs.isLoading(COLL.entries) || !readSession(rt, sid)) {
    await ensureLoaded(rt, COLL.sessions, COLL.entries);
  }
  sessionNow(rt, sid);
}
