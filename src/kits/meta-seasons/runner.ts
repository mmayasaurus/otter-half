// The work nobody taps for (4.14): guesses, crediting, washed-up gifts, claim repair, Raft Day Pearls and the
// once-only moments. Every task is safe to run twice, and on both phones at once.
import { guessHemisphere, deviceTimeZone, seasonLabel, seasonStartOn } from './calendar/seasons';
import { ymd } from './calendar/dates';
import { raftDayDate, raftDaysSoFar } from './calendar/raftday';
import { tideOn } from './calendar/tides';
import { PATH_HEADLINE_STEP, PATH_STEPS, PATHS, shortTitle } from './content/paths';
import type { Core } from './core';
import { COLL, MARK, RAFT_DOC, type StepDoc, stepsColl, type WashedDoc, washedId } from './docs';
import { ConflictError, OfflineError } from '@/core/sdk';
import { mark, markCatalog, raftAnswers, send, settleRaftDay } from './actions';
import { isPending, repairClaims } from './paths/claims';
import { creditPlan } from './paths/engine';
import { t, tideTitleKey } from './strings';
import type { FeedPost } from './types';

const post = async (core: Core, p: Omit<FeedPost, 'moduleId' | 'actors'>): Promise<void> => {
  await core.ports().post?.({ ...p, moduleId: 'meta-seasons', actors: 'raft' });
};

/** 1. My guess, and the pairing day once there are two of us. */
export async function settingsTask(core: Core): Promise<void> {
  const { me, partner } = core.data.people();
  if (!me) return;
  if (!core.snap().guesses[me.id]) {
    await core.data.merge(COLL.settings, RAFT_DOC, { guess: { [me.id]: guessHemisphere(deviceTimeZone()) } });
  }
  if (!partner || core.snap().settings.pairedDay) return;
  // The second member's arrival, on the calendar of the member who made the Raft: the same label on both phones.
  const [creator, second] = [me, partner].sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
  const pairedDay = core.ports().localDay(creator.id, second.joinedAt);
  for (let attempt = 0; attempt < 2 && !core.snap().settings.pairedDay; attempt++) {
    try {
      await core.data.merge(COLL.settings, RAFT_DOC, { pairedDay }, { ifRev: core.snap().settingsRev });
      return;
    } catch (e) {
      if (e instanceof OfflineError) return; // the next run tries again
      if (!(e instanceof ConflictError)) throw e;
    }
  }
}

/** 3. Steps for the days on record. */
export async function stepsTask(core: Core): Promise<void> {
  const s = core.snap();
  const plan = creditPlan({
    chart: core.ports().chart(), openDay: s.paths.openDay, recorded: s.paths.recorded,
    explicitId: s.state.activePathId, season: s.now.season,
  });
  for (const c of plan) {
    const doc: StepDoc = { day: c.day, slot: c.slot, at: core.ports().now() };
    await core.data.set(stepsColl(c.pathId), c.id, doc);
    core.ports().bump?.('meta-seasons.steps');
    core.ports().bump?.('meta-seasons.pathSteps');
  }
}

/** 4. A small tide leaves its gift once the Raft has a stamp on a day inside the window. */
export async function washTask(core: Core): Promise<void> {
  const s = core.snap();
  for (const d of core.ports().chart()) {
    if (d.stamps < 1 || d.day > s.today) continue;
    const o = tideOn(d.day, s.settings.hemisphere);
    if (!o) continue;
    const { tide } = o;
    const year = o.year;
    const id = washedId(tide.id, year);
    if (core.snap().washed.some((w) => w.tideId === tide.id && w.year === year)) continue;
    // Later years bring shells (4.13), so the feed line about the gift itself is only true the first time.
    const returning = core.snap().claims.has(tide.id);
    const doc: WashedDoc = { tideId: tide.id, year, day: d.day };
    await core.data.merge(COLL.washed, id, doc);
    await send(core, {
      to: 'both', cls: 'app', kind: 'tide.washed', title: t('notice.washed'), link: `/almanac/tide/${tide.id}`, tag: id,
    });
    if (!returning) {
      await post(core, { kind: 'tide.gift', line: tide.feedLine, icon: tide.gift.icon, link: `/almanac/tide/${tide.id}`, weight: 2, dedupeKey: id });
    }
  }
}

/** Older reveals are cleared up without a notice: their news is long read. */
const REVEAL_NEWS_MS = 2 * 86_400_000;

/** 6. Three Pearls for every Raft Day with both answers in, and an end to the notices that asked for them. */
export async function raftDayTask(core: Core): Promise<void> {
  const { settings, today, marks } = core.snap();
  if (!settings.pairedDay) return;
  if (!core.isLoaded(COLL.raftday)) await core.need(COLL.raftday);
  const me = core.data.people().me!.id;
  let failure: unknown;
  for (let n = raftDaysSoFar(today, settings.pairedDay); n >= 1; n--) {
    if (marks.has(MARK.raftRevealed(n)) && marks.has(MARK.raftSettled(n, me))) continue;
    const { revealed, first, completedAt } = raftAnswers(core, n);
    if (!revealed) continue;
    try {
      await settleRaftDay(core, n, first === 'partner' && core.ports().now() - (completedAt ?? 0) < REVEAL_NEWS_MS);
    } catch (e) {
      failure ??= e; // the Pearls do not wait for a notice
    }
    if (marks.has(MARK.raftRevealed(n))) continue;
    const sourceId = raftDayDate(n, settings.pairedDay).slice(0, 7);
    if (isPending(await core.ports().grant({ key: 'milestone.raft-day', sourceId }))) continue;
    if (!(await mark(core, MARK.raftRevealed(n)))) continue;
    core.ports().bump?.('meta-seasons.raft-days');
    await post(core, {
      kind: 'raftday.done', line: t('feed.raftday', { n }), icon: '🛟', link: `/almanac/raft-days/${n}`, weight: 2,
      dedupeKey: MARK.raftRevealed(n),
    });
  }
  if (failure !== undefined) throw failure;
}

/** 7. Things worth saying once: only on the day itself, so a long absence never brings a pile of old news. */
export async function momentsTask(core: Core): Promise<void> {
  const { now, today, settings } = core.snap();
  const season = seasonLabel(now.season, settings.names);

  if (seasonStartOn(today, settings.hemisphere) === today && (await mark(core, MARK.season(now.seasonKey)))) {
    const id = MARK.season(now.seasonKey);
    await send(core, { to: 'both', cls: 'app', kind: 'season.beat', title: t('notice.season', { season }), link: '/almanac', tag: id });
    await post(core, { kind: 'season.turn', line: t('feed.season', { season }), link: '/almanac', weight: 1, dedupeKey: id });
  }

  const tide = tideOn(today, settings.hemisphere);
  if (tide && tide.start === today) {
    const id = MARK.tide(tide.tide.id, tide.year);
    if (await mark(core, id)) {
      const { title } = tide.tide;
      await send(core, { to: 'both', cls: 'app', kind: 'tide.open', title: t(tideTitleKey(title), { title }), link: '/almanac', tag: id });
    }
  }

  if (now.raftDayNumber !== null) {
    const n = now.raftDayNumber;
    if (await mark(core, MARK.raftDay(n))) {
      await send(core, {
        to: 'both', cls: 'app', kind: 'raftday.today', title: t('notice.raftday', { n }), link: `/almanac/raft-days/${n}`, tag: MARK.raftDay(n),
      });
    }
  }

  for (const d of now.yourDays) {
    const id = MARK.yours(d.id, ymd(today).y);
    if (!(await mark(core, id))) continue;
    const link = `/almanac/days/${d.id}`;
    await send(core, { to: 'both', cls: 'app', kind: 'yours.today', title: t('notice.yours', { label: d.label }), link, tag: id });
    await post(core, { kind: 'yours.today', line: t('feed.yours', { label: d.label }), icon: '🎏', link, weight: 2, dedupeKey: id });
  }
}

/** 5b and 7. What a path leaves behind: gift notices, the headline, and the finished path. */
export async function pathMomentsTask(core: Core): Promise<void> {
  let failure: unknown;
  for (const path of PATHS) {
    const { steps, claimable } = core.snap().paths.progress[path.id];
    const link = `/almanac/paths/${path.id}`;
    // One notice per path for the furthest item that is still wrapped; the marks cover the ones before it.
    let told = false;
    for (const n of [...claimable].reverse()) {
      if (!path.steps[n - 1].reward.itemRef || !(await mark(core, MARK.gift(path.id, n))) || told) continue;
      told = true;
      await send(core, {
        to: 'both', cls: 'app', kind: 'path.gift', title: t('notice.gift', { path: shortTitle(path) }), link, tag: `path.${path.id}`,
      });
    }
    const headline = path.steps[PATH_HEADLINE_STEP - 1];
    if (steps >= PATH_HEADLINE_STEP && (await mark(core, MARK.headline(path.id)))) {
      await post(core, {
        kind: 'path.headline', line: t('feed.headline', { item: headline.name!, path: path.title }), icon: headline.icon, link, weight: 3,
        dedupeKey: MARK.headline(path.id),
      });
    }
    if (steps >= PATH_STEPS && !core.snap().marks.has(MARK.finished(path.id))) {
      // The card first: it is keyed by the path, so a second request changes nothing, and one that failed is asked again.
      try {
        await core.ports().saveCard?.({
          kind: 'season-path', id: path.id, title: path.title, line: path.finishLine,
          data: { pathId: path.id, season: path.season, icon: path.icon, headline: headline.name, day: core.snap().today },
        });
      } catch (e) {
        failure ??= e;
        continue;
      }
      if (!(await mark(core, MARK.finished(path.id)))) continue;
      core.ports().bump?.('meta-seasons.paths-walked');
      await post(core, {
        kind: 'path.finished', line: t('feed.finished', { path: path.title }), icon: path.icon, link, weight: 3, dedupeKey: MARK.finished(path.id),
      });
    }
  }
  if (failure !== undefined) throw failure;
}

export interface Runner {
  /** Runs every task now, or once more after the run in progress. Resolves when things are quiet. */
  run(): Promise<void>;
}

export function createRunner(core: Core): Runner {
  const tasks: [string, (core: Core) => Promise<unknown>][] = [
    ['settings', settingsTask], ['steps', stepsTask], ['washed', washTask], ['claims', repairClaims],
    ['raftday', raftDayTask], ['catalog', markCatalog], ['moments', momentsTask], ['paths', pathMomentsTask],
  ];
  const logged = new Set<string>();
  let running: Promise<void> | null = null;
  let again = false;

  const once = async () => {
    // Without the marks and steps on file a second phone would repeat what is already done.
    if (!core.data.people().me) return;
    await core.ready();
    for (const [name, task] of tasks) {
      try {
        await task(core);
      } catch (e) {
        if (logged.has(name)) continue;
        logged.add(name);
        console.warn(`[almanac] ${name} will be tried again`, e);
      }
    }
  };

  return {
    run() {
      if (running) {
        again = true;
        return running;
      }
      running = (async () => {
        try {
          // A document that lands during a run may ask for another; the tasks settle, so this ends. The limit is a belt.
          for (let i = 0; i < 6; i++) {
            again = false;
            await once();
            if (!again) return;
          }
        } catch (e) {
          if (!logged.has('ready')) console.warn('[almanac] the calendar is waiting for its documents', e);
          logged.add('ready');
        } finally {
          running = null;
        }
      })();
      return running;
    },
  };
}
