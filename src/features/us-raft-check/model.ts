// Collection names, setting names, notice keys and refs. One place, so nothing is spelled twice.
import type { UsRef } from '@/kits/us-common-kit';
import type { Prefs } from './types';

export const FEATURE = 'us-raft-check';
export const SESSIONS = 'us-raft-check.sessions';
export const HALVES = 'us-raft-check.halves';
export const TOPICS = 'us-raft-check.topics';
export const PREP = 'us-raft-check.prep';
export const DRAFTS = 'us-raft-check.drafts';

export const SET_PREFS = 'us-raft-check.prefs';
export const SET_OPENED = 'us-raft-check.opened';
export const SET_PAID = 'us-raft-check.paid';
export const SPACE_DAY = 'us-raft-check.day';
export const PREFS: Prefs = { mode: null, length: 'quick', invite: true, ring: true, awake: true, facing: true, introSeen: false };

export const halfKey = (id: string): string => `us-raft-check:half:${id}`;
export const readyKey = (id: string): string => `us-raft-check:ready:${id}`;

/** Titles never hold content: the common kit quotes them in notifications. */
export const checkRef = (id: string): UsRef => ({ module: FEATURE, kind: 'check', id, title: 'Raft Check', emoji: '🛶' });
export const topicRef = (id: string): UsRef => ({ module: FEATURE, kind: 'topic', id, title: 'Raft Check', emoji: '🛶' });

export const checkPath = (id: string): string => `/check/${id}`;
export const roomPath = (id: string): string => `/room/${id}`;
export const report = (what: string) => (e: unknown): void => console.error(`[${FEATURE}] ${what} failed`, e);
/** A title parked for a later check. Each gets its own id: the talk-later list keeps one open item per target. */
export const parkedRef = (id: string): UsRef => ({ module: FEATURE, kind: 'parked', id, title: 'Raft Check', emoji: '🛶' });
