// Cards this member put back without a word (`skip(id, { quiet: true })`). The list stays on this phone: a shared note
// would be the very trace a quiet skip avoids. It only decides that such a card is not dealt straight back to its passer.
import { get, update } from 'idb-keyval';
import type { Db } from './db';

/** `<member>|<deckKey>` -> what was put back in the tide that is running there. */
export type PassedBook = Record<string, { cycle: number; ids: string[] }>;

const KEY = 'party-deck-kit.passed';
const MAX = 200;
const NONE: ReadonlySet<string> = new Set<string>();

/** Notes a card, newest last. A new tide starts its list afresh. */
export function withPassed(book: PassedBook, slot: string, cycle: number, ids: readonly string[]): PassedBook {
  const cur = book[slot]?.cycle === cycle ? book[slot].ids : [];
  return { ...book, [slot]: { cycle, ids: [...cur.filter((id) => !ids.includes(id)), ...ids].slice(-MAX) } };
}

export class PassedCards {
  private book: PassedBook = {};
  private loading: Promise<void> | null = null;

  constructor(private readonly me: string) {}

  /** Reads what this phone still knows from before; safe to call often. */
  load(): Promise<void> {
    this.loading ??= (async () => {
      try {
        const stored = (await get<PassedBook>(KEY)) ?? {};
        const now = this.book;
        this.book = stored;
        for (const [slot, { cycle, ids }] of Object.entries(now)) this.book = withPassed(this.book, slot, cycle, ids);
      } catch {
        // No device storage (a private window): the list then lasts until the app is closed.
      }
    })();
    return this.loading;
  }

  in(deckKey: string, cycle: number): ReadonlySet<string> {
    const kept = this.book[`${this.me}|${deckKey}`];
    return kept?.cycle === cycle ? new Set(kept.ids) : NONE;
  }

  add(deckKey: string, cycle: number, id: string): void {
    const slot = `${this.me}|${deckKey}`;
    this.book = withPassed(this.book, slot, cycle, [id]);
    void (async () => {
      try { await update<PassedBook>(KEY, (cur) => withPassed(cur ?? {}, slot, cycle, [id])); } catch { /* see load() */ }
    })();
  }
}

const books = new WeakMap<Db, Map<string, PassedCards>>();

/** One list per phone and member, whichever engine asks: a wildcard can be put back from any deck. */
export function passedOf(db: Db, me: string): PassedCards {
  let byMember = books.get(db);
  if (!byMember) books.set(db, (byMember = new Map()));
  let list = byMember.get(me);
  if (!list) byMember.set(me, (list = new PassedCards(me)));
  return list;
}
