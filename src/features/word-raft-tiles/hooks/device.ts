// What stays on this phone: drafts, what I have watched arrive, an unsent par and an unsent note.
import { del, get, keys, set } from 'idb-keyval';
import { MODULE } from '../config';

type Kind = 'draft' | 'seen' | 'par' | 'note';
const keyOf = (kind: Kind, id: string) => `${MODULE}:${kind}:${id}`;

/** Private browsing can refuse storage, at once or later; then a draft simply does not outlive the page. */
const attempt = (work: () => Promise<unknown>): void => {
  void (async () => work())().catch(() => undefined);
};

export const device = {
  async read<T>(kind: Kind, id: string): Promise<T | undefined> {
    try {
      return await get<T>(keyOf(kind, id));
    } catch {
      return undefined;
    }
  },
  write(kind: Kind, id: string, value: unknown): void {
    attempt(() => set(keyOf(kind, id), value));
  },
  clear(kind: Kind, id: string): void {
    attempt(() => del(keyOf(kind, id)));
  },
  /** Forgets everything about games that are not on the water any more. */
  async tidy(active: ReadonlySet<string>, shown: ReadonlySet<string>): Promise<void> {
    try {
      for (const key of await keys()) {
        if (typeof key !== 'string' || !key.startsWith(`${MODULE}:`)) continue;
        const [, kind, id = ''] = key.split(':');
        // A finished game in the lobby keeps its `seen`, or opening it would play its last move all over again.
        if (!active.has(id) && !(kind === 'seen' && shown.has(id))) await del(key);
      }
    } catch {
      // nothing to tidy without storage
    }
  },
};
