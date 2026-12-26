// Which of the kit's surfaces are on screen, so the home block steps aside when home mounts its own.
import { createContext, useContext, useEffect, useSyncExternalStore } from 'react';

type Name = 'chart' | 'pad' | 'tide';
const mounted = new Map<Name, number>();
const listeners = new Set<() => void>();

function add(name: Name, by: number): void {
  mounted.set(name, (mounted.get(name) ?? 0) + by);
  listeners.forEach((fn) => fn());
}

/** True inside the kit's own fallback home block. */
export const InHomeBlock = createContext(false);

export function useSurface(name: Name): void {
  const own = useContext(InHomeBlock);
  useEffect(() => {
    if (own) return;
    add(name, 1);
    return () => add(name, -1);
  }, [name, own]);
}
/** Has another kit put this piece on screen already? */
export function useElsewhere(name: Name): boolean {
  const read = (): boolean => (mounted.get(name) ?? 0) > 0;
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    read,
  );
}
