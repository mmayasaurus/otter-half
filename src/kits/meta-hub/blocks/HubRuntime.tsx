// Always mounted, draws nothing: records opens, notes what is new, sends invite answers given at sea, and shows
// the hub's two local toasts.
import { useEffect, useRef, type ReactElement } from 'react';
import { useMutualSwitch } from '@/core/consent';
import { go, useNav } from '@/core/nav';
import { now, useCollection, useConnection, useMe, usePartner, type Doc } from '@/core/sdk';
import { AvatarPair, toast } from '@/core/ui';
import { INVITES, JUST_NOW_MS, OPENED, PINS, flushAnswers, noteSeen, recordOpen } from '../data';
import { getHubFeature, noteSpicy, useRegistryIds, useVisible } from '../features';
import { noteOnline, usePins } from '../stores';
import { t } from '../strings';
import type { HubInvite, HubOpened, HubPin } from '../types';

const OPEN_AFTER_MS = 5000;

/** Five seconds in the same feature with the page visible count as opening it; a mis-tap leaves no trace. */
function useRecordOpens(): void {
  const { featureId } = useNav();
  const { features } = useVisible();
  const known = features.some((f) => f.id === featureId);
  useCollection<HubOpened>(OPENED);
  useEffect(() => {
    if (!featureId || !known) return;
    let timer = 0;
    let done = false;
    const watch = (): void => {
      window.clearTimeout(timer);
      if (done || document.visibilityState !== 'visible') return;
      timer = window.setTimeout(() => {
        done = true;
        recordOpen(featureId).catch(() => undefined);
      }, OPEN_AFTER_MS);
    };
    watch();
    document.addEventListener('visibilitychange', watch);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', watch);
    };
  }, [featureId, known]);
}

export function HubRuntime(): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const spicy = useMutualSwitch('tier.spicy').active;
  const registry = useRegistryIds();
  const pins = usePins();
  const { docs: pinDocs } = useCollection<HubPin>(PINS);
  const { docs: invites } = useCollection<HubInvite>(INVITES);
  const said = useRef(new Set<string>());
  useRecordOpens();

  useEffect(() => noteSpicy(spicy), [spicy]);
  useEffect(() => noteOnline(online), [online]);
  useEffect(() => {
    if (online) flushAnswers().catch(() => undefined);
  }, [online]);
  useEffect(() => {
    if (online && registry.ready) noteSeen(registry.ids).catch(() => undefined);
  }, [online, registry]);

  // My partner's pin has just completed Our shelf.
  useEffect(() => {
    if (!partner) return;
    const at = (doc: Doc<HubPin> | undefined): number => doc?.data?.at ?? 0;
    const find = (member: string, id: string): Doc<HubPin> | undefined => pinDocs.find((d) => d.data?.memberId === member && d.data.featureId === id);
    for (const id of pins.ours) {
      const theirs = at(find(partner.id, id));
      const key = `${id}|${theirs}`;
      if (theirs < at(find(me.id, id)) || now() - theirs > JUST_NOW_MS || said.current.has(key)) continue;
      said.current.add(key);
      const feature = getHubFeature(id);
      if (feature) toast(t('toast.ours.body', { title: feature.title }), { icon: feature.icon, tone: 'pearl' });
    }
  }, [pinDocs, pins.ours, me.id, partner]);

  // An invite of mine was just taken up. "Not now" says nothing here, by design.
  useEffect(() => {
    if (!partner) return;
    for (const { data: i, updatedBy } of invites) {
      if (i?.from !== me.id || i.state !== 'joined' || updatedBy === me.id || now() - (i.answeredAt ?? 0) > JUST_NOW_MS) continue;
      const key = `${i.id}|${i.answeredAt}`;
      const feature = getHubFeature(i.featureId);
      if (!feature || said.current.has(key)) continue;
      said.current.add(key);
      toast(t('toast.joined.body', { partner: partner.name, title: feature.title }), {
        icon: <AvatarPair size={26} />, action: { label: t('btn.join'), onClick: () => go(feature.inviteLink) },
      });
    }
  }, [invites, me.id, partner]);

  return null;
}
export default HubRuntime;
