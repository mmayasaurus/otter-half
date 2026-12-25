// Per-member preferences shared by every word game.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMySetting } from '@/core/services';
import type { KeyboardLayout } from './types';

export interface WordPrefs {
  keyboard: KeyboardLayout;
  setKeyboard(v: KeyboardLayout): void;
  calm: boolean;
  setCalm(v: boolean): void;
  /** true = swipes also wait for a confirm tap */
  confirmTrace: boolean;
  setConfirmTrace(v: boolean): void;
}

/** A choice that cannot be saved (signed out, storage gone) simply stays as it was; nothing else depends on it. */
function save(write: () => Promise<void>): void {
  Promise.resolve()
    .then(write)
    .catch((error: unknown) => console.warn('word-play-kit: a preference was not saved', error));
}

export function useWordPrefs(): WordPrefs {
  const [keyboard, saveKeyboard] = useMySetting<string>('word-play-kit.keyboard', 'qwerty');
  const [calm, saveCalm] = useMySetting<boolean>('word-play-kit.calm', false);
  const [confirmTrace, saveConfirm] = useMySetting<boolean>('word-play-kit.confirmTrace', false);
  return useMemo(
    () => ({
      keyboard: keyboard === 'abc' ? 'abc' : 'qwerty',
      setKeyboard: (v: KeyboardLayout) => save(() => saveKeyboard(v)),
      calm: calm === true,
      setCalm: (v: boolean) => save(() => saveCalm(v)),
      confirmTrace: confirmTrace === true,
      setConfirmTrace: (v: boolean) => save(() => saveConfirm(v)),
    }),
    [keyboard, calm, confirmTrace, saveKeyboard, saveCalm, saveConfirm],
  );
}

export function useCalmMode(): [boolean, (v: boolean) => void] {
  const { calm, setCalm } = useWordPrefs();
  return [calm, setCalm];
}

const FIRST_VISIT_DELAY_MS = 400;

/** Drives a feature's HowToSheet: opens by itself on the first visit, on demand afterwards. */
export function useHowTo(moduleId: string): { open: boolean; show(): void; hide(): void; firstVisit: boolean } {
  const [seen, setSeen] = useMySetting<boolean>(`word-play-kit.howto.${moduleId}`, false);
  const [open, setOpen] = useState(false);
  const firstVisit = seen !== true;
  const latest = useRef(firstVisit);
  useEffect(() => {
    latest.current = firstVisit;
  });
  useEffect(() => {
    // The delay also gives the local cache time to answer, so returning players never see a flash of it.
    const timer = setTimeout(() => {
      if (latest.current) setOpen(true);
    }, FIRST_VISIT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [moduleId]);
  const show = useCallback(() => setOpen(true), []);
  const hide = useCallback(() => {
    setOpen(false);
    if (latest.current) save(() => setSeen(true));
  }, [setSeen]);
  return { open, show, hide, firstVisit };
}
