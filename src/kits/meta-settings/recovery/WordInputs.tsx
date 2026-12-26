// Six numbered boxes with suggestions; pasting all six into any of them fills the rest (spec 3.7).
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { str } from '../strings';
import { KEY_WORD_COUNT, normalizeWords, resolveWord, suggestWords } from './words';

export const NO_WORDS: readonly string[] = Object.freeze(Array.from({ length: KEY_WORD_COUNT }, () => ''));

/** The list is only needed here and when a key is made, so it stays out of the first load. */
export function useKeywords(): readonly string[] | null {
  const [list, setList] = useState<readonly string[] | null>(null);
  useEffect(() => {
    let here = true;
    void import('../content/keywords').then((m) => here && setList(m.KEYWORDS));
    return () => {
      here = false;
    };
  }, []);
  return list;
}

/** The six whole words, or null while any box is empty or unknown. A unique beginning counts as its word. */
export function completeWords(typed: readonly string[], list: readonly string[] | null): string[] | null {
  if (!list) return null;
  const words = typed.map((w) => resolveWord(w, list));
  return words.every((w) => w !== null) ? words : null;
}

export function WordInputs({ value, onChange, disabled }: { value: readonly string[]; onChange(v: string[]): void; disabled?: boolean }): ReactElement {
  const list = useKeywords();
  const id = useId();
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const [at, setAt] = useState<number | null>(null);

  const put = (i: number, text: string) => {
    const parts = normalizeWords(text);
    const next = [...value];
    if (parts.length > 1) {
      // Six at once always start at the first box, wherever they were pasted.
      const from = parts.length >= KEY_WORD_COUNT ? 0 : i;
      parts.slice(0, KEY_WORD_COUNT - from).forEach((w, n) => (next[from + n] = w));
      onChange(next);
      boxes.current[Math.min(from + parts.length, KEY_WORD_COUNT) - 1]?.focus();
      return;
    }
    next[i] = text.replace(/\s/g, '').toLowerCase();
    onChange(next);
    if (/\s$/.test(text) && parts.length === 1) boxes.current[i + 1]?.focus();
  };
  const pick = (i: number, word: string) => {
    put(i, word);
    boxes.current[Math.min(i + 1, KEY_WORD_COUNT - 1)]?.focus();
  };
  const offers = at !== null && list ? suggestWords(value[at], list).filter((w) => w !== value[at]) : [];
  const odd = list ? value.findIndex((w, i) => i !== at && w !== '' && resolveWord(w, list) === null) : -1;
  return (
    <div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
        {value.map((word, i) => (
          <label key={i} htmlFor={`${id}${i}`} className="block">
            <span className="mb-1 block text-sm font-bold text-ink-2">{str('key.word', { n: i + 1 })}</span>
            <input
              id={`${id}${i}`} ref={(el) => void (boxes.current[i] = el)} value={word} disabled={disabled}
              className="h-12 w-full rounded-control border-2 border-line bg-surface px-3 text-lg"
              autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint={i < 5 ? 'next' : 'done'}
              onFocus={() => setAt(i)} onBlur={() => setAt((cur) => (cur === i ? null : cur))}
              onChange={(e) => put(i, e.currentTarget.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData('text');
                if (normalizeWords(text).length < 2) return;
                e.preventDefault(); // a one-line box would run the lines together
                put(i, text);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (offers.length > 0) pick(i, offers[0]);
                else boxes.current[i + 1]?.focus();
              }}
            />
          </label>
        ))}
      </div>
      <div className="mt-3 flex min-h-11 flex-wrap gap-2" aria-live="polite">
        {at !== null && offers.map((w) => (
          <button
            key={w} type="button" onPointerDown={(e) => e.preventDefault() /* keeps the box focused */} onClick={() => pick(at, w)}
            className="min-h-11 rounded-pill border border-line bg-surface-2 px-4 font-bold"
          >
            {w}
          </button>
        ))}
        {offers.length === 0 && odd >= 0 && <p className="self-center text-sm lk-clay">{str('aboard.word.unknown', { n: odd + 1 })}</p>}
      </div>
    </div>
  );
}
