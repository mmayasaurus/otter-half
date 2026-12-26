// What the tray shows needs no inbox item any more (spec 4.4): neither mine for paper nor the goods kit's for a gift.
// A notice travels behind the thing it announces, so this follows the inbox instead of clearing once.
import { useEffect } from 'react';
import { notify, useInbox } from '@/core/services';
import { FEATURE } from '../data';
import type { TrayEntry } from '../logic/parcels';

export const noticeKey = ({ kind, id }: Pick<TrayEntry, 'kind' | 'id'>): string => (kind === 'gift' ? `pet-goods-kit:gift:${id}` : `${FEATURE}:parcel:${id}`);

export function useClearNotices(entries: readonly TrayEntry[]): void {
  const { items } = useInbox();
  useEffect(() => {
    const drawn = new Set(entries.map(noticeKey));
    for (const { key } of items) {
      if (key && drawn.has(key)) notify.clear(key, { who: 'me' }).catch((e: unknown) => console.warn('pet-pockets: clearing a pocket notice', e));
    }
  }, [entries, items]);
}
