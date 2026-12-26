// My plan while I am still changing it: what is chosen, what it would do, and what else there is to choose.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePref } from '@/core/prefs';
import { legalActions, previewAction } from '@/kits/rpg-engine';
import type { Action, ActionOption, ActionPreview, BattleState, ContentIndex, Signal } from '@/kits/rpg-engine';
import type { BattleDriver } from '@/kits/rpg-save';
import {
  actionOf, carryForward, clearFrom, defaultTargets, draftFrom, EMPTY_DRAFT, optionFor, project, putSlot, settleDraft, slotFrom, toPayload, withFallback,
  type Projection,
} from '../logic/plan';
import type { Draft, Seat, Slot, SlotIndex } from '../logic/types';
import { signalsPerPlan } from '../logic/units';

/** The last plan I sealed, on this phone: rounds of it that were not played come back as the next draft. */
interface LastPlan { runId: string; round: number; actions: Action[] }

export interface DraftView {
  draft: Draft; at: Projection; options: ActionOption[];
  slot: Slot | undefined; option: ActionOption | undefined; preview: ActionPreview | undefined;
  pick(o: ActionOption): void;
  aim(uid: string): void;
  aimAt(targets: string[]): void;
  open(i: SlotIndex): void;
  clear(i: SlotIndex): void;
  fallback(to: 'basic' | 'guard'): void;
  toggleSignal(s: Signal | null): void;
  setAssist(a: Draft['assist']): void;
  put(i: SlotIndex, use: { use: string; splice?: 'open' | 'finish' }): void;
  maxSignals: number;
  /** Remembered when a plan is sealed. */
  remember(): void;
}

export function useDraft(o: { runId: string; driver: BattleDriver; state: BattleState; round: number; me: Seat; c: ContentIndex; storedSignals: readonly Signal[] }): DraftView {
  const { runId, driver, state, round, me, c, storedSignals } = o;
  const max = driver.maxActions;
  const { mine, draft: sendDraft } = driver.plan;
  const key = `${runId}:${round}`;
  const [last, setLast] = usePref<LastPlan | null>('rpg-battle.lastPlan', null);

  const initial = (): Draft => {
    if (mine?.payload && Array.isArray(mine.payload.actions) && mine.payload.actions.length) return draftFrom(mine.payload, [...storedSignals]);
    const kept = last?.runId === runId && last.round < round ? carryForward(last.actions, round - last.round, state, me, c, max) : [];
    return { ...EMPTY_DRAFT, slots: kept, signals: mine?.payload?.signal ? [mine.payload.signal] : [] };
  };
  const [held, setHeld] = useState(() => ({ key, touched: false, draft: initial() }));
  let now = held;
  // a new round starts a new draft; a draft of this round that arrives late (a reload) is taken while nothing was touched
  if (held.key !== key || (!held.touched && !held.draft.slots.length && mine?.payload?.actions?.length)) {
    now = { key, touched: held.key === key && held.touched, draft: initial() };
    if (held.key !== key || now.draft.slots.length) setHeld(now);
  }

  const draft = useMemo(() => settleDraft(now.draft, state, me, c, max), [now.draft, state, me, c, max]);
  const change = useCallback((next: Draft) => {
    setHeld({ key, touched: true, draft: next });
    sendDraft(toPayload(next));
  }, [key, sendDraft]);

  const index = Math.min(draft.active, draft.slots.length) as SlotIndex;
  const at = useMemo(() => project(state, draft.slots, index, me, c), [state, draft.slots, index, me, c]);
  const options = useMemo(() => legalActions(at.state, me, c), [at, me, c]);
  const slot = draft.slots[index];
  const option = slot && optionFor(options, slot);
  const preview = useMemo(() => (slot ? previewAction(at.state, me, actionOf(slot), c) : undefined), [slot, at, me, c]);
  const maxSignals = signalsPerPlan(state);

  const place = (i: SlotIndex, choice: ActionOption, targets?: string[]): void => {
    const there = i === index ? at.state : project(state, draft.slots, i, me, c).state;
    const others = draft.slots.filter((_, j) => j !== i);
    const old = draft.slots[i];
    // a new move keeps looking at the Loose End the old one was meant for
    const same = old && choice.targetKind === 'foe' ? choice.targetChoices.find((t) => t[0] === old.targets[0]) : undefined;
    const next = slotFrom(choice, targets ?? same ?? defaultTargets(choice, there, others, me, c), i, me, there);
    change(putSlot({ ...draft, active: i }, i, next, state, me, c, max));
  };

  // the draft of the last exchange must not outlive its run
  useEffect(() => { if (last && last.runId !== runId && held.touched) setLast(null); }, [last, runId, held.touched, setLast]);

  return {
    draft, at, options, slot, option, preview, maxSignals,
    pick: (choice) => { if (!choice.disabled) place(index, choice); },
    aim: (uid) => {
      const t = option?.targetChoices.find((x) => x[0] === uid);
      if (option && t) place(index, option, t);
    },
    aimAt: (targets) => { if (option) place(index, option, targets); },
    open: (i) => setHeld({ key, touched: true, draft: { ...draft, active: Math.min(i, draft.slots.length) as SlotIndex } }),
    clear: (i) => change(clearFrom(draft, i)),
    fallback: (to) => {
      if (!slot) return;
      const slots = draft.slots.slice();
      slots[index] = withFallback(slot, to, me, at.state);
      change({ ...draft, slots });
    },
    toggleSignal: (s) => {
      const had = s !== null && draft.signals.includes(s);
      change({ ...draft, signals: s === null ? [] : had ? draft.signals.filter((x) => x !== s) : [...draft.signals, s].slice(-maxSignals) });
    },
    setAssist: (assist) => {
      const { assist: _old, ...rest } = draft;
      change(assist ? { ...rest, assist } : rest);
    },
    put: (i, use) => {
      // rounds before it that are still open are Guarded, so that a plan has no holes
      let d = draft;
      while (d.slots.length < i) {
        const j = d.slots.length as SlotIndex;
        const guard = optionFor(legalActions(project(state, d.slots, j, me, c).state, me, c), { use: 'guard' });
        if (!guard) return;
        d = putSlot(d, j, slotFrom(guard, [me], j, me, state), state, me, c, max);
        if (d.slots.length === j) return;
      }
      const there = project(state, d.slots, i, me, c).state;
      const choice = optionFor(legalActions(there, me, c), use);
      if (!choice || choice.disabled) return;
      const next = slotFrom(choice, defaultTargets(choice, there, d.slots.filter((_, j) => j !== i), me, c), i, me, there);
      change(putSlot({ ...d, active: i }, i, next, state, me, c, max));
    },
    remember: () => setLast({ runId, round, actions: toPayload(draft).actions }),
  };
}
