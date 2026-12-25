// Writes for capsules (spec 4.13 and 4.14). Halves and drops go through the seal kit.
import { ConflictError, db, newId, now, session } from '@/core/sdk';
import { celebrate } from '@/core/fx';
import { day, deviceZone } from '@/core/services';
import { formatDate } from '@/core/ui';
import { hasMoment, keep, moment } from '@/kits/us-common-kit';
import { openEnvelope, sealEnvelope, unsendEnvelope } from '@/kits/us-seal-kit';
import { bothOpened, dueCapsuleNotices, isShort, yearCapsule, type Season } from './capsule';
import { NOTICE, say } from './copy';
import {
  CAPSULES, FEATURE, NOTES, capsuleRef, routes,
  type BottleBody, type Call, type Capsule, type CapsuleRow, type PhotoRef,
} from './model';
import { noticeOnce, send } from './store';

const me = (): { id: string; name: string } => {
  const m = session.get().me;
  return { id: m?.id ?? '', name: m?.name ?? 'Your partner' };
};

/** Creates this season's record, or finds the one the other phone just made. Needs a connection. */
export async function startYear(season: Season): Promise<void> {
  if (db.get(CAPSULES, season.id)) return;
  try {
    await db.set<Capsule>(CAPSULES, season.id, yearCapsule(season, { tz: deviceZone(), me: me().id, now: now() }), { ifRev: 0 });
  } catch (err) {
    if (err instanceof ConflictError || (err as Error)?.name === 'ConflictError') return; // the other phone was first: use theirs
    throw err;
  }
}

export async function announceHalf(c: CapsuleRow): Promise<void> {
  const mine = me();
  await send({
    title: say(NOTICE.half, { me: mine.name }), body: `It opens ${formatDate(c.openDay)}.`, path: routes.capsule(c.id), key: `${FEATURE}:half:${c.id}:${mine.id}`,
  });
}
const together = new Set<string>();
/** Both halves are in: once per capsule, whichever phone sees it first. */
export function halvesTogether(c: CapsuleRow): void {
  if (together.has(c.id) || hasMoment('capsule.sealed', c.id)) return;
  together.add(c.id);
  moment('capsule.sealed', { key: c.id, about: capsuleRef(c) });
}

export async function markOpened(c: CapsuleRow): Promise<void> {
  const { id } = me();
  if (c.opened[id] === undefined) await db.merge(CAPSULES, c.id, { opened: { [id]: now() } });
}
const settled = new Set<string>();
/** True while "the hardest thing" is on screen: that page stays plain, whatever arrives. */
export const plainPage = { open: false };
/** Once both of us have opened it: the reward and the keepsake, each once per capsule. */
export async function settleOpened(c: CapsuleRow): Promise<void> {
  const s = session.get();
  if (settled.has(c.id) || !s.me || !bothOpened(c, s.me.id, s.partner?.id)) return;
  settled.add(c.id);
  if (!isShort(c) && !hasMoment('capsule.opened', c.id) && !plainPage.open) celebrate('pearls');
  moment('capsule.opened', { key: c.id, about: capsuleRef(c), quiet: isShort(c) });
  await keep({ kind: 'capsule', day: c.openDay, title: c.title, by: 'both', source: capsuleRef(c) }, { auto: true });
}
export const setCall = (capsuleId: string, authorId: string, call: Call): Promise<unknown> => db.merge(CAPSULES, capsuleId, { calls: { [authorId]: call } });

export async function createCustom(o: { title: string; emoji: string; openDay: string }): Promise<string> {
  const id = newId();
  const mine = me();
  await db.set<Capsule>(CAPSULES, id, {
    v: 1, kind: 'custom', title: o.title.trim(), emoji: o.emoji, startDay: day.today(), openDay: o.openDay, createdBy: mine.id, createdAt: now(), opened: {},
  });
  void send({
    title: say(NOTICE.capNew, { me: mine.name }), body: `It opens ${formatDate(o.openDay)}.`, path: routes.capsule(id), key: `${FEATURE}:cap-new:${id}`,
  }).catch(() => undefined);
  return id;
}
export async function dropIn(c: CapsuleRow, o: { text: string; photo?: PhotoRef | null }): Promise<string> {
  const body: BottleBody = { v: 1, text: o.text.trimEnd(), paper: 'sand', ...(o.photo ? { photo: o.photo } : {}) };
  return sealEnvelope(NOTES, { label: c.title, rule: { type: 'on-day', day: c.openDay }, body, meta: { k: 'drop', rk: 'key', cap: c.id } });
}
export const takeOut = (dropId: string): Promise<unknown> => unsendEnvelope(NOTES, dropId);
export async function openCustom(c: CapsuleRow, theirDrops: string[]): Promise<void> {
  for (const id of theirDrops) await openEnvelope(NOTES, id, { tellSender: true });
  await markOpened(c);
}
export const sink = (id: string): Promise<unknown> => db.merge(CAPSULES, id, { deletedAt: now() });
export const raise = (id: string): Promise<unknown> => db.merge(CAPSULES, id, { deletedAt: null });

/** On my first visit after a capsule's day, my phone tells the other one (spec 7). */
export async function runCapsuleNotices(capsules: CapsuleRow[]): Promise<void> {
  const partner = session.get().partner;
  if (!partner) return;
  for (const c of dueCapsuleNotices(capsules, { partner: partner.id, now: now(), today: day.today() })) {
    await noticeOnce(`cap-ready.${c.id}`, () => send({
      title: NOTICE.capReady, body: `Sealed on ${formatDate(c.startDay)}.`, path: routes.capsule(c.id), key: `${FEATURE}:cap-ready:${c.id}:${partner.id}`,
    }));
  }
}
