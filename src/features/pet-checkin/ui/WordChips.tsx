// "A word for it?": fifteen everyday words for the current water, plus my own (spec 3.2, card 2).
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Chip, promptDialog } from '@/core/ui';
import { WORDS, cleanCustomWord, wordLabel } from '../content/words';
import { LIMITS } from '../types';
import type { EntryRow, SeaState } from '../types';

export interface WordValue { word?: string; wordCustom?: boolean }

/** My three latest own words for this water. Pure. */
export function recentOwnWords(entries: readonly EntryRow[], state: SeaState): string[] {
  const out: string[] = [];
  for (const e of entries) if (e.wordCustom && e.word && e.state === state && !out.includes(e.word)) out.push(e.word);
  return out.slice(0, 3);
}

export function WordChips({ state, value, entries, onChange }: {
  state: SeaState; value: WordValue; entries: readonly EntryRow[]; onChange(next: WordValue): void;
}): ReactNode {
  const own = useMemo(() => {
    const recent = recentOwnWords(entries, state);
    return value.wordCustom && value.word && !recent.includes(value.word) ? [...recent, value.word] : recent;
  }, [entries, state, value]);
  const toggle = (word: string, wordCustom: boolean): void => {
    const on = value.word === word && Boolean(value.wordCustom) === wordCustom;
    onChange(on ? {} : wordCustom ? { word, wordCustom } : { word });
  };
  const ask = async (): Promise<void> => {
    const raw = await promptDialog({ title: 'Your own word', placeholder: 'Any word at all', maxLength: LIMITS.word, confirmLabel: 'Use it' });
    const word = cleanCustomWord(raw ?? '');
    if (word) onChange({ word, wordCustom: true });
  };
  return (
    <div role="group" aria-label="Words" className="flex flex-wrap gap-2">
      {WORDS[state].map((w) => <Chip key={w} selected={value.word === w && !value.wordCustom} onClick={() => toggle(w, false)}>{wordLabel(w)}</Chip>)}
      {own.map((w) => <Chip key={`own-${w}`} selected={value.word === w && Boolean(value.wordCustom)} onClick={() => toggle(w, true)}>{w}</Chip>)}
      <Chip onClick={() => void ask()}>+ my own word</Chip>
    </div>
  );
}
