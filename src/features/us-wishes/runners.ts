// What Wishes does by itself while it is open: credit dreams done together, one notification for many small changes,
// and a daily clear-out (spec 4.8, 4.9, 5).
import { useEffect, useRef } from 'react';
import { useCollection, db, now, type Member } from '@/core/sdk';
import { day, notify, settings } from '@/core/services';
import { link } from '@/core/nav';
import { moment, useKeepsakes, type Keepsake } from '@/kits/us-common-kit';
import { parseDream, parseWish, rowsOf } from './types';
import { COLL, CREDIT_KEEP_DAYS, DIGEST_WAIT_MS, FEATURE, KEY, QUIET_AFTER_DAYS } from './constants';
import { useDreams, useWishRows, useWishesApp } from './hooks';
import { decideDigest, digestKey, digestText, pendingDreams, pendingHints, since, type ToldSetting } from './logic/digest';
import { isQuiet, openDreams, pruned, toCredit } from './logic/dreams';
import { wishesOf } from './logic/wishes';
import { purgePrivate } from './private/store';
import { dreamRef, routes } from './refs';
import { background, dreamRows, purgeShared, settleDream } from './store';

/** My settings have to be here before anything is decided from them, or "never told" and "not loaded" look the same. */
const MY_SETTINGS = 'core.mysettings';

// ── rewards ──────────────────────────────────────────────────────────────────────────────────────────────

let crediting: Promise<void> = Promise.resolve();
async function creditDreams(kept: ReadonlyMap<string, Keepsake>): Promise<void> {
  await db.load(MY_SETTINGS);
  const credited = settings.getMine<Record<string, number>>(KEY.credited, {});
  const due = toCredit(dreamRows(), credited, now());
  if (due.length === 0) return;
  for (const r of due) {
    await settleDream(r, kept.get(r.id));
    moment('dream.done', { key: r.id, about: dreamRef(r.id, r.data.title), quiet: isQuiet(r.data.done.day, day.today(), QUIET_AFTER_DAYS) });
  }
  const at = now();
  await settings.setMine(KEY.credited, { ...pruned(credited, at, CREDIT_KEEP_DAYS), ...Object.fromEntries(due.map((r) => [r.id, at])) });
}
export function useRewards(): void {
  const { all, loading } = useDreams();
  const keepsakes = useKeepsakes({ kinds: ['dream'], includeHidden: true });
  useEffect(() => {
    if (loading) return;
    const kept = new Map(keepsakes.filter((k) => k.source.module === FEATURE).map((k) => [k.source.id, k]));
    // One after another: the second run has to see what the first has credited.
    crediting = crediting.then(() => creditDreams(kept));
    background(crediting);
    crediting = crediting.catch(() => undefined);
  }, [all, keepsakes, loading]);
}

// ── digests ──────────────────────────────────────────────────────────────────────────────────────────────

type Kind = 'dreams' | 'hints';
let telling: Promise<void> = Promise.resolve();
async function tell(me: Member, partner: Member, settled: boolean): Promise<void> {
  await Promise.all([db.load(MY_SETTINGS), db.load(COLL.dreams), db.load(COLL.wishes)]);
  const at = now();
  for (const kind of ['dreams', 'hints'] satisfies Kind[]) {
    const told = settings.getMine<ToldSetting>(KEY.told, {});
    const after = since(told[kind], partner.joinedAt);
    const pending = kind === 'dreams'
      ? pendingDreams(openDreams(rowsOf(db.list(COLL.dreams), parseDream)), me.id, after)
      : pendingHints(wishesOf(rowsOf(db.list(COLL.wishes), parseWish), me.id).open, after);
    const next = decideDigest(pending, told[kind], at, settled);
    if (!next.send) continue;
    const path = kind === 'hints' ? routes.theirs : pending.length === 1 ? routes.dream(pending[0].id) : routes.home;
    const sent = await notify.partner({ feature: FEATURE, kind: 'gift', ...digestText(kind, me.name, pending), link: link(FEATURE, path), key: digestKey(kind, me.id) });
    if (sent !== null) await settings.setMine(KEY.told, { ...settings.getMine<ToldSetting>(KEY.told, {}), [kind]: next.told });
  }
}
export function useDigests(): void {
  const { me, partner } = useWishesApp();
  const { all } = useDreams();
  const { rows } = useWishRows();
  const run = useRef<(settled: boolean) => void>(() => undefined);
  useEffect(() => {
    run.current = (settled) => {
      if (!partner) return;
      telling = telling.then(() => tell(me, partner, settled));
      background(telling);
      telling = telling.catch(() => undefined);
    };
  }, [me, partner]);
  const partnerId = partner?.id;
  useEffect(() => {
    run.current(true);
    const hidden = (): void => {
      if (document.visibilityState === 'hidden') run.current(true);
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      run.current(true);
    };
  }, [partnerId]);
  useEffect(() => {
    const timer = setTimeout(() => run.current(false), DIGEST_WAIT_MS + 500);
    return () => clearTimeout(timer);
  }, [all, rows]);
}

// ── housekeeping ─────────────────────────────────────────────────────────────────────────────────────────

let purgedOn = '';
export function useDailyPurge(): void {
  const { today } = useWishesApp();
  const { loading } = useCollection(COLL.dreams);
  useEffect(() => {
    if (loading || purgedOn === today) return;
    purgedOn = today;
    background(purgeShared());
    purgePrivate().catch(() => undefined); // tomorrow is soon enough, and nothing about it is worth a console line
  }, [loading, today]);
}
