// What every Tandem screen shares: who is here, the care toast (it outlives a screen change), whether tonight's paw
// is already held, and where "Done" leads.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useCareToast, useRaftUp } from '@/kits/pet-cove-kit';
import type { CareResult } from '@/kits/pet-cove-kit';
import { useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import { parseFrom } from './logic/params';
import { useQuery } from './query';
import type { Query } from './query';

export interface Ritual extends Query {
  me: Member;
  partner: Member | null;
  /** Otter names. */
  my: string;
  their: string;
  /** Show what a care entry was worth; null (nothing logged) shows nothing. */
  toastCare(result: CareResult | null): void;
  /** Is my paw already held tonight? Read at the moment it matters. */
  held(): boolean;
  /** The end of a ritual: back to whoever sent the person here, else Tandem home. */
  done(): void;
}
const Context = createContext<Ritual | null>(null);

export function RitualProvider({ me, children }: { me: Member; children: ReactNode }): ReactNode {
  const { partner } = useSession();
  const nav = useNav();
  const { features } = useFeatures();
  const query = useQuery();
  const { toastNode, show } = useCareToast();
  const mine = useRaftUp().mine;
  const paw = useRef(mine);
  useEffect(() => { paw.current = mine; }, [mine]);
  const my = useMyOtter()?.name ?? me.name;
  const their = usePartnerOtter()?.name ?? partner?.name ?? '';

  const toastCare = useCallback((r: CareResult | null) => { if (r) show(r); }, [show]);
  const held = useCallback(() => paw.current, []);
  const done = useCallback(() => {
    const from = parseFrom(query.params.get('from'));
    if (from && features.some((f) => f.id === from.module)) nav.open(from.module, from.path, { replace: true });
    else nav.go(query.fast ? '/?fast=1' : '/', { replace: true });
  }, [features, nav, query]);

  const value = useMemo<Ritual>(() => ({ ...query, me, partner, my, their, toastCare, held, done }), [query, me, partner, my, their, toastCare, held, done]);
  return <Context value={value}>{children}{toastNode}</Context>;
}

export function useRitual(): Ritual {
  const value = useContext(Context);
  if (!value) throw new Error('useRitual needs RitualProvider');
  return value;
}
