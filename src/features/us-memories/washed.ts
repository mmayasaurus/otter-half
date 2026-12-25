// What floats back up today, and the vault it comes from. Its own file because Home's card needs only this.
import { useMemo } from 'react';
import { dailySeed, rng } from '@/core/gamekit';
import { useCollection, type Doc } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import type { Keepsake } from '@/kits/us-common-kit';
import { echoesFor, pickResurface, type Echo } from './logic';
import { COLL, ID, type Laugh, type VaultEntry } from './model';

export interface Washed { echoes: Echo[]; laugh: Laugh | null }

const asLaugh = (d: Doc<VaultEntry>): Laugh => ({ ...d.data, id: d.id, pending: d.pending });

export function useVault(): { laughs: Laugh[]; loading: boolean } {
  const { docs, loading } = useCollection<VaultEntry>(COLL.vault);
  const laughs = useMemo(() => docs.filter((d) => d.data).map(asLaugh).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1)), [docs]);
  return { laughs, loading };
}

/** The same on both phones whenever their dates agree (4.3, 4.7). */
export function useWashed(list: Keepsake[], laughs: Laugh[], today: string): Washed {
  return useMemo(() => {
    const echoes = echoesFor(list, today);
    return { echoes, laugh: pickResurface(laughs, today, echoes.length === 0, rng(dailySeed(`${ID}.laugh`)), (at) => day.key(at)) };
  }, [list, laughs, today]);
}

export function useSwitches(): { echoes: boolean; setEchoes(v: boolean): void; laughs: boolean; setLaughs(v: boolean): void } {
  const [echoes, setEchoes] = useMySetting(`${ID}.showEchoes`, true);
  const [laughs, setLaughs] = useMySetting(`${ID}.resurface`, true);
  return useMemo(() => ({ echoes, setEchoes: (v) => void setEchoes(v), laughs, setLaughs: (v) => void setLaughs(v) }), [echoes, setEchoes, laughs, setLaughs]);
}
