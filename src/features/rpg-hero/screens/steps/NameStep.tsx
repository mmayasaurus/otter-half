import { useState, type JSX } from 'react';
import { RefreshCw } from 'lucide-react';
import { sfx } from '@/core/fx';
import { Button, Chip, TextField } from '@/core/ui';
import { cleanName } from '@/kits/rpg-ui';
import { say, WIZARD } from '../../content/copy';
import { NAME_MAX } from '../../core';
import { nameSuggestions } from '../../draft';

/** The first twelve whole characters: an accent is never cut in half, and nobody ends up with three dots in a name. */
export const firstLetters = (v: string): string => [...new Intl.Segmenter().segment(v)].slice(0, NAME_MAX).map((x) => x.segment).join('');

/** Shared with the "Name" sheet of a finished Tender. */
export function NameField({ value, seed, onChange, onSubmit, theirName }: {
  value: string; seed: string; onChange(v: string): void; onSubmit?(): void; theirName?: string | undefined;
}): JSX.Element {
  const [page, setPage] = useState(0);
  const name = cleanName(value, NAME_MAX);
  const type = (v: string): void => onChange(firstLetters(v));
  return (
    <div className="flex flex-col gap-4">
      <TextField
        label="Name" value={value} onChange={type} clearable autoComplete="off" autoCapitalize="words" enterKeyHint="done" spellCheck={false}
        {...(onSubmit ? { onSubmit } : {})}
      />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Name ideas">
        {nameSuggestions(seed, page).map((n) => (
          <Chip key={n} selected={n === name} onClick={() => { onChange(n); sfx.play('pop', { volume: 0.5 }); }}>{n}</Chip>
        ))}
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => setPage(page + 1)}>{say(WIZARD.threeMore)}</Button>
      </div>
      <div aria-live="polite" className="min-h-14">
        {name && <p className="font-display text-xl font-semibold">{say(WIZARD.thisIs, { name })}</p>}
        {name && theirName && name.toLocaleLowerCase() === theirName.toLocaleLowerCase() && <p className="mt-1 text-sm text-ink-2">{say(WIZARD.sameName)}</p>}
      </div>
    </div>
  );
}
