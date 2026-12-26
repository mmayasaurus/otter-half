// Moments (spec 4.7): one way to say "we finished something". Features name events, never amounts.
import { FEED_TEXT_MAX, REWARDS } from './config';
import { realIO, type DuoIO } from './io';
import type { Ledger } from './ledger';
import type { GrantResult } from './platform';
import { fill, S } from './strings';
import { completedAt } from './sealed';
import { markDayCore, recordBestCore } from './tally';
import type { MemberId, MomentPlan, MomentReason, MomentResult, WordEvent } from './types';
import { checkId, oneLine, warnDev } from './validate';

type Finished = Extract<WordEvent, { type: 'finished' }>;

function grant(reason: MomentReason, key: string): MomentPlan['grants'][number] {
  const { shells, pearls, xp } = REWARDS[reason];
  return { reason, shells, pearls, xp, key };
}

/** A feed line is a predicate: one line, no trailing full stop. */
function predicate(text: string): string {
  return oneLine(text).replace(/\.+$/, '').slice(0, FEED_TEXT_MAX);
}

const STAT_RESULT = { win: 'win', loss: 'loss', draw: 'draw', clear: 'done', miss: 'done' } as const;

function planFinished(m: string, e: Finished, ctx: { meId: MemberId; hasPartner: boolean; title: string }): MomentPlan {
  const { meId } = ctx;
  // Co-op has no winner, so it never touches the head-to-head.
  const result = e.outcome === undefined || e.mode === 'coop' ? 'done' : STAT_RESULT[e.outcome];
  const plan: MomentPlan = {
    grants: [grant('play.finish', `${m}:fin:${e.ref}:${meId}`)],
    stat: { result, vs: e.mode !== 'solo' ? 'partner' : e.vsBot ? 'ai' : 'solo', mode: e.mode },
    onceKey: `${m}|finished|${e.ref}|${meId}`,
  };
  if (plan.stat && e.score !== undefined && Number.isFinite(e.score)) plan.stat.score = e.score;

  const cleared = e.mode === 'coop' && e.outcome === 'clear';
  if (e.outcome === 'win' || e.outcome === 'draw' || cleared) plan.grants.push(grant('play.win', `${m}:win:${e.ref}:${meId}`));
  // Pearls and shared feed lines are for things done together: a draw against the otter AI is not one.
  const together = ctx.hasPartner && (cleared || (e.outcome === 'draw' && e.mode !== 'solo'));
  if (together) {
    plan.grants.push(grant('pair.play', `${m}:tog:${e.ref}`));
    plan.tally = true;
    if (e.outcome === 'draw') plan.feed = { text: predicateLower(fill(S.drawFeed, { g: ctx.title })), together: true, key: `${m}:draw:${e.ref}` };
  }
  return plan;
}

/** fill() capitalises; a predicate starts in lower case. */
function predicateLower(text: string): string {
  const p = predicate(text);
  return p.charAt(0).toLowerCase() + p.slice(1);
}

export function planMoment(moduleId: string, event: WordEvent, ctx: { meId: MemberId; hasPartner: boolean; title: string }): MomentPlan {
  const m = moduleId;
  const { meId } = ctx;
  switch (event.type) {
    case 'finished':
      return planFinished(m, event, ctx);
    case 'together': {
      const onceKey = `${m}|together|${event.ref}|${meId}`;
      if (!ctx.hasPartner) return { grants: [], onceKey };
      const plan: MomentPlan = { grants: [grant('pair.play', `${m}:tog:${event.ref}`)], tally: true, onceKey };
      if (event.feedText) {
        plan.feed = { text: predicate(event.feedText), link: event.link, together: true, key: `${m}:togfeed:${event.ref}` };
      }
      return plan;
    }
    case 'best':
      // Carried out only when the stored best was really beaten.
      return {
        grants: [grant('play.best', `${m}:best:${event.key}:${event.value}:${meId}`)],
        onceKey: `${m}|best|${event.key}:${event.value}|${meId}`,
      };
    case 'milestone':
      return {
        grants: [],
        feed: { text: predicate(event.feedText), link: event.link, icon: event.icon, together: event.together, key: `${m}:ms:${event.key}` },
        onceKey: `${m}|milestone|${event.key}|${meId}`,
      };
  }
}

/** Runs a job whose failure must not reach the game. Resolves whether it went through. */
async function quietly(what: string, job: () => Promise<void>): Promise<boolean> {
  try {
    await job();
    return true;
  } catch (err) {
    warnDev(`${what} failed`, err);
    return false;
  }
}

/** Moments being sent right now, per device ledger. In memory only: after a restart an unfinished one may be sent again. */
const sending = new WeakMap<Ledger, Set<string>>();

function sendingFrom(ledger: Ledger): Set<string> {
  let keys = sending.get(ledger);
  if (!keys) sending.set(ledger, (keys = new Set()));
  return keys;
}

export async function wordMomentCore(io: DuoIO, moduleId: string, event: WordEvent): Promise<MomentResult> {
  const total: MomentResult = { shells: 0, pearls: 0, xp: 0 };
  checkId(moduleId, 'module id');
  const plan = planMoment(moduleId, event, {
    meId: io.me.id, hasPartner: io.partner !== null, title: io.platform.featureTitle(moduleId),
  });

  if (event.type === 'together' && !io.partner) return { ...total, skipped: 'no-partner' };
  if (event.type === 'best') {
    // The stored best is its own once-guard: the same value a second time is no improvement.
    total.improved = await recordBestCore(io, moduleId, event.key, event.value, event.higherIsBetter);
    if (total.improved) await send(io, moduleId, event, plan, total);
    return total;
  }

  const busy = sendingFrom(io.ledger);
  if (io.ledger.has(plan.onceKey) || busy.has(plan.onceKey)) return { ...total, skipped: 'duplicate' };
  busy.add(plan.onceKey);
  try {
    // Remembered last: when the app is closed half way or a job fails, the next call finishes the work. Every job has
    // its own key on the server, so what went through the first time is not paid or posted again.
    if (await send(io, moduleId, event, plan, total)) io.ledger.add(plan.onceKey);
  } finally {
    busy.delete(plan.onceKey);
  }
  return total;
}

/** Pays, records and posts a plan and adds what was paid to `total`. Resolves whether every job went through. */
async function send(io: DuoIO, moduleId: string, event: WordEvent, plan: MomentPlan, total: MomentResult): Promise<boolean> {
  // The tally counts the day the round was completed, not the day somebody got round to watching it.
  const at = plan.tally && 'ref' in event ? event.at ?? completedAt(io, moduleId, event.ref) : null;
  // Without a time, "now" is right only for the first report; whoever made that one has counted the day.
  const dayCounted = `${plan.onceKey}|day`;
  const countToday = async (mayComeAgain: boolean): Promise<void> => {
    if (at !== null || io.ledger.has(dayCounted)) return;
    await markDayCore(io, moduleId);
    if (mayComeAgain) io.ledger.add(dayCounted);
  };

  const jobs = await Promise.all([
    ...plan.grants.map((g) =>
      quietly(`grant ${g.reason}`, async () => {
        const shared = g.reason === 'pair.play';
        let got: GrantResult;
        try {
          got = await io.platform.grant(moduleId, g);
        } catch (err) {
          // This moment will be reported again, perhaps tomorrow: the day stays today.
          if (shared) await countToday(true);
          throw err;
        }
        total.shells += got.shells;
        total.pearls += got.pearls;
        total.xp += got.xp;
        // Straight after the Pearl, not after the slower jobs: once it is paid, no later call can count the day.
        if (shared && !got.duplicate) await countToday(false);
      }),
    ),
    quietly('stats', async () => {
      if (plan.stat) await io.platform.recordStat(moduleId, plan.stat, plan.onceKey);
    }),
    quietly('feed', async () => {
      if (plan.feed) await io.platform.postFeed(moduleId, plan.feed);
    }),
    quietly('tally', async () => {
      if (plan.tally && at !== null) await markDayCore(io, moduleId, at);
    }),
  ]);
  return jobs.every(Boolean);
}

/** Never throws: a game's finish path must not break because a reward could not be paid. */
export async function wordMoment(moduleId: string, event: WordEvent): Promise<MomentResult> {
  try {
    return await wordMomentCore(realIO(), moduleId, event);
  } catch (err) {
    warnDev('wordMoment failed', err);
    return { shells: 0, pearls: 0, xp: 0 };
  }
}
