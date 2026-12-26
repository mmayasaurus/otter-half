// Today's six played without a connection. The play kit can only open a shared daily with the server's word, so until
// then the answers wait on this phone; <CarryDaily> hands them over the moment there is a line.
import { useMemo, useSyncExternalStore } from 'react';
import { useMe, useSpace } from '@/core/sdk';
import { DAILY_N, MODULE_ID } from '../config';
import type { TriviaAnswer } from '../logic/types';
import { keep, recallText } from './store';

export interface Carried {
  day: string;
  /** In play order, from the first question on. */
  answers: TriviaAnswer[];
  /** How many of them were right. */
  known: number;
}

/** One entry per day, oldest first. */
export function readCarried(text: string | null): Carried[] {
  if (!text) return [];
  try {
    const raw = JSON.parse(text) as unknown;
    return Array.isArray(raw) ? raw.filter((c: Partial<Carried> | null): c is Carried => !!c && typeof c.day === 'string'
      && typeof c.known === 'number' && Array.isArray(c.answers) && c.answers.length > 0 && c.answers.length <= DAILY_N
      && c.answers.every((a) => typeof a?.id === 'string')) : [];
  } catch {
    // Not something this version wrote.
    return [];
  }
}

const subs = new Set<() => void>();
const watch = (fn: () => void): (() => void) => { subs.add(fn); return () => { subs.delete(fn); }; };

export interface CarriedStore {
  all: Carried[];
  /** Keep these answers for a day, or let the day go with null. */
  carry(day: string, next: Carried | null): void;
}

export function useCarried(): CarriedStore {
  const key = `${MODULE_ID}.carried.${useSpace().id}.${useMe().id}`;
  const text = useSyncExternalStore(watch, () => recallText('local', key));
  return useMemo(() => ({
    all: readCarried(text),
    carry: (day: string, next: Carried | null) => {
      const others = readCarried(recallText('local', key)).filter((c) => c.day !== day);
      const list = next ? [...others, next].sort((a, b) => (a.day < b.day ? -1 : 1)) : others;
      keep('local', key, list.length ? list : null);
      for (const fn of [...subs]) fn();
    },
  }), [text, key]);
}
