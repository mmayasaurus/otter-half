// My share levels: one private document, read by every feature before it publishes anything personal (spec 4.1).
// "Ready" means the server's version of the document is on this phone. Until then every topic reads as private.
import { useCallback, useEffect } from 'react';
import { db, session, useDoc, useSession } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import type { FeedPost, MemberId, PresenceDetail, PrivacyDoc, PrivacyTopic, ShareLevel } from '../types';
import { postToFeed } from '../platform/siblings';
import { effectiveFrom, isLowered, levelOf, pickVariant, presenceDetailFor, sanitizeLevels, shapePresenceFor } from './levels';

export const PRIVACY = 'meta-settings.privacy';

type Levels = Partial<Record<PrivacyTopic, ShareLevel>>;

/** null until the server's version is here. A document only this phone knows about (rev 0) does not count. */
function levelsOf(doc: Doc<PrivacyDoc> | undefined): Levels | null {
  return doc && doc.rev > 0 && !doc.locked ? sanitizeLevels(doc.data?.levels) : null;
}

function myLevels(): Levels | null {
  const me = session.get().me;
  return me ? levelsOf(db.get<PrivacyDoc>(PRIVACY, me.id)) : null;
}

const RETRY_MIN = 5_000;
const RETRY_MAX = 60_000;

/** Waits, or less if the connection comes back first. */
function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const target = typeof window === 'undefined' ? null : window;
    const done = () => {
      clearTimeout(timer);
      target?.removeEventListener('online', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    target?.addEventListener('online', done);
  });
}

let ensuring: { me: MemberId; done: Promise<void> } | null = null;

/**
 * Loads my privacy document, writing the default one the first time. The write is confirmed by the server and never
 * replaces an existing document, so a phone that cannot see it yet (a held one) stays closed instead of resetting it.
 */
export function ensurePrivacyDoc(): Promise<void> {
  const me = session.get().me?.id;
  if (!me || myLevels()) return Promise.resolve();
  if (ensuring?.me === me) return ensuring.done;
  const run = async () => {
    for (let wait = RETRY_MIN; session.get().me?.id === me; wait = Math.min(wait * 2, RETRY_MAX)) {
      try {
        await db.load(PRIVACY);
        if (myLevels()) return;
        await db.update<PrivacyDoc>(PRIVACY, me, (cur) => cur ?? { v: 1, levels: {} }, { private: true });
        if (myLevels()) return;
      } catch {
        // offline, or the server is not letting this phone see it yet: stay private and try again
      }
      await pause(wait);
    }
  };
  const done = run().finally(() => {
    if (ensuring?.done === done) ensuring = null;
  });
  ensuring = { me, done };
  return done;
}

/** Resolves once my levels are known on this phone (at once when they already are). Stays pending while signed out. */
export function shareLevelsReady(): Promise<void> {
  if (myLevels()) return Promise.resolve();
  return new Promise((resolve) => {
    const check = () => {
      if (!myLevels()) {
        void ensurePrivacyDoc();
        return;
      }
      stopDocs();
      stopSession();
      resolve();
    };
    const stopDocs = db.subscribe(PRIVACY, check);
    const stopSession = session.subscribe(check);
    void ensurePrivacyDoc();
  });
}

export function partnerMaySee(topic: PrivacyTopic, owner: MemberId): ShareLevel {
  const { me, partner } = session.get();
  if (me && owner === me.id) return levelOf(myLevels(), topic);
  // Levels are applied where things are written, so whatever my partner's phone sent is already cleared to show.
  return partner && owner === partner.id ? 'full' : 'private';
}

export function effectiveShare(topic: PrivacyTopic, itemLevel?: ShareLevel): ShareLevel {
  return effectiveFrom(levelOf(myLevels(), topic), itemLevel);
}

export function isSilent(topic: PrivacyTopic, itemLevel?: ShareLevel): boolean {
  return effectiveShare(topic, itemLevel) === 'private';
}

export function byShareLevel<T>(
  topic: PrivacyTopic,
  variants: { full: T | (() => T); summary?: T | (() => T) },
  itemLevel?: ShareLevel,
): T | null {
  return pickVariant(effectiveShare(topic, itemLevel), variants);
}

/** How long postIfShared waits for the levels before deciding to keep quiet. */
export const POST_WAIT_MS = 20_000;

export async function postIfShared(
  topic: PrivacyTopic,
  variants: { full: FeedPost; summary?: FeedPost },
  itemLevel?: ShareLevel,
): Promise<'posted-full' | 'posted-summary' | 'kept-private'> {
  if (itemLevel === 'private' || !session.get().me) return 'kept-private';
  let timer: ReturnType<typeof setTimeout> | undefined;
  const patience = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, POST_WAIT_MS);
  });
  await Promise.race([shareLevelsReady(), patience]);
  clearTimeout(timer);
  const level = effectiveShare(topic, itemLevel);
  const post = pickVariant(level, variants);
  if (!post) return 'kept-private';
  await postToFeed(post);
  return level === 'full' ? 'posted-full' : 'posted-summary';
}

export function presenceDetail(): PresenceDetail {
  return presenceDetailFor(levelOf(myLevels(), 'presence'));
}

export function shapePresence(raw: { area?: string; live?: boolean }): { here: boolean; area?: string } {
  return shapePresenceFor(presenceDetail(), raw);
}

/**
 * Changes one of my levels. Resolves to true the first time a level was lowered: the one-time "from now on" line is
 * due. A merge, so a phone that has not loaded the document yet cannot wipe the other levels.
 */
export async function setMyLevel(topic: PrivacyTopic, level: ShareLevel): Promise<boolean> {
  const me = session.get().me;
  if (!me) return false;
  const seen = db.get<PrivacyDoc>(PRIVACY, me.id)?.data?.loweredNoteSeen === true;
  const first = !seen && isLowered(levelOf(myLevels(), topic), level);
  const patch = { v: 1, levels: { [topic]: level }, ...(first ? { loweredNoteSeen: true } : {}) };
  await db.merge<PrivacyDoc>(PRIVACY, me.id, patch, { private: true });
  return first;
}

/** All six levels at once, for the Locker's own screens. */
export function useMyLevels(): { ready: boolean; levelOf(topic: PrivacyTopic): ShareLevel } {
  const meId = useSession().me?.id;
  const { doc } = useDoc<PrivacyDoc>(PRIVACY, meId);
  const levels = levelsOf(doc);
  useEffect(() => {
    void ensurePrivacyDoc();
  }, [meId]);
  return { ready: levels !== null, levelOf: (topic) => levelOf(levels, topic) };
}

export function useShareLevel(topic: PrivacyTopic): [ShareLevel, (l: ShareLevel) => void] {
  const level = useMyLevels().levelOf(topic);
  const change = useCallback((l: ShareLevel) => void setMyLevel(topic, l), [topic]);
  return [level, change];
}
