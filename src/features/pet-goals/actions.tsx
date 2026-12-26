// Everything a person can do to a goal, with its sound, its toast and what happens when it cannot be saved.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { OfflineError } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { confirmDialog, promptDialog, toast } from '@/core/ui';
import { CoveError, archiveCareItem, completeCareItem, saveCareItem, undoCare, useCareToast } from '@/kits/pet-cove-kit';
import type { CareItem, CareResult } from '@/kits/pet-cove-kit';
import { addDays, formatLong } from './logic/dates';
import { GOAL_LIMITS, tidy } from './logic/schedule';
import { beginPause, endPause } from './pauses';
import { keepRibbon } from './ribbons';

export const NOT_SAVED = "That didn't save. It's still here when you have signal.";
/** What to say when a goal could not be saved: signal, room, or simply once more. */
export function saveProblem(error: unknown, fallback: string): string {
  if (error instanceof OfflineError) return 'Showing a goal to your partner needs signal. Try again when you have some.';
  // Forage only sends goals the kit accepts, so the one thing left to refuse is a full list (shared goals count too).
  if (error instanceof CoveError && error.code === 'invalid') return 'Your list is full, shared goals included. Tuck one away to plant another.';
  return fallback;
}
const ALREADY = 'That one is already gathered for today.';
/** After a tick the same row ignores taps for this long, so a double tap is one dive. */
const COOL_MS = 600;

/** The pause itself is saved; only the note of its first day is on its way. Losing it costs a bead, not the goal. */
export function remember(note: Promise<void>): void {
  note.catch((error: unknown) => console.warn('[pet-goals] the days of a pause were not noted', error));
}

export interface GoalActions {
  /** ids being ticked right now */
  pending: ReadonlySet<string>;
  /**
   * Ticked or opened a moment ago: a second tap on it is the tail of the first, whatever it would do now. `at` is when
   * the finger came down (`event.timeStamp`), because a busy phone may get round to the tap much later.
   */
  cooling(id: string, at?: number): boolean;
  cool(id: string): void;
  /** Tick a goal. Resolves with what the kit made of it, or null when nothing happened. */
  complete(item: CareItem, opts?: { tiny?: boolean }): Promise<CareResult | null>;
  /** The tiny version; asks for one first when the goal has none yet. */
  completeTiny(item: CareItem): Promise<CareResult | null>;
  untick(entryId: string, hadCheer: boolean): Promise<void>;
  /** Off today's tide, back tomorrow, with an Undo. */
  setAside(item: CareItem): Promise<boolean>;
  /** Clear a pause: "Bring back" and "Wake now". */
  wake(item: CareItem): Promise<boolean>;
  rest(item: CareItem, days: number): Promise<boolean>;
  tuckAway(item: CareItem): Promise<boolean>;
  /** render once per screen */
  toastNode: ReactNode;
}

export function useGoalActions(onTick?: (result: CareResult, item: CareItem) => void): GoalActions {
  const today = useDayKey();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const busy = useRef(new Set<string>());
  const coolUntil = useRef(new Map<string, number>());
  const { toastNode, show } = useCareToast();
  const cooling = useCallback((id: string, at = performance.now()) => (coolUntil.current.get(id) ?? 0) > at, []);
  const cool = useCallback((id: string): void => { coolUntil.current.set(id, performance.now() + COOL_MS); }, []);

  const complete = useCallback<GoalActions['complete']>(async (item, opts = {}) => {
    if (busy.current.has(item.id) || cooling(item.id)) return null;
    busy.current.add(item.id);
    setPending(new Set(busy.current));
    haptics.light();
    try {
      const result = await completeCareItem(item.id, opts.tiny ? { tiny: true } : {});
      cool(item.id);
      if (opts.tiny) {
        sfx.play('pop', { pitch: 1.35 });
        haptics.tap();
      } else {
        sfx.play('splash', { volume: 0.7 });
        sfx.play('pop', { delay: 0.4 });
        haptics.success();
      }
      keepRibbon(result);
      show({ ...result, cheer: undefined });
      onTick?.(result, item);
      return result;
    } catch (error) {
      if (error instanceof CoveError && error.code === 'done-for-today') toast(ALREADY);
      else {
        console.warn('[pet-goals] a tick was not saved', error);
        toast(NOT_SAVED);
      }
      return null;
    } finally {
      busy.current.delete(item.id);
      setPending(new Set(busy.current));
    }
  }, [onTick, show, cool, cooling]);

  const save = useCallback(async (item: CareItem, change: Partial<CareItem>): Promise<CareItem | null> => {
    try {
      return await saveCareItem({ ...item, ...change });
    } catch (error) {
      console.warn('[pet-goals] a change was not saved', error);
      toast(NOT_SAVED);
      return null;
    }
  }, []);

  const completeTiny = useCallback<GoalActions['completeTiny']>(async (item) => {
    if (item.tiny) return complete(item, { tiny: true });
    const answer = await promptDialog({
      title: "What's the tiny version?", body: 'For a low-battery day. It counts exactly the same.', label: 'Tiny version',
      placeholder: 'The first minute of it', maxLength: GOAL_LIMITS.tiny, confirmLabel: 'Save and tick', icon: item.icon,
    });
    const tiny = tidy(answer ?? '');
    if (!tiny) return null;
    const saved = await save(item, { tiny });
    return saved ? complete(saved, { tiny: true }) : null;
  }, [complete, save]);

  const untick = useCallback<GoalActions['untick']>(async (entryId, hadCheer) => {
    if (hadCheer && !(await confirmDialog({ title: 'Untick?', body: 'The cheer has already been opened.', confirmLabel: 'Untick', cancelLabel: 'Keep it' }))) return;
    try {
      const undone = await undoCare(entryId);
      if (undone) sfx.play('slide', { volume: 0.6 });
      toast(undone ? 'Back in the water.' : 'That one has settled in for good.');
    } catch (error) {
      console.warn('[pet-goals] an undo was not saved', error);
      toast(NOT_SAVED);
    }
  }, []);

  const wake = useCallback<GoalActions['wake']>(async (item) => {
    const saved = await save(item, { pausedUntil: undefined });
    if (!saved) return false;
    remember(endPause(saved, today));
    sfx.play('place');
    haptics.tap();
    return true;
  }, [save, today]);

  const setAside = useCallback<GoalActions['setAside']>(async (item) => {
    sfx.play('slide');
    const saved = await save(item, { pausedUntil: addDays(today, 1) });
    if (!saved) return false;
    remember(beginPause(saved, today, addDays(today, 1), true));
    toast("Set aside for today. It'll float back tomorrow.", {
      duration: 5000, key: 'pet-goals:aside', action: { label: 'Undo', onClick: () => void wake(saved) },
    });
    return true;
  }, [save, today, wake]);

  const rest = useCallback<GoalActions['rest']>(async (item, days) => {
    const until = addDays(today, days);
    const saved = await save(item, { pausedUntil: until });
    if (!saved) return false;
    remember(beginPause(saved, today, until, false));
    toast(`Resting. Back on ${formatLong(until)}.`, { icon: '🛌' });
    return true;
  }, [save, today]);

  const tuckAway = useCallback<GoalActions['tuckAway']>(async (item) => {
    const sure = await confirmDialog({
      title: 'Tuck this away?', body: 'Its history stays, and you can bring it back any time.', confirmLabel: 'Tuck away', cancelLabel: 'Keep it out', icon: item.icon,
    });
    if (!sure) return false;
    try {
      await archiveCareItem(item.id);
      sfx.play('place');
      toast('Tucked away.');
      return true;
    } catch (error) {
      console.warn('[pet-goals] tucking away was not saved', error);
      toast(NOT_SAVED);
      return false;
    }
  }, []);

  return useMemo(
    () => ({ pending, cooling, cool, complete, completeTiny, untick, setAside, wake, rest, tuckAway, toastNode }),
    [pending, cooling, cool, complete, completeTiny, untick, setAside, wake, rest, tuckAway, toastNode],
  );
}
