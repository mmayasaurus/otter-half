// Moves with their manners: one at a time, and a kind word when they could not be made.
import { useCallback, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { confirmDialog, promptDialog, toast } from '@/core/ui';
import { ERRORS } from './copy';
import { act, addSet, refillSet, sameName, type Outcome, type People } from './data';
import { useSets, useWorld } from './hooks';
import { SET_NAME_MAX, type Mode, type Option, type Pick, type PickAction } from './types';

export function usePeople(): People {
  const { me, partner } = useWorld();
  return useMemo(() => ({ me: { id: me.id, name: me.name }, partner: partner && { id: partner.id, name: partner.name } }), [me.id, me.name, partner]);
}

export function useAct(pickId: string): { busy: boolean; run(action: PickAction, o?: { keep?: () => void }): Promise<Outcome> } {
  const p = usePeople();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = useCallback(async (action: PickAction, o: { keep?: () => void } = {}): Promise<Outcome> => {
    if (running.current) return 'lost';
    running.current = true;
    setBusy(true);
    try {
      const outcome = await act(p, pickId, action);
      if (outcome === 'offline') {
        o.keep?.();
        toast(o.keep ? ERRORS.held : ERRORS.needsNet, { icon: '🌊', key: 'us-picks.range' });
      }
      return outcome;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [p, pickId]);
  return { busy, run };
}

/** Call it off, or put it away: the same thing, with a way back. */
export function useShelve(pick: Pick): () => Promise<void> {
  const { run } = useAct(pick.id);
  return useCallback(async () => {
    const outcome = await run({ type: 'shelve' });
    if (outcome === 'lost') toast(ERRORS.late, { icon: '⚖️' });
    if (outcome === 'won') toast('Put away.', { icon: '🫙', duration: 5000, action: { label: 'Undo', onClick: () => void run({ type: 'restore' }) } });
  }, [run]);
}

/** "Save as a usual": asks for a name, and offers to update a usual that has it already. */
export function useSaveUsual(): (o: { question: string; emoji: string; mode: Mode; options: readonly Option[] }) => Promise<void> {
  const { me } = useWorld();
  const { sets } = useSets();
  const nav = useNav();
  return useCallback(async (o) => {
    const name = await promptDialog({
      title: 'Save as a usual', body: 'Next time it takes two taps.', label: 'Name', icon: o.emoji, maxLength: SET_NAME_MAX,
      initialValue: o.question.replace(/[?!.\s]+$/u, '').slice(0, SET_NAME_MAX),
    });
    if (!name?.trim()) return;
    const old = sameName(sets, name);
    if (old && !(await confirmDialog({ title: `You already have "${old.name}". Update it?`, body: 'Its options are replaced by these.', confirmLabel: 'Update it' }))) return;
    const more = { question: o.question, mode: o.mode };
    if (old) refillSet(old, o.options, more);
    const id = old?.id ?? addSet(me.id, { name, emoji: o.emoji, ...more }, o.options);
    toast(old ? `"${old.name}" is up to date.` : 'Saved with your usuals.', { icon: o.emoji, action: { label: 'Open', onClick: () => nav.go(`/sets/${id}`) } });
  }, [me.id, sets, nav]);
}
