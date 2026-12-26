import { useState, type JSX } from 'react';
import { RefreshCw } from 'lucide-react';
import { sfx } from '@/core/fx';
import { Button, Chip, TextField } from '@/core/ui';
import { cleanName } from '@/kits/rpg-ui';
import { say, WIZARD } from '../../content/copy';
import { NAME_MAX } from '../../core';
import { nameSuggestions } from '../../draft';

/** Shared with the "Name" sheet of a finished Tender. */
export function NameField({ value, seed, onChange, onSubmit, theirName }: {
  value: string; seed: string; onChange(v: string): void; onSubmit?(): void; theirName?: string | undefined;
}): JSX.Element {
  const [page, setPage] = useState(0);
  const name = cleanName(value, NAME_MAX);
  // whole characters, not code units, so an accent or a flag is never cut in half while typing
  const type = (v: string): void => { onChange([...v].length > NAME_MAX ? cleanName(v, NAME_MAX) : v); };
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
