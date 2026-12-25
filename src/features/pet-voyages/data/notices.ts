// The inbox items of a voyage (spec 7.2) and its one line in the feed (7.3). Nothing here ever mentions what a
// partner has not done.
import { useEffect } from 'react';
import { link } from '@/core/nav';
import { activity, notify, useInbox } from '@/core/services';
import { formatTime } from '@/core/ui';
import { COPY, fill } from '../content/copy';
import { HOMECOMING_LINES } from '../content/lines';
import { FEATURE } from '../logic/config';
import { crewIds } from '../logic/phase';
import type { MemberId, VoyageDoc, VoyageId } from '../types';
import { placeOf } from './places';

export const noticeKey = {
  off: (id: VoyageId) => `pet-voyages:off:${id}`,
  /** one key per person, so that unpacking on one phone leaves the other phone's item alone */
  back: (id: VoyageId, to: MemberId) => `pet-voyages:back:${id}:${to}`,
  reply: (id: VoyageId) => `pet-voyages:reply:${id}`,
  open: (id: VoyageId) => `pet-voyages:open:${id}`,
};
const to = (id: VoyageId): string => link(FEATURE, `/v/${id}`);

export const notices = {
  off: (id: VoyageId, v: Pick<VoyageDoc, 'destinationId' | 'returnsAt'>, otterName: string) => notify.partner({
    feature: FEATURE, kind: 'info', key: noticeKey.off(id), link: to(id),
    title: `${otterName} set off for ${placeOf(v.destinationId).inText}`,
    body: `Room in the boat until ${formatTime(v.returnsAt)}.`,
  }),
  async back(id: VoyageId, v: VoyageDoc, me: MemberId, partner: MemberId | undefined): Promise<void> {
    const title = fill(HOMECOMING_LINES[0] as string, undefined, { place: placeOf(v.destinationId).inText }).replace(/\.$/, '');
    const crew = crewIds(v);
    const item = { feature: FEATURE, kind: 'info' as const, link: to(id), title };
    if (crew.includes(me)) await notify.me({ ...item, key: noticeKey.back(id, me) });
    if (partner && crew.includes(partner)) await notify.partner({ ...item, key: noticeKey.back(id, partner) });
  },
  reply: (id: VoyageId, v: Pick<VoyageDoc, 'destinationId'>, humanName: string) => notify.partner({
    feature: FEATURE, kind: 'turn', key: noticeKey.reply(id), link: to(id),
    title: `${humanName} sealed a reply from ${placeOf(v.destinationId).inText}`, body: 'Yours opens both.',
  }),
  open: (id: VoyageId, v: Pick<VoyageDoc, 'destinationId'>) => notify.partner({
    feature: FEATURE, kind: 'info', key: noticeKey.open(id), link: to(id),
    title: `Both replies from ${placeOf(v.destinationId).inText} are open`,
  }),
};

/** Take a notice back as soon as it shows up in my inbox while `when` holds: what it says has been seen. */
export function useClearNotice(key: string, when: boolean): void {
  const { items } = useInbox();
  const there = when && items.some((i) => i.key === key);
  useEffect(() => { if (there) void notify.clear(key); }, [there, key]);
}

/** One post per voyage. The feed puts the subject in front: "You", the partner's name or "You two". */
export function postReturn(id: VoyageId, v: VoyageDoc, otterName: (m: MemberId) => string): Promise<unknown> {
  const place = placeOf(v.destinationId).inText;
  const crew = crewIds(v);
  const rider = crew.find((m) => v.crew[m]?.role === 'riding');
  const text = crew.length === 1
    ? `sent ${otterName(crew[0] as string)} to ${place} and got a story back`
    : rider !== undefined ? `came home from ${place}, ${otterName(rider)} asleep in the bow` : `paddled home from ${place} together`;
  return activity.post({ feature: FEATURE, text, icon: '⛵', link: to(id), together: crew.length === 2, key: `pet-voyages:back:${id}` });
}

export const roomLine = (name: string, returnsAt: number): string => fill(COPY.widgetRoom, undefined, { name, clock: formatTime(returnsAt) });
