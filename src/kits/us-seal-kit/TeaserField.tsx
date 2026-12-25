import { useEffect, useState, type JSX } from 'react';
import { TextField } from '@/core/ui';
import { TEASER_HELP, TEASER_LABEL, TEASER_PLACEHOLDERS } from './copy';

export const TEASER_MAX = 24;

/** One word, visible on the outside of a sealed clam. A space ends the word, so it cannot become a sentence. */
export function TeaserField({ value, onChange }: { value: string; onChange(v: string): void }): JSX.Element {
  const [example, setExample] = useState(() => Math.floor(Math.random() * TEASER_PLACEHOLDERS.length));
  useEffect(() => {
    if (value) return;
    const timer = setInterval(() => setExample((n) => (n + 1) % TEASER_PLACEHOLDERS.length), 4000);
    return () => clearInterval(timer);
  }, [value]);
  return (
    <TextField label={TEASER_LABEL} hint={TEASER_HELP} value={value} maxLength={TEASER_MAX} placeholder={TEASER_PLACEHOLDERS[example]}
      autoComplete="off" autoCapitalize="none" enterKeyHint="done"
      onChange={(v) => onChange(Array.from(v.replace(/\s+/g, '')).slice(0, TEASER_MAX).join(''))} />
  );
}
