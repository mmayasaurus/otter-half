// The two people, as every part of this module needs them.
import { useMemo } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';

export interface Couple {
  me: Member;
  partner: Member | null;
  /** 'your partner' until there is one. */
  partnerName: string;
}

export function useCouple(): Couple {
  const me = useMe();
  const partner = usePartner();
  return useMemo(() => ({ me, partner, partnerName: partner?.name ?? 'your partner' }), [me, partner]);
}

/** "your partner goes first" → "Your partner goes first". Names keep whatever case their owner chose. */
export function capital(line: string): string {
  return line.startsWith('your partner') ? `Y${line.slice(1)}` : line;
}
