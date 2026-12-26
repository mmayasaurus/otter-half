// Two-key switches (spec 4.3). The keys themselves live in the platform's own opt-ins (`settings.setOptIn`), so the
// app has one record of each; this kit adds definitions, the paired-and-together rule, notices and the rows.
import { useCallback, useEffect, useMemo } from 'react';
import { db, now, session, useDoc, useSession } from '@/core/sdk';
import { settings, useMutualOptIn } from '@/core/services';
import type {
  ConsentDoc, LetThemKnowResult, MutualSwitchDef, MutualSwitchId, MutualSwitchState,
} from '../types';
import { LIFE, raftLife, useRaftLife } from '../data/life';
import { localDayOf } from '../platform/time';
import { sendToPartner, withdrawNotice } from '../platform/siblings';
import { str } from '../strings';
import { canLetThemKnow, computeActive, sentThisOnPeriod } from './logic';

export const CONSENT = 'meta-settings.consent';
const OPTINS = 'core.optins';
const PRIVACY_SCREEN = '/settings/privacy';

// ---------------------------------------------------------------- definitions

const defs = new Map<MutualSwitchId, MutualSwitchDef>();

export function defineMutualSwitch(def: MutualSwitchDef): void {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(def.id)) throw new Error(`defineMutualSwitch: "${def.id}" is not a valid id`);
  if (def.title.length > 28) throw new Error(`defineMutualSwitch: the title of "${def.id}" is over 28 characters`);
  if (def.blurb.length > 140) throw new Error(`defineMutualSwitch: the blurb of "${def.id}" is over 140 characters`);
  defs.set(def.id, def);
}

export function listMutualSwitches(): MutualSwitchDef[] {
  return [...defs.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
}

export function switchDef(id: MutualSwitchId): MutualSwitchDef | undefined {
  return defs.get(id);
}

defineMutualSwitch({
  id: 'tier.spicy', moduleId: 'meta-settings', sealed: true, order: 10, icon: '🌶️',
  title: str('switch.spicy.title'), blurb: str('switch.spicy.blurb'), detail: str('switch.spicy.detail'),
});
defineMutualSwitch({
  id: 'packs.holidays', moduleId: 'meta-settings', sealed: false, order: 20, icon: '🎏',
  title: str('switch.holidays.title'), blurb: str('switch.holidays.blurb'), detail: str('switch.holidays.detail'),
});

// ---------------------------------------------------------------- state

const tagOf = (id: MutualSwitchId) => `consent:${id}`;

function loaded(): boolean {
  return !db.isLoading(OPTINS) && !db.isLoading(LIFE);
}

/** Both keys, for this module only. Nothing outside may learn `theirs`. */
function keysNow(id: MutualSwitchId): { mine: boolean; active: boolean } {
  if (session.get().status !== 'ready' || !loaded()) return { mine: false, active: false };
  const { mine, theirs } = settings.getOptIn(id);
  const paired = session.get().partner !== null;
  return { mine, active: computeActive({ mine, theirs, paired, together: raftLife().state === 'together' }) };
}

/** A plain read of the local cache, for code outside React. False until everything it needs has loaded. */
export function isSwitchActive(id: MutualSwitchId): boolean {
  return keysNow(id).active;
}

/** Loads what the reads above need. LockerRuntime calls it once, early. */
export async function loadSwitches(): Promise<void> {
  await Promise.all([OPTINS, CONSENT, LIFE].map((coll) => db.load(coll)));
}

export async function letThemKnow(id: MutualSwitchId): Promise<LetThemKnowResult> {
  const { me, partner } = session.get();
  if (!me || !partner) return 'no-partner';
  const { mine, active } = keysNow(id);
  if (!mine || active) return 'not-on';
  const record = db.get<ConsentDoc>(CONSENT, id)?.data;
  const onAt = record?.onAt?.[me.id] ?? 0;
  const at = now();
  if (!canLetThemKnow({ mine, active, partnerExists: true, onAt, notice: record?.notice?.[me.id], nowMs: at })) {
    return 'already-sent';
  }
  // Written down first: one invitation is the promise, and a lost one is better than two.
  await db.merge<ConsentDoc>(CONSENT, id, { v: 1, notice: { [me.id]: { at, forOnAt: onAt } } });
  const def = switchDef(id);
  await sendToPartner({
    kind: 'consent.invite',
    title: str('notice.partner.invite.title', { name: me.name }),
    body: str('notice.partner.invite.body', { title: def?.title ?? id }),
    link: PRIVACY_SCREEN,
    tag: tagOf(id),
    sealed: def?.sealed ?? true,
    icon: def?.icon,
  });
  return 'sent';
}

export async function setMine(id: MutualSwitchId, on: boolean, o: { letThemKnow?: boolean } = {}): Promise<void> {
  const me = session.get().me;
  if (!me) return;
  const before = keysNow(id);
  const writes: Promise<unknown>[] = [settings.setOptIn(id, on)]; // on this phone in the same frame
  if (on && !before.mine) writes.push(db.merge<ConsentDoc>(CONSENT, id, { v: 1, onAt: { [me.id]: now() } }));
  await Promise.all(writes);
  if (!on) {
    if (before.mine) await withdrawNotice(tagOf(id), 'partner'); // an invitation, or news that it is open
    return;
  }
  const { active } = keysNow(id);
  if (active && !before.active) {
    const def = switchDef(id);
    await sendToPartner({
      kind: 'consent.open',
      title: str('notice.partner.open.title', { title: def?.title ?? id }),
      link: PRIVACY_SCREEN,
      tag: tagOf(id),
      sealed: def?.sealed ?? true,
      icon: def?.icon,
    });
    await withdrawNotice(tagOf(id), 'me'); // an invitation I have just taken up
  } else if (!active && o.letThemKnow) {
    await letThemKnow(id);
  }
}

export function useMutualSwitch(id: MutualSwitchId): MutualSwitchState {
  const { me, partner } = useSession();
  const keys = useMutualOptIn(id);
  const record = useDoc<ConsentDoc>(CONSENT, id);
  const lifeLoading = useDoc(LIFE, 'raft').loading;
  const life = useRaftLife();
  useEffect(() => {
    void loadSwitches().catch(() => undefined); // offline: the hooks above already show what the cache holds
  }, []);

  const ready = me !== null && !keys.loading && !lifeLoading;
  const mine = ready && keys.mine;
  const active = ready
    && computeActive({ mine, theirs: keys.theirs, paired: partner !== null, together: life.state === 'together' });
  const onAt = (me && record.data?.onAt?.[me.id]) || 0;
  const notice = me ? record.data?.notice?.[me.id] : undefined;
  const offered = ready && canLetThemKnow({ mine, active, partnerExists: partner !== null, onAt, notice, nowMs: now() });
  const sentAt = mine && notice && sentThisOnPeriod({ onAt, notice }) ? notice.at : undefined;

  const change = useCallback((on: boolean, o?: { letThemKnow?: boolean }) => setMine(id, on, o), [id]);
  const tell = useCallback(() => letThemKnow(id), [id]);
  return useMemo(
    () => ({
      mine, active, ready, setMine: change, canLetThemKnow: offered, letThemKnow: tell,
      ...(sentAt === undefined ? {} : { noticeSentOn: localDayOf(sentAt) }),
    }),
    [mine, active, ready, change, offered, tell, sentAt],
  );
}
