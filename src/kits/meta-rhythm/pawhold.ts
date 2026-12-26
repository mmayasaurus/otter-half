// Paw Hold actions: accept a hold at once, resolve it against the waiting print, follow up, heal (spec 4.5).
import { getPref, setPref } from '@/core/prefs';
import { casUpdate } from './cas';
import { COLL, PREFS, RHYTHM, STATE_COUNTS, STATE_PAW } from './config';
import { today } from './clock';
import type { PawState } from './docs';
import { normalizePaw, resolvePress } from './paw';
import type { PressResult } from './paw';
import { shortName } from '@/core/copy';
import { crew, db, serverNow } from './platform';
import { port } from './ports';
import { half } from './purse';
import { isAshore } from './ashore';
import { dayDoc, pawState, start, touch, whenLoaded } from './store';
import { t } from './strings';
import { wake } from './wake';
import type { DayKey, MemberId } from './types';

interface Pending { by: MemberId; day: DayKey; at: number }

const readPending = (): Pending[] => {
  const raw = getPref<unknown>(PREFS.pawPending, []);
  return Array.isArray(raw) ? (raw as Pending[]).filter((p) => p && typeof p.day === 'string' && typeof p.at === 'number') : [];
};
/** My holds that are saved on this phone and not resolved yet, oldest first. */
export function pendingHolds(): Pending[] {
  const me = crew()?.me;
  return readPending().filter((p) => p.by === me);
}
function setPending(next: Pending[]): void {
  setPref(PREFS.pawPending, next.sort((a, b) => a.at - b.at));
  touch();
}

const sentPairs = (): string[] => getPref<string[]>(PREFS.pawSent, []);
/** My half of a print's pair, unless this phone already sent it. */
async function sendHalf(pairId: string): Promise<void> {
  if (sentPairs().includes(pairId)) return;
  const receipt = await half('pair.pawhold', pairId);
  if (receipt && !receipt.pending) setPref(PREFS.pawSent, [...sentPairs().filter((id) => id !== pairId), pairId].slice(-8));
}

/** Use today's hold. Accepted on this phone at once; the Raft follows as soon as the server answers. */
export async function pressPaw(): Promise<void> {
  start();
  const c = crew();
  if (!c) return;
  const day = today();
  if ((pawState().seen[c.me] ?? '') >= day || pendingHolds().some((p) => p.day >= day)) return;
  setPending([...readPending(), { by: c.me, day, at: serverNow() }]);
  // From here on the hold is safe on this phone. Whatever goes wrong now is the reconcile loop's to repair.
  try {
    await db.merge(COLL.days, day, { day, pawPressed: { [c.me]: true } });
    await resolvePending();
  } catch (err) {
    console.warn('[meta-rhythm] a hold is saved on this phone and will be sent again', err);
    retryLater();
  }
  wake();
}

let retry: ReturnType<typeof setTimeout> | undefined;
/** Look again in a while: a server that answered "no" once sends no signal when it is well again. */
function retryLater(): void {
  retry ??= setTimeout(() => {
    retry = undefined;
    wake();
  }, RHYTHM.retryMs);
}

let running: Promise<void> | null = null;
/** Resolve saved holds, oldest first. Stops quietly while the server is out of reach. */
export function resolvePending(): Promise<void> {
  running ??= (async () => {
    for (let next = pendingHolds()[0]; next; next = pendingHolds()[0]) {
      const press = next;
      // A press made in the last moments before a sign-out must meet the loaded state, not an empty one.
      await whenLoaded();
      let outcome = resolvePress(null, press);
      const result = await casUpdate<PawState>(COLL.state, STATE_PAW, (cur) => {
        outcome = resolvePress(cur, press);
        return outcome.outcome === 'already' ? undefined : outcome.state;
      });
      if (!result.ok) {
        if (result.reason !== 'offline') retryLater(); // coming back online asks for a run by itself
        return;
      }
      setPending(readPending().filter((p) => p.by !== press.by || p.day !== press.day));
      await followUp(press, outcome);
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

async function followUp(press: Pending, result: PressResult): Promise<void> {
  const c = crew();
  if (!c || !result.pairId) return;
  const sender = shortName(c.myName);
  if (result.outcome === 'opened') {
    void sendHalf(result.pairId);
    if (c.partner && !isAshore(c.partner)) {
      port('notifyPartner', {
        kind: 'rhythm.paw.print',
        title: t('notice.partner.paw-print.title', { sender }),
        body: t('notice.partner.paw-print.body'),
        link: '/',
        tag: 'paw',
        actionable: true,
      });
    }
    return;
  }
  if (result.outcome !== 'joined') return;
  await db.merge(COLL.days, press.day, { day: press.day, pawHold: { at: press.at, live: result.live } });
  port('resolveNotice', 'paw');
  port('bumpStat', 'meta-rhythm.pawHolds', 1, { for: 'raft' });
  if (result.live) {
    void db.inc(COLL.state, STATE_COUNTS, 'pawHoldsLive', 1).catch(() => undefined);
    port('bumpStat', 'meta-rhythm.pawHoldLive', 1, { for: 'raft' });
    port('postFeed', {
      kind: 'rhythm.paw.live',
      line: t('feed.paw.live'),
      predicate: t('did.paw.live'),
      actors: 'raft',
      weight: 1,
      dedupeKey: `rhythm.paw.live:${press.day}`,
    });
  } else {
    port('notifyPartner', {
      kind: 'rhythm.paw.met',
      title: t('notice.partner.paw-met.title'),
      body: t('notice.partner.paw-met.body', { sender }),
      link: '/',
      tag: 'paw-met',
    });
  }
  await sendHalf(result.pairId);
}

/** Repair anything a closed app or a dropped connection left half done. Every step is idempotent. */
export async function healPaw(): Promise<void> {
  const c = crew();
  if (!c) return;
  const state = normalizePaw(pawState());
  if (state.waiting?.by === c.me) await sendHalf(state.waiting.pairId);
  const last = state.last;
  if (!last || !last.days[c.me]) return;
  await sendHalf(last.pairId);
  const joiner = Object.keys(last.days).find((id) => !last.pairId.startsWith(`paw:${id}:`));
  const day = joiner ? last.days[joiner] : undefined;
  if (day && !dayDoc(day)?.pawHold) await db.merge(COLL.days, day, { day, pawHold: { at: last.at, live: last.live } });
}
