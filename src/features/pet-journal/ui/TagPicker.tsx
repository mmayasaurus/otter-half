// Tags are for finding a page again. They stay with me, also when the page is shown (spec 4.3).
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Chip, TextField } from '@/core/ui';
import { SUGGESTED_TAGS } from '../content/tags';
import { cleanTag, recentTags } from '../logic/pages';
import { useRecentPages } from '../store';
import { LIMITS } from '../types';

const RECENT = 8;
export function TagPicker({ value, onChange }: { value: string[]; onChange(tags: string[]): void }): ReactNode {
  const { pages } = useRecentPages();
  const [open, setOpen] = useState(value.length > 0);
  const [adding, setAdding] = useState(false);
  const [own, setOwn] = useState('');
  const offered = useMemo(() => [...new Set([...recentTags(pages).slice(0, RECENT), ...SUGGESTED_TAGS])], [pages]);
  const full = value.length >= LIMITS.tags;
  const toggle = (tag: string): void => onChange(value.includes(tag) ? value.filter((t) => t !== tag) : [...value, tag]);
  const add = (): void => {
    const tag = cleanTag(own);
    if (tag && !value.includes(tag) && !full) onChange([...value, tag]);
    setOwn('');
    setAdding(false);
  };
  if (!open) {
    return <Button variant="ghost" size="sm" className="-ml-2 justify-self-start" aria-expanded={false} onClick={() => setOpen(true)}>Tags</Button>;
  }
  return (
    <div role="group" aria-label="Tags" className="grid gap-2">
      <p className="text-sm font-bold text-ink-2">Tags <span className="font-normal">· only ever for you, up to {LIMITS.tags}</span></p>
      <div className="flex flex-wrap gap-2">
        {[...offered, ...value.filter((t) => !offered.includes(t))].map((t) => (
          <Chip key={t} selected={value.includes(t)} disabled={full && !value.includes(t)} onClick={() => toggle(t)}>{t}</Chip>
        ))}
        {!adding && <Chip disabled={full} onClick={() => setAdding(true)}>+ my own</Chip>}
      </div>
      {adding && (
        <div className="flex items-end gap-2">
          <TextField className="min-w-0 flex-1" label="My own tag" value={own} onChange={setOwn} onSubmit={add} maxLength={LIMITS.tag} autoComplete="off" autoFocus />
          <Button variant="secondary" disabled={!cleanTag(own)} onClick={add}>Add</Button>
        </div>
      )}
    </div>
  );
}
