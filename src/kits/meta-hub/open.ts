// How a tile asks its page to open a sheet, and how anything opens a feature.
import { createContext, useCallback, useContext } from 'react';
import { go, link } from '@/core/nav';
import { sfx } from '@/core/fx';
import { useHubMe, useOpened } from './stores';

export type OpenSheet = (id: string, inviteId?: string) => void;
export const SheetContext = createContext<OpenSheet | null>(null);

export function openFeature(id: string, path: string = link(id)): void {
  sfx.play('tap');
  go(path);
}

/** First tap introduces, later taps go straight in (unless the member always wants straight in). */
export function useTap(openSheet: OpenSheet): (id: string) => void {
  const { opened, ready } = useOpened();
  const { straightIn } = useHubMe();
  return useCallback(
    (id) => {
      if (straightIn || (ready && opened.has(id))) openFeature(id);
      else openSheet(id);
    },
    [opened, ready, straightIn, openSheet],
  );
}

export const useSheetOpener = (): OpenSheet | null => useContext(SheetContext);
