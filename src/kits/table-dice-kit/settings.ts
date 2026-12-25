// The two choices a member makes about dice. Both are their own: a partner's dice never change.
import { useCallback } from 'react';
import { useMySetting } from '@/core/services';
import { useComfort } from '@/kits/table-core-kit';
import { diceSkin } from './skins';
import type { DiceSkinId } from './types';

/** The viewing member's dice skin, from their table comfort settings. */
export function useMyDiceSkin(): DiceSkinId {
  const [comfort] = useComfort();
  return diceSkin(comfort.diceSkin).id;
}

/** "Show numbers on dice": `[on, setOn]`. */
export function useDiceNumerals(): [boolean, (on: boolean) => void] {
  const [on, set] = useMySetting<boolean>('table-dice-kit.numerals', false);
  const change = useCallback((next: boolean) => void set(next), [set]);
  return [on === true, change];
}
