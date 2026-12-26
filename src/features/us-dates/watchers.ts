// What runs behind every screen (spec 4.11): new matches, rewards for finished dates, and the jar's housekeeping.
// All of it may run on both phones and more than once.
import { useCallback, useEffect, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { celebrate, floatText, haptics, sfx } from '@/core/fx';
import { toast } from '@/core/ui';
import { moment, US_MOMENTS, useKeepsakes } from '@/kits/us-common-kit';
import { useSettingsLoaded, type DatesData, type DatesState } from './context';
import { backdated, creditedWith, doneState, isFirst, isOffFeed, rewardsDue } from './logic/done';
import { hasSource, inPile } from './logic/pile';
import { doneRef, ideaRef } from './refs';
import { addFromJar, announceMatches, announceResult, closeDraw, drawKey, forget, repairKeepsake, SETTING } from './store';

const COMPLETES_MS = 1500;
const IDLE_MS = 120_000;

/**
 * Votes, and the one gift line about the matches they completed (spec 4.3). A match that turns up right after my yes
 * is mine to announce; one that comes later was completed on the other phone, and that phone says so.
 */
export function useAnnouncer({ bm, titleOf }: DatesData): Pick<DatesState, 'cast' | 'flush'> {
  const yes = useRef(new Map<string, number>());
  const mine = useRef(new Set<string>());
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ bm, titleOf });
  useEffect(() => {
    latest.current = { bm, titleOf };
    for (const [id, at] of yes.current) {
      if (now() - at > COMPLETES_MS) yes.current.delete(id);
      else if (bm.matches.includes(id)) {
        yes.current.delete(id);
        mine.current.add(id);
      }
    }
  });
  const flush = useCallback((): void => {
    clearTimeout(idle.current);
    const ids = [...mine.current];
    mine.current.clear();
    announceMatches(ids, latest.current.titleOf);
  }, []);
  const cast = useCallback<DatesState['cast']>((id, vote) => {
    if (vote === 'yes' && !latest.current.bm.matches.includes(id)) yes.current.set(id, now());
    latest.current.bm.vote(id, vote);
    clearTimeout(idle.current);
    idle.current = setTimeout(flush, IDLE_MS);
  }, [flush]);
  // Putting the phone away ends the sitting too; so does leaving Dates altogether.
  useEffect(() => {
    const away = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', away);
    return () => {
      document.removeEventListener('visibilitychange', away);
      flush();
    };
  }, [flush]);
  return { cast, flush };
}

/** Acknowledges and pays new matches. Returns the ones to show in the "You both said yes" sheet. */
export function useMatchWatcher(d: DatesData): { fresh: string[]; clear(): void } {
  const { bm, cardOf, deckMatches, tellMatches, ready } = d;
  const loaded = useSettingsLoaded();
  const [fresh, setFresh] = useState<string[]>([]);
  const handled = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || !loaded) return;
    const ids = bm.newMatches.filter((id) => !handled.current.has(id));
    if (ids.length === 0) return;
    for (const id of ids) {
      handled.current.add(id);
      moment('date.matched', { key: id, about: ideaRef(id, cardOf(id)) });
    }
    bm.ackMatches(ids);
    const known = ids.filter((id) => cardOf(id));
    if (!tellMatches || known.length === 0) return;
    if (deckMatches.current) deckMatches.current(known);
    else setFresh((f) => [...f, ...known]);
  }, [bm, cardOf, deckMatches, tellMatches, ready, loaded]);
  return { fresh, clear: () => setFresh([]) };
}

export function useRewardWatcher(d: DatesData): void {
  const { ctx, today, partner } = d;
  const loaded = useSettingsLoaded();
  const [credited, setCredited] = useMySetting<Record<string, number>>(SETTING.credited, {});
  const paid = useRef(new Set<string>());
  useEffect(() => {
    if (!loaded || !partner) return;
    const due = rewardsDue(ctx.done, credited, now()).filter((s) => !paid.current.has(s.id));
    if (due.length === 0) return;
    let fresh = 0;
    for (const s of due) {
      paid.current.add(s.id);
      const off = isOffFeed(s, ctx.plans.get(s.id));
      const quiet = backdated(s.day, today);
      moment('date.done', { key: s.id, quiet, ...(off ? { text: 'one just for us' } : { about: doneRef(s.id, s) }) });
      if (isFirst(s)) moment('first.logged', { key: s.id, quiet });
      if (!quiet) fresh += 1;
      forget(`us-dates:done:${s.id}`);
    }
    void setCredited(creditedWith(credited, due.map((s) => s.id), now()));
    celebrate('confetti');
    haptics.success();
    if (fresh > 0) {
      sfx.play('coin');
      sfx.play('pearl', { delay: 0.35 });
      const shells = US_MOMENTS['date.done'].actor?.shells;
      if (shells) floatText(`+${shells * fresh}`, { x: window.innerWidth / 2, y: window.innerHeight * 0.4 }, { color: 'var(--oh-shell)', size: 28 });
    }
  }, [loaded, partner, ctx, credited, setCredited, today]);

  // Two first stamps made at the same moment: each phone kept the date as its own, and the later write won.
  const dates = useKeepsakes({ kinds: ['date', 'first'], includeHidden: true });
  const repaired = useRef(new Set<string>());
  useEffect(() => {
    for (const k of dates) {
      if (k.source.module !== 'us-dates' || k.by === 'both' || k.deletedAt || repaired.current.has(k.source.id)) continue;
      const stamp = ctx.done.get(k.source.id);
      if (!stamp || stamp.removedAt || doneState(stamp) !== 'both') continue;
      repaired.current.add(k.source.id);
      repairKeepsake(k.source.id, stamp);
    }
  }, [dates, ctx.done]);
}

export function useDrawJanitor(d: DatesData): void {
  const { twins, expired, current, draws, ctx, cardOf, titleOf, completes, me, partnerName, ready } = d;
  // Twins of a simultaneous shake. Either phone may close them; the one whose draw it was hears about it.
  useEffect(() => {
    for (const twin of twins) closeDraw(twin, 'superseded');
  }, [twins]);
  const open = useRef(new Set<string>());
  useEffect(() => {
    for (const draw of draws) {
      if (draw.by !== me.id) continue;
      if (!draw.closedAt) open.current.add(draw.id);
      else if (open.current.delete(draw.id) && draw.closedReason === 'superseded') {
        toast(`You both shook at once. Using ${partnerName}'s ${current?.draw.cardIds.length === 2 ? 'two' : 'three'}.`, { icon: '🫙', key: 'us-dates-twin' });
      }
    }
  }, [draws, me.id, partnerName, current]);

  const cleared = useRef(new Set<string>());
  useEffect(() => {
    for (const draw of expired) {
      if (cleared.current.has(draw.session)) continue;
      cleared.current.add(draw.session);
      forget(drawKey(draw.session));
    }
  }, [expired]);

  // My order was the second one: say how it came out, wherever I am by the time both have arrived.
  useEffect(() => {
    if (!current || !completes.current.has(current.draw.id)) return;
    const { draw, phase } = current;
    if (phase.phase !== 'picked' && phase.phase !== 'no-overlap') return;
    completes.current.delete(draw.id);
    announceResult(draw, phase.phase === 'picked' ? titleOf(phase.cardId) : null);
  }, [current, completes, titleOf]);

  // A card the jar found in the deck, and that won, belongs to the pile from now on.
  const winner = current?.phase.phase === 'picked' ? current.phase.cardId : null;
  useEffect(() => {
    if (!ready || !winner || !cardOf(winner) || inPile(winner, ctx) || hasSource(winner, ctx)) return;
    addFromJar(winner);
  }, [ready, winner, cardOf, ctx]);
}
