// Thanks store (spec 4.7). The rules are in thanksRules.ts, the stamp in ui/ThanksStamp.tsx.
import { useMemo } from 'react';
import { db, newId, now, useCollection, type Doc, type Json } from '@/core/sdk';
import { day, notify, useToday } from '@/core/services';
import { link } from '@/core/nav';
import { people, usePeople } from './ctx';
import { memberTag, refKey, stampId } from './ids';
import { US_MOMENTS } from './momentRules';
import { moment } from './moments';
import { announce, withdraw } from './notices';
import { COLL, DEV, background, cached } from './platform';
import { currentProfile } from './profile';
import { refLink } from './refLink';
import { canOpenThanks, planThanks, queryThanks, type ThanksDoc } from './thanksRules';
import type { CareCurrent, LocalDay, Thanks, ThanksInput, ThanksQuery, ThanksView, UsRef } from './types';

/**
 * Leave a thank-you for the partner. The kit sends the notification and fires the moment itself. Resolves with
 * the id, or '' when nothing was written (no partner yet, an empty note, a stamp without `about`).
 */
export async function giveThanks(t: ThanksInput): Promise<string> {
  const p = people();
  if (!p) return '';
  const today = day.today();
  const plan = planThanks(t, { me: p.me.id, partner: p.partner?.id ?? null, tag: p.tag, today, jarDay: currentProfile().jarDay, at: now() });
  if (!plan.ok) {
    if (DEV) console.warn(`us-common-kit: giveThanks did nothing — ${plan.why}`);
    return '';
  }
  if (plan.kind === 'stamp') {
    await cached(COLL.thanks);
    const about = plan.doc.about as UsRef;
    // Stamping twice, or from two devices, is one stamp: nothing is written, paid or announced again.
    if (db.get(COLL.thanks, plan.id)) return plan.id;
    await db.set(COLL.thanks, plan.id, plan.doc as unknown as Json);
    // Keyed, so that taking a stamp back and giving it again counts and pays once.
    moment('thanks.stamp', { key: `${refKey(about)}:${p.tag}`, quiet: stampsToday(p.me.id, today) > STAMPS_PAID_PER_DAY });
    background('announcing a stamp', announce(p, {
      feature: about.module, kind: 'gift', title: `${p.me.name} saw that: ${about.title}`, link: refLink(about), key: stampNoticeKey(about),
    }));
    return plan.id;
  }
  const id = newId();
  await db.set(COLL.thanks, id, plan.doc as unknown as Json);
  moment('jar.note');
  background('announcing a thank-you', notify.partner({
    feature: 'us-jar', kind: 'gift', title: `${p.me.name} dropped sea glass in the jar`, link: link('us-jar'), key: `us-thanks:${today}`,
  }));
  return id;
}

const STAMPS_PAID_PER_DAY = US_MOMENTS['thanks.stamp'].perDay ?? Infinity;
const stampsToday = (me: string, today: LocalDay): number =>
  db.list<ThanksDoc>(COLL.thanks).filter(({ data }) => data?.kind === 'stamp' && data.from === me && day.key(data.at) === today).length;

const stampNoticeKey = (about: UsRef): string => `us-stamp:${refKey(about)}`;

export async function takeBackStamp(about: UsRef): Promise<void> {
  const p = people();
  if (!p) return;
  await cached(COLL.thanks);
  const id = stampId(about, p.tag);
  if (!db.get(COLL.thanks, id)) return;
  await db.del(COLL.thanks, id);
  const theirs = p.partner != null && db.get(COLL.thanks, stampId(about, memberTag(p.partner.id, p.me.id))) !== undefined;
  background('withdrawing a stamp notice', withdraw(p, stampNoticeKey(about), !theirs));
}

/** Put a care current on my stamp, or take it off. */
export async function setStampCurrent(about: UsRef, current: CareCurrent | undefined): Promise<void> {
  const p = people();
  const id = p && stampId(about, p.tag);
  if (id && db.get(COLL.thanks, id)) await db.merge(COLL.thanks, id, { current: current ?? null });
}

/** The reader has read it. Nothing happens while it is sealed, or for the giver. */
export async function openThanks(id: string): Promise<void> {
  const p = people();
  if (!p) return;
  await cached(COLL.thanks);
  const data = db.get<ThanksDoc>(COLL.thanks, id)?.data;
  if (!data || data.to !== p.me.id || data.openedAt != null || !canOpenThanks(data, day.today())) return;
  await db.merge(COLL.thanks, id, { openedAt: now() });
}

const lists = new WeakMap<object, Thanks[]>();
const toList = (docs: Doc<ThanksDoc>[]): Thanks[] => {
  let all = lists.get(docs);
  if (!all) lists.set(docs, (all = docs.filter((d) => d.data).map((d) => ({ ...d.data, id: d.id }))));
  return all;
};

/** Newest first. Notes held for jar day reach their reader as `sealed: true`, without the words. */
export function useThanks(q: ThanksQuery = {}): ThanksView[] {
  const { me } = usePeople();
  const today = useToday();
  const { docs } = useCollection<ThanksDoc>(COLL.thanks);
  const query = JSON.stringify(q);
  return useMemo(() => queryThanks(toList(docs), JSON.parse(query) as ThanksQuery, me.id, today), [docs, query, me.id, today]);
}
