// Per-member preferences shared by every word game.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '@/core/sdk';
import { settings, useMySetting } from '@/core/services';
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
/** where the services keep useMySetting values */
const MY_SETTINGS = 'core.mysettings';

/** Drives a feature's HowToSheet: opens by itself on the first visit, on demand afterwards. */
export function useHowTo(moduleId: string): { open: boolean; show(): void; hide(): void; firstVisit: boolean } {
  const key = `word-play-kit.howto.${moduleId}`;
  const [seen, setSeen] = useMySetting<boolean>(key, false);
  const [sheet, setSheet] = useState<'shut' | 'greeting' | 'asked'>('shut');
  const firstVisit = seen !== true;
  // Offline on a new phone, the news that this player has been here before can still come late.
  if (sheet === 'greeting' && !firstVisit) setSheet('shut');
  const latest = useRef(firstVisit);
  useEffect(() => {
    latest.current = firstVisit;
  });
  useEffect(() => {
    let left = false;
    const delay = new Promise<void>((resolve) => setTimeout(resolve, FIRST_VISIT_DELAY_MS));
    // Nobody is greeted before this phone has read what it knows about them. Signed out there is nothing to read.
    const read = db.load(MY_SETTINGS).catch(() => undefined);
    void Promise.all([delay, read]).then(() => {
      if (!left && settings.getMine<boolean>(key, false) !== true) setSheet((now) => (now === 'shut' ? 'greeting' : now));
    });
    return () => {
      left = true;
    };
  }, [key]);
  const show = useCallback(() => setSheet('asked'), []);
  const hide = useCallback(() => {
    setSheet('shut');
    if (latest.current) save(() => setSeen(true));
  }, [setSeen]);
  return { open: sheet === 'asked' || (sheet === 'greeting' && firstVisit), show, hide, firstVisit };
}
