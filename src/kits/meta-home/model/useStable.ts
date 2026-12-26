// The Float hosts widgets and blocks of many modules. A new object for the same facts would draw all of them again on
// every touch, saved write and presence change, so what is handed down keeps its identity until a fact changes.
import { useRef } from 'react';

function same<T extends object>(a: T, b: T): boolean {
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && Object.is(a[k], b[k]));
}

/** The previous object while every field is still the same. */
export function useStable<T extends object>(next: T): T {
  const kept = useRef(next);
  if (kept.current !== next && !same(kept.current, next)) kept.current = next;
  return kept.current;
}
