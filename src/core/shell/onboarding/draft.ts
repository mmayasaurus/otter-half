// What someone has entered so far during onboarding. Kept in sessionStorage so a reload (or a trip to the
// camera to scan the code) does not lose it; cleared once they are aboard.
import { useSyncExternalStore } from 'react';
import type { OtterLook } from '@/core/sdk';

export interface Draft {
  name: string;
  color: string | null;
  otter: OtterLook | null;
  raftName: string;
  /** Invite code (joining a partner's Raft). */
  joinCode: string;
  /** Device-link code (my own Raft, on another device). */
  linkCode: string;
}

const KEY = 'oh.onboarding';
const EMPTY: Draft = { name: '', color: null, otter: null, raftName: '', joinCode: '', linkCode: '' };

let current: Draft | null = null;
const listeners = new Set<() => void>();

function read(): Draft {
  if (current) return current;
  let next = EMPTY;
  try {
    const raw = globalThis.sessionStorage?.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Draft> | null;
      if (parsed && typeof parsed === 'object') next = { ...EMPTY, ...parsed };
    }
  } catch {
    /* unreadable storage: start fresh */
  }
  current = next;
  return next;
}

export function getDraft(): Draft {
  return read();
}

export function patchDraft(patch: Partial<Draft>): void {
  current = { ...read(), ...patch };
  try {
    globalThis.sessionStorage?.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable: the draft lives in memory only */
  }
  listeners.forEach((fn) => fn());
}

export function clearDraft(): void {
  current = EMPTY;
  try {
    globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
  listeners.forEach((fn) => fn());
}

export function useDraft(): Draft {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => EMPTY,
  );
}

/** Trim a typed name: single spaces, no leading or trailing space, at most `max` characters. */
export function cleanName(input: string, max = 24): string {
  return input.replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Friendly Raft name ideas built from the creator's name. */
export function raftNameIdeas(name: string): string[] {
  const first = cleanName(name).split(' ')[0];
  const ideas = ['Our Raft', 'The Float', 'Kelp Corner', 'Two Otters'];
  if (first) ideas.splice(1, 0, `${first} & co.`);
  return ideas;
}
