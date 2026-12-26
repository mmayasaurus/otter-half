// Six numbered boxes with suggestions; pasting all six into any of them fills the rest (spec 3.7).
import { useId, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { str } from '../strings';
import { KEYWORDS } from '../content/keywords';
import { KEY_WORD_COUNT, normalizeWords, resolveWord, suggestWords, wordOnEnter } from './words';

export const NO_WORDS: readonly string[] = Object.freeze(Array.from({ length: KEY_WORD_COUNT }, () => ''));

/** The six whole words, or null while any box is empty or unknown. A unique beginning counts as its word. */
export function completeWords(typed: readonly string[]): string[] | null {
  const words = typed.map((w) => resolveWord(w, KEYWORDS));
  return words.every((w) => w !== null) ? words : null;
}

export function WordInputs({ value, onChange, disabled }: { value: readonly string[]; onChange(v: string[]): void; disabled?: boolean }): ReactElement {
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
  const offers = at !== null ? suggestWords(value[at], KEYWORDS).filter((w) => w !== value[at]) : [];
  const odd = value.findIndex((w, i) => i !== at && w !== '' && resolveWord(w, KEYWORDS) === null);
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
                const whole = wordOnEnter(word, KEYWORDS);
                if (whole !== word) pick(i, whole);
                else if (i < KEY_WORD_COUNT - 1) boxes.current[i + 1]?.focus();
                else e.currentTarget.form?.requestSubmit();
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
