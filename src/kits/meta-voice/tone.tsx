// The tone of a screen, and the hooks that read it (spec 4.2, 4.14).
import { createContext, useCallback, useContext, type JSX, type ReactNode } from 'react';
import { usePref } from '@/core/prefs';
import { GLOSSARY } from './glossary';
import { useNames } from './names';
import { PLAIN_WORDS_PREF, say } from './say';
import type { LineKey, SayOpts, TermId, Tone, Vars } from './types';

export { PLAIN_WORDS_PREF };

const ToneContext = createContext<Tone>('warm');

/** Sets the tone for everything inside. The innermost scope wins, but nothing inside `calm` can leave it. */
export function ToneScope({ tone, children }: { tone: Tone; children: ReactNode }): JSX.Element {
  const outer = useContext(ToneContext);
  return <ToneContext value={outer === 'calm' ? 'calm' : tone}>{children}</ToneContext>;
}

/** The tone of the nearest ToneScope; 'warm' outside any. Reward chips, confetti and stings stay off under 'calm'. */
export function useTone(): Tone {
  return useContext(ToneContext);
}

/** The "Plain words" preference of this device: `const [on, setOn] = usePlainWords()`. */
export function usePlainWords(): [boolean, (on: boolean) => void] {
  return usePref<boolean>(PLAIN_WORDS_PREF, false);
}

/** `say` with me, partner, raft and the screen's tone filled in. The caller's own vars and tone win. */
export function useSay(): (key: LineKey, vars?: Vars, opts?: SayOpts) => string {
  const names = useNames();
  const tone = useTone();
  const [plainWords] = usePlainWords();
  return useCallback(
    (key, vars, opts) => say(key, { ...names, ...vars }, { ...opts, tone: opts?.tone ?? tone }),
    // plainWords is read inside say(); listing it gives callers a new function when the setting changes.
    [names, tone, plainWords],
  );
}

/** A place or thing by its name, or by its everyday words when "Plain words" is on: `term('wake')`. */
export function useTerm(): (id: TermId) => string {
  const [plainWords] = usePlainWords();
  return useCallback(
    (id) => {
      const entry = GLOSSARY.find((item) => item.id === id)!;
      return plainWords ? entry.plain : entry.term;
    },
    [plainWords],
  );
}
