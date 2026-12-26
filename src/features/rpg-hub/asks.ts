// What each partner asked for (rpg-hub.asks/{memberId}, shared) and keeping the campaign's settings in line with it (spec 4.8).
import { useCallback, useEffect, useRef } from 'react';
import { useMutualSwitch } from '@/core/consent';
import { db, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { toast } from '@/core/ui';
import { RpgError, rpg, useCampaign } from '@/kits/rpg-save';
import { effectiveKettle, wantTuning } from './derive';
import type { KettleDepth, Pace } from './derive';
import { S, say } from './strings';

export const ASKS = 'rpg-hub.asks';
/** A shared contract: rpg-campfire reads both documents and applies the same `effectiveKettle`. */
export interface AsksDoc { v: 1; gentler: boolean; kettle: KettleDepth }
const DEFAULTS: AsksDoc = { v: 1, gentler: false, kettle: 'embers' };

export const paceLabel = (pace: Pace): string => S[pace === 'weekends' ? 'pace.weekends' : 'pace.daily'];

export interface AsksView {
  mine: AsksDoc;
  /** Somebody asks for gentler untanglings. Never says who. */
  gentler: boolean;
  kettle: KettleDepth;
  ask(p: Partial<Pick<AsksDoc, 'gentler' | 'kettle'>>): void;
}
export function useAsks(): AsksView {
  const meId = useMe().id;
  const partnerId = usePartner()?.id;
  const mine = { ...DEFAULTS, ...useDoc<AsksDoc>(ASKS, meId).data };
  const theirs = { ...DEFAULTS, ...useDoc<AsksDoc>(ASKS, partnerId).data };
  const deep = useMutualSwitch('custom.rpg.deep-coals');
  const ask = useCallback((p: Partial<Pick<AsksDoc, 'gentler' | 'kettle'>>) => {
    const now = db.get<AsksDoc>(ASKS, meId)?.data;
    void db.merge<AsksDoc>(ASKS, meId, now ? p : { ...DEFAULTS, ...p });
  }, [meId]);
  return { mine, gentler: mine.gentler || theirs.gentler, kettle: effectiveKettle(mine.kettle, theirs.kettle, deep.active), ask };
}

/** The last pace this phone chose itself, so only somebody else's change is announced. */
let myPace: Pace | null = null;
export async function choosePace(pace: Pace): Promise<void> {
  const before = myPace;
  myPace = pace;
  try {
    await rpg.setSettings({ pace });
  } catch (err) {
    myPace = before;
    throw err;
  }
}

/** Mounted with Home and with the settings block. Both phones compute the same target, so one write settles it. */
export function useKeepSettings(): void {
  const { campaign } = useCampaign();
  const { online } = useConnection();
  const { gentler } = useAsks();
  const asksLoading = useDoc(ASKS, 'any').loading;
  const knottier = useMutualSwitch('custom.rpg.knottier');
  const table = useMutualSwitch('custom.rpg.open-table');
  const stored = campaign?.settings;
  const tuning = wantTuning(gentler, false, knottier.active);
  const openTable = table.active;

  const flying = useRef(false);
  const off = online && !asksLoading && knottier.ready && table.ready && stored !== undefined
    && (stored.tuning !== tuning || stored.openTable !== openTable);
  useEffect(() => {
    if (!off || flying.current) return;
    flying.current = true;
    void rpg.setSettings({ tuning, openTable }).catch((err: unknown) => {
      // offline, or the other phone was faster: the next change or visit tries again
      if (!(err instanceof RpgError)) throw err;
    }).finally(() => { flying.current = false; });
  }, [off, tuning, openTable]);

  const pace = stored?.pace;
  const known = useRef(pace);
  useEffect(() => {
    if (pace === undefined || pace === known.current) return;
    const news = known.current !== undefined && myPace !== pace;
    known.current = pace;
    myPace = null;
    if (news) toast(say('pace.toast', { label: paceLabel(pace) }), { icon: '👣', key: 'rpg-hub.pace' });
  }, [pace]);
}
