// Which kit the components talk to: the live one, unless a test or the demo page provides another.
import { createContext, useContext } from 'react';
import { liveKit } from '../api';
import type { Kit } from '../kit';

const KitContext = createContext<Kit | null>(null);

export const KitProvider = KitContext.Provider;

export function useKit(): Kit {
  return useContext(KitContext) ?? liveKit();
}
