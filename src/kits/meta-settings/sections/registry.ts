// Settings sections contributed by kits. Features declare theirs in their manifest (`settings: () => import(…)`) and
// need nothing from here.
import { useSyncExternalStore } from 'react';
import type { SettingsSection } from '../types';

const sections = new Map<string, SettingsSection>();
const listeners = new Set<() => void>();
let list: readonly SettingsSection[] = [];

/** The shared order of the index: `order`, then title. */
export function byOrder(a: { order: number; title: string }, b: { order: number; title: string }): number {
  return a.order - b.order || a.title.localeCompare(b.title);
}

export function registerSettingsSection(s: SettingsSection): void {
  if (!/^[A-Za-z0-9._-]+$/.test(s.id)) throw new Error(`registerSettingsSection: "${s.id}" is not a valid id`);
  if (s.title.length > 28) throw new Error(`registerSettingsSection: the title of "${s.id}" is over 28 characters`);
  sections.set(s.id, s);
  list = [...sections.values()].sort(byOrder);
  for (const fn of listeners) fn();
}

export const registeredSections = (): readonly SettingsSection[] => list;

export function useRegisteredSections(): readonly SettingsSection[] {
  return useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, registeredSections, registeredSections);
}
