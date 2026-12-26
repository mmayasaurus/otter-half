// What an otter is up to, and whether my partner is in the Cove right now (spec 4.16). Never a "last seen".
import { useEffect, useMemo, useState } from 'react';
import { now, setPresence, useDoc, usePresence, useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { COLL, COVE, COVE_AREA } from './constants';
import { CoveError } from './errors';
import { useEngine, useLists, useMinute } from './hooks';
import { deriveWhereabouts, inCoveNow } from './logic/whereLogic';
import { ensureCove, memberOf, patchMember } from './store';
import type { MemberId, Whereabouts } from './types';
import { lowTideOn, shelteringNow } from './warmth';

/** Accepts home, voyage and asleep. Resting and sheltering follow from Low Tide and Sheltering. */
export async function setWhereabouts(w: Whereabouts): Promise<void> {
  if (w.state === 'resting' || w.state === 'sheltering') throw new CoveError('derived-state', `"${w.state}" follows from Low Tide or Sheltering`);
  if (w.state === 'voyage' && (!Number.isFinite(w.until) || typeof w.label !== 'string' || !w.label.trim())) throw new CoveError('invalid', 'A voyage has a label and a time to be back');
  await ensureCove();
  if (w.state === 'asleep') await patchMember({ asleepUntil: w.until ?? now() + COVE.asleepHours * 3_600_000 });
  else if (w.state === 'voyage') await patchMember({ where: { state: 'voyage', until: w.until, label: w.label.trim().slice(0, 60) } });
  else await patchMember({ where: { state: 'home', until: null, label: null } });
}

export function useWhereabouts(memberId: MemberId): Whereabouts {
  useEngine();
  const today = useDayKey();
  const minute = useMinute();
  const lists = useLists([COLL.members, COLL.mine]);
  const meId = useSession().me?.id;
  const next = useMemo(() => {
    const m = memberOf(memberId);
    const mine = memberId === meId;
    const at = now();
    return deriveWhereabouts({
      where: m.where,
      asleepUntil: m.asleepUntil,
      sheltering: mine ? shelteringNow(memberId, at) : (m.shelter?.until ?? 0) > at,
      resting: lowTideOn(m, today) && (mine || m.lowTide?.visible === true),
    }, at);
  }, [memberId, meId, today, minute, lists]);
  // Keep the identity while nothing changed, so it can sit in dependency arrays.
  const key = JSON.stringify(next);
  return useMemo(() => JSON.parse(key) as Whereabouts, [key]);
}

/** My privacy levels, written by the Locker. The rule itself is `shapePresence`, the same one the shell asks. */
const PRIVACY = 'meta-settings.privacy';
/** May my phone say where I am? No while unknown, and no for someone who shares less than the area. */
function useMayShowPlace(): boolean {
  const privacy = useDoc(PRIVACY, useSession().me?.id);
  const levels = privacy.loading ? undefined : privacy.data; // a new object whenever the document changes
  const [may, setMay] = useState(false);
  useEffect(() => {
    let current = true;
    if (!levels) { setMay(false); return undefined; }
    import('@/core/consent').then(
      ({ shapePresence }) => { if (current) setMay(shapePresence({ area: COVE_AREA }).area === COVE_AREA); },
      (error: unknown) => { console.warn('[pet-cove-kit] privacy settings did not load; sharing no place', error); if (current) setMay(false); },
    );
    return () => { current = false; };
  }, [levels]);
  return may;
}

let inCove = 0;
/** Every pet screen calls this once at its root: my partner's phone may then say we are both here. */
export function useCovePresence(): void {
  const may = useMayShowPlace();
  useEffect(() => {
    if (!may) return undefined;
    if (inCove++ === 0) setPresence({ cove: true });
    return () => { if (--inCove === 0) setPresence({ cove: null }); };
  }, [may]);
}

/** Where a member on a quiet tide says so. Read only, as the shell asks of anyone who shows presence. */
const FLOAT = 'meta-home.float';

/** True while my partner has a Cove screen open. Nothing finer, never when they were last here. */
export function usePartnerInCove(): boolean {
  const p = usePresence();
  const float = useDoc<{ veil?: boolean }>(FLOAT, useSession().partner?.id);
  return !float.loading && inCoveNow(p, float.data?.veil === true);
}
