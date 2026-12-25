// What a row can ask the thread to do. One stable object, so rows stay memoised.
import { createContext, useContext } from 'react';
import type { SfxName, SfxOptions } from '@/core/fx';
import type { MonthKey, Msg } from '../model';

export interface RowActions {
  menu(msg: Msg): void;
  reply(msg: Msg): void;
  /** toggle my reaction */
  react(msg: Msg, emoji: string): void;
  jump(to: { m: MonthKey; id: string }): void;
  photo(msg: Msg, n: number): void;
  sound(name: SfxName, options?: SfxOptions): void;
  /** Chat's own sound switch, for sounds that are not a named effect */
  soundOn(): boolean;
}
export const RowActionsContext = createContext<RowActions | null>(null);
export function useRowActions(): RowActions {
  const actions = useContext(RowActionsContext);
  if (!actions) throw new Error('us-chat: a message row was drawn outside the thread');
  return actions;
}
