// What every screen of the board shares: the items, who is where, what is new to me, and the writes.
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { now, useCollection, useConnection, usePresence, type Member } from '@/core/sdk';
import { useInbox, useMySetting } from '@/core/services';
import { useUs, type LocalDay } from '@/kits/us-common-kit';
import { isBurstKeyOf } from './burst';
import { send } from './inkStore';
import { newestPinFirst, toItems } from './items';
import { isOnBoard } from './layout';
import { NO_SEEN, isNew, isUnopened, markSeen, mergeSeen, sameSeen } from './seen';
import { createStore, type Store } from './store';
import type { BoardPrefs, Item, ItemData, Seen, Wash, WashDoc } from './types';
import { COLL } from './wash';

const DEFAULT_PREFS: BoardPrefs = { pen: 'ink', w: 2, noteColor: 'sand', hand: 'right', smooth: 1 };
const SEEN_WRITE_MS = 2000;

export interface BoardContextValue {
  me: Member;
  partner: Member | null;
  /** The partner's name, or a stand-in before they have joined. */
  partnerName: string;
  today: LocalDay;
  online: boolean;
  loading: boolean;
  items: Item[];
  byId: ReadonlyMap<string, Item>;
  /** On the board now, newest pin first (the reading order). */
  onBoard: Item[];
  washes: Wash[];
  washesLoading: boolean;
  /** 'board', 'doodle:<id>' or null: only ever where they are now. */
  partnerAt: string | null;
  fresh(item: Item): boolean;
  wrapped(item: Item): boolean;
  see(id: string): void;
  prefs: BoardPrefs;
  setPrefs(change: Partial<BoardPrefs>): void;
  store: Store;
}

const Context = createContext<BoardContextValue | null>(null);
export function useBoard(): BoardContextValue {
  const value = use(Context);
  if (!value) throw new Error('useBoard() belongs inside <BoardProvider>');
  return value;
}

/** My private "seen" state: quick in memory, written at most every two seconds, merged with my other devices. */
function useSeen(items: Item[], me: string): { seen: Seen; see(id: string): void } {
  const [saved, save] = useMySetting<Seen>('us-board.seen', NO_SEEN);
  const [local, setLocal] = useState<Seen>(NO_SEEN);
  const seen = useMemo(() => mergeSeen(saved, local), [saved, local]);
  const latest = useRef({ seen, items, saved, save });
  latest.current = { seen, items, saved, save };
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const state = latest.current;
    if (!sameSeen(state.seen, state.saved)) send(state.save(state.seen));
  }, []);
  const see = useCallback(
    (id: string) => {
      const state = latest.current;
      const next = markSeen(state.seen, state.items, id, me, now());
      if (sameSeen(next, state.seen)) return;
      state.seen = next;
      setLocal(next);
      timer.current ??= setTimeout(flush, SEEN_WRITE_MS);
    },
    [me, flush],
  );
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);
  return { seen, see };
}

export function BoardProvider({ children }: { children: ReactNode }): ReactElement {
  const { me, partner, today } = useUs();
  const { docs, loading } = useCollection<ItemData>(COLL.items);
  const washDocs = useCollection<WashDoc>(COLL.archive);
  useCollection(COLL.state); // the wash compares against its revision
  const { online } = useConnection();
  const presence = usePresence();
  const partnerAt = partner && presence.online && typeof presence.state.usBoard === 'string' ? presence.state.usBoard : null;

  const items = useMemo(() => toItems(docs), [docs]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const onBoard = useMemo(() => items.filter(isOnBoard).sort(newestPinFirst), [items]);
  const washes = useMemo(() => washDocs.docs.filter((d) => d.data).map((d): Wash => ({ ...d.data, id: d.id })), [washDocs.docs]);
  const { seen, see } = useSeen(items, me.id);

  const env = useRef({ me, partner, items, partnerAt });
  env.current = { me, partner, items, partnerAt };
  const [store] = useState(() => createStore(() => env.current));

  const [savedPrefs, savePrefs] = useMySetting<Partial<BoardPrefs>>('us-board.prefs', DEFAULT_PREFS);
  const prefs = useMemo(() => ({ ...DEFAULT_PREFS, ...savedPrefs }), [savedPrefs]);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const setPrefs = useCallback((change: Partial<BoardPrefs>) => {
    prefsRef.current = { ...prefsRef.current, ...change };
    send(savePrefs(prefsRef.current));
  }, [savePrefs]);

  const value = useMemo<BoardContextValue>(
    () => ({
      me, partner, partnerName: partner?.name ?? 'your partner', today, online, loading, items, byId, onBoard, washes, washesLoading: washDocs.loading, partnerAt,
      fresh: (item) => !!partner && isNew(item, seen, me.id),
      wrapped: (item) => isUnopened(item, seen, me.id),
      see, prefs, setPrefs, store,
    }),
    [me, partner, today, online, loading, items, byId, onBoard, washes, washDocs.loading, partnerAt, seen, see, prefs, setPrefs, store],
  );
  return <Context value={value}>{children}</Context>;
}

/** Opening the board, or one pin, settles the inbox lines that pointed here. Only my own inbox is touched. */
export function useSettleInbox(active: boolean, itemId: string | null): void {
  const { partner } = useBoard();
  const { items, dismiss, markRead } = useInbox();
  const partnerId = partner?.id;
  useEffect(() => {
    for (const line of items) {
      if (line.feature !== 'us-board' || !line.key) continue;
      const mine = itemId !== null && (line.key === `us-board:gift:${itemId}` || line.key === `us-board:ink:${itemId}`);
      if (mine || (active && partnerId && isBurstKeyOf(line.key, partnerId))) send(dismiss(line.id));
      else if (active && line.key.startsWith('us-board:wash:') && line.readAt === null) send(markRead(line.id));
    }
  }, [items, active, itemId, partnerId, dismiss, markRead]);
}
