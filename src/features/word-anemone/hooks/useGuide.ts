// The how-to sheet. The kit opens it by itself 400 ms after mounting unless it already knows the player has seen it;
// on a slow start that answer comes later, so a sheet nobody asked for goes away again once it does.
import { useCallback, useState } from 'react';
import { useHowTo } from '@/kits/word-play-kit';
import { MODULE } from '../config';

export function useGuide(): { open: boolean; show(): void; hide(): void } {
  const { open, show, hide, firstVisit } = useHowTo(MODULE);
  const [asked, setAsked] = useState(false);
  return {
    open: open && (asked || firstVisit),
    show: useCallback(() => {
      setAsked(true);
      show();
    }, [show]),
    hide: useCallback(() => {
      setAsked(false);
      hide();
    }, [hide]),
  };
}
