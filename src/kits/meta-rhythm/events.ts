// In-process events other kits listen to. Nothing here is synced.
import type { RhythmEvent } from './types';

type Handler = (e: RhythmEvent) => void;
const handlers = new Map<RhythmEvent['type'], Set<Handler>>();

export function onRhythm<T extends RhythmEvent['type']>(
  type: T,
  cb: (e: Extract<RhythmEvent, { type: T }>) => void,
): () => void {
  let set = handlers.get(type);
  if (!set) handlers.set(type, (set = new Set()));
  const handler: Handler = (e) => cb(e as Extract<RhythmEvent, { type: T }>);
  set.add(handler);
  return () => {
    set.delete(handler);
  };
}

/** One listener's mistake never stops the others, or the kit. */
export function emit(e: RhythmEvent): void {
  for (const handler of [...(handlers.get(e.type) ?? [])]) {
    try {
      handler(e);
    } catch (err) {
      console.error(`[meta-rhythm] a '${e.type}' listener failed`, err);
    }
  }
}
