// Which books are new to me: bound since the last time I had seen them all, and not opened yet.
import { useCallback, useMemo } from 'react';
import { useMySetting } from '@/core/services';
import { KEY } from '../config';
import type { Bound } from '../data';

export function useShelf(books: readonly Bound[]): { isNew: (b: Bound) => boolean; opened: (id: string) => void } {
  const [seen, setSeen] = useMySetting<number>(KEY.shelfSeen, 0);
  const [read, setRead] = useMySetting<string[]>(KEY.opened, []);
  const fresh = useMemo(() => new Set(books.filter((b) => b.book.boundAt > seen && !read.includes(b.id)).map((b) => b.id)), [books, seen, read]);
  const opened = useCallback((id: string) => {
    if (!fresh.has(id)) return;
    // The last new one: a single date says it all again.
    if (fresh.size === 1) { void setSeen(Math.max(...books.map((b) => b.book.boundAt))); void setRead([]); } else void setRead([...read, id]);
  }, [fresh, books, read, setSeen, setRead]);
  return { isNew: (b) => fresh.has(b.id), opened };
}
