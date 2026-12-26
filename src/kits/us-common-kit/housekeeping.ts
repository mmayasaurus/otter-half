// Once a day, inside useUs() (spec 4.13): seed my place, notice milestones, clear out what has run its course.
import { useEffect } from 'react';
import { db, now, useConnection, type Doc } from '@/core/sdk';
import { day } from '@/core/services';
import { milestonesToNotice, repairMilestones } from './dateRules';
import { deleteExpiredDrafts } from './handoff';
import { skyId } from './ids';
import { longRemovedIds, type KeepsakeDoc } from './keepRules';
import { keep } from './keepsakes';
import { hasMoment, moment } from './moments';
import { COLL, PROFILE_ID, background, local, report, useMyQuietHours } from './platform';
import { patchProfile } from './profile';
import { planQuiet, planSeed, readProfile } from './profileRules';
import { skyOf } from './skyRules';
import { staleWaveIds, type WaveDoc } from './waveRules';
import { deviceZone } from './zones';
import type { People } from './ctx';
import type { LocalDay, Milestone, Sky, TogetherProfile, UsRef } from './types';

/** The ref a milestone's keepsake and moment share, whichever module notices it first. */
export const milestoneRef = (m: Pick<Milestone, 'id' | 'label'>): UsRef => ({
  module: 'us-common-kit', kind: 'milestone', id: m.id, title: m.label, emoji: '🎉',
});

async function step(name: string, work: () => Promise<void>): Promise<boolean> {
  try {
    await work();
    return true;
  } catch (error) {
    report(name, error);
    return false;
  }
}

const removeAll = async (coll: string, ids: string[]): Promise<void> => {
  await Promise.all(ids.map((id) => db.del(coll, id)));
};
const list = <T>(coll: string): Doc<T>[] => db.list<T>(coll).filter((d) => d.data != null);

async function seedProfile(me: string): Promise<void> {
  const stored = db.get<Partial<TogetherProfile>>(COLL.profile, PROFILE_ID)?.data;
  const locale = typeof navigator === 'undefined' ? undefined : navigator.language;
  const patch = planSeed(stored, me, { tz: deviceZone(), locale });
  if (patch) await patchProfile(patch);
}

async function noticeMilestones(since: LocalDay, today: LocalDay): Promise<void> {
  // Deleted for real, not soft: the same milestone is kept again, on the right day, when it comes.
  await Promise.all(repairMilestones(list<KeepsakeDoc>(COLL.keepsakes).map((d) => ({ ...d.data, id: d.id })), since, today).map((r) =>
    'remove' in r ? db.del(COLL.keepsakes, r.id) : db.merge(COLL.keepsakes, r.id, { day: r.day })));
  for (const m of milestonesToNotice(since, today)) {
    const ref = milestoneRef(m);
    await keep({ kind: 'milestone', day: m.day, title: m.label, by: 'both', source: ref }, { auto: true });
    const kind = m.kind === 'days' || m.kind === 'years' ? 'milestone.reached' : 'milestone.small';
    // The feed line opens the Almanac, which has the screen; the keepsake and every key stay the kit's own.
    if (m.fires && !hasMoment(kind, m.id)) moment(kind, { key: m.id, text: m.label, about: { ...ref, module: 'us-almanac' } });
  }
}

async function sweep(me: string): Promise<boolean> {
  const at = now();
  const results = [
    await step('clearing an old sky', async () => {
      const mine = db.get<Sky>(COLL.sky, skyId(me));
      if (mine?.data && !skyOf(mine.data, at)) await db.del(COLL.sky, mine.id);
    }),
    await step('clearing old waves', () => removeAll(COLL.waves, staleWaveIds(list<WaveDoc>(COLL.waves), me, at))),
    await step('clearing old handoffs', deleteExpiredDrafts),
    await step('clearing removed dates', () => removeAll(COLL.dates, longRemovedIds(list(COLL.dates), at))),
    await step('clearing removed keepsakes', () => removeAll(COLL.keepsakes, longRemovedIds(list(COLL.keepsakes), at))),
  ];
  return results.every(Boolean);
}

/** So that a date set just before midnight does not count as having stood overnight a minute later. */
const SINCE_SETTLE_MS = 6 * 3_600_000;

let queue: Promise<unknown> = Promise.resolve();

async function run({ me, tag }: People, today: LocalDay): Promise<void> {
  await Promise.all(Object.values(COLL).map((coll) => db.load(coll)));
  await step('seeding the profile', () => seedProfile(me.id));
  const { togetherSince: since, sinceSetAt = 0 } = readProfile(db.get<Partial<TogetherProfile>>(COLL.profile, PROFILE_ID)?.data);
  // A date has to stand overnight before it is acted on: a slip put right the same day must not be paid for, posted or
  // kept. Milestones are looked for over seven days, so one that falls on the day itself is noticed the next morning.
  const settled = day.key(sinceSetAt) !== today && now() - sinceSetAt >= SINCE_SETTLE_MS;
  const checked = `${today}|${since ?? ''}`;
  if (since && settled && local.get('milestonesChecked', tag, '') !== checked) {
    if (await step('noticing milestones', () => noticeMilestones(since, today))) local.set('milestonesChecked', tag, checked);
  }
  if (local.get('swept', tag, '') !== today && (await sweep(me.id))) local.set('swept', tag, today);
}

/** Long enough for my notification settings to have been read: until then they answer the defaults. */
const QUIET_SETTLE_MS = 3000;

/** Keep places[me].quiet in step with my notification settings, so a sender hears when a wave will really land. */
export function useQuietMirror(me: string, hasPlace: boolean): void {
  const { online, syncing } = useConnection();
  const { from, to } = useMyQuietHours();
  const ready = online && !syncing && hasPlace;
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      const patch = planQuiet(db.get<Partial<TogetherProfile>>(COLL.profile, PROFILE_ID)?.data, me, { from, to });
      if (patch) background('mirroring quiet hours', patchProfile(patch));
    }, QUIET_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [ready, me, from, to]);
}

/**
 * Runs when the phone is online and up to date: only then does "there is no profile yet" mean that nobody has
 * made one, rather than that this phone has not heard. `since` is listed because the date may arrive after the day began.
 */
export function useHousekeeping(p: People, today: LocalDay, since: LocalDay | undefined): void {
  const { online, syncing } = useConnection();
  const ready = online && !syncing;
  useEffect(() => {
    if (!ready) return;
    // One after another, never skipped.
    queue = queue.then(() => step('housekeeping', () => run(p, today)));
  }, [ready, p, today, since]);
}
