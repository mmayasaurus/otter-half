// Notes for next time (spec 3.7): mine alone, plus what the two of you parked from around the app.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { Button, Card, Checkbox, Chip, EmptyState, IconButton, Menu, Screen, Section, Sheet, Skeleton, Stack, TextField, toast } from '@/core/ui';
import { X } from 'lucide-react';
import { RefChip } from '@/kits/us-common-kit';
import { markTalked, removeTalkLater, useTalkLater } from '@/kits/us-seal-kit';
import type { TalkLaterItem } from '@/kits/us-seal-kit';
import { PREP_TAGS } from '../content';
import { usePrep } from '../data';
import type { PrepNote } from '../data';
import { MAX } from '../logic/half';
import { FEATURE, report } from '../model';
import type { PrepTag } from '../types';
import { RangeLine } from '../ui/bits';

export function Prep(): ReactElement {
  const prep = usePrep(MAX.notes);
  const saved = useTalkLater('raft-check');
  const [text, setText] = useState('');
  const [tag, setTag] = useState<PrepTag | undefined>();
  const [editing, setEditing] = useState<PrepNote | null>(null);
  const add = (): void => {
    if (!text.trim()) return;
    if (!prep.add(text, tag)) return void toast("That's a full pocket. Let one go first.");
    setText('');
    setTag(undefined);
  };
  return (
    <Screen title="Notes for next time" subtitle="Only you can see these.">
      <Stack gap={5}>
        <RangeLine />
        <Card>
          <Stack gap={3}>
            <TextField label="Tuck something away" value={text} onChange={setText} onSubmit={add} maxLength={MAX.prep} enterKeyHint="done" />
            <TagChips value={tag} onChange={setTag} />
            <Button disabled={!text.trim()} onClick={add}>Save note</Button>
          </Stack>
        </Card>
        {prep.loading && prep.notes.length === 0 ? <Skeleton className="h-24 w-full" /> : prep.notes.length > 0 ? (
          <Card padded={false}>
            <ul aria-label="My notes" className="divide-y divide-line">
              {prep.notes.map((n) => (
                <li key={n.id} className="flex items-center gap-2 py-2 pr-1 pl-4">
                  <div className="min-w-0 flex-1"><p className="break-words text-ink">{n.text}</p>{n.tag && <p className="text-sm text-ink-2">{PREP_TAGS.find((t) => t.tag === n.tag)?.label}</p>}</div>
                  <Menu label={`More for the note: ${n.text.slice(0, 40)}`} items={[
                    { label: 'Edit', onSelect: () => setEditing(n) },
                    { label: 'Delete', danger: true, onSelect: () => { prep.remove(n); toast('Let go.', { action: { label: 'Undo', onClick: () => prep.restore(n) } }); } },
                  ]} />
                </li>
              ))}
            </ul>
          </Card>
        ) : <EmptyState compact icon="🪨" title="Nothing tucked away." body="When something crosses your mind midweek, leave it here." />}
        {saved.length > 0 && (
          <Section title="Saved from around the app" description="You can both see these.">
            <Card padded={false}><ul className="divide-y divide-line">{saved.map((t) => <Parked key={t.id} item={t} />)}</ul></Card>
          </Section>
        )}
      </Stack>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Edit note">
        {editing && <EditNote note={editing} onSave={(words, t) => { prep.save(editing.id, words, t); setEditing(null); }} />}
      </Sheet>
    </Screen>
  );
}

/** Used here and at the gate of a session: a shared item, and the plain fact that you talked about it. */
export function Parked({ item, removable = true }: { item: TalkLaterItem; removable?: boolean }): ReactElement {
  return (
    <li className="flex items-start gap-2 py-2 pr-1 pl-4">
      <div className="min-w-0 flex-1">
        <p className="break-words text-ink">{item.text}</p>
        {item.target.module !== FEATURE && <RefChip target={item.target} size="sm" />}
        <Checkbox label="Talked about it" value={item.doneAt !== undefined} onChange={(on) => void markTalked(item.id, on).catch(report('ticking an item'))} />
      </div>
      {removable && <IconButton label={`Remove ${item.text}`} icon={X} onClick={() => void removeTalkLater(item.id).catch(report('removing an item'))} />}
    </li>
  );
}

function TagChips({ value, onChange }: { value: PrepTag | undefined; onChange(t: PrepTag | undefined): void }): ReactElement {
  return (
    <div role="group" aria-label="What kind of note, if you like" className="flex flex-wrap gap-2">
      {PREP_TAGS.map((t) => <Chip key={t.tag} size="sm" selected={value === t.tag} onClick={() => onChange(value === t.tag ? undefined : t.tag)}>{t.label}</Chip>)}
    </div>
  );
}

function EditNote({ note, onSave }: { note: PrepNote; onSave(text: string, tag: PrepTag | undefined): void }): ReactElement {
  const [text, setText] = useState(note.text);
  const [tag, setTag] = useState(note.tag);
  return (
    <div className="flex flex-col gap-3 pb-4">
      <TextField label="Note" value={text} onChange={setText} maxLength={MAX.prep} onSubmit={() => { if (text.trim()) onSave(text, tag); }} />
      <TagChips value={tag} onChange={setTag} />
      <Button block disabled={!text.trim()} onClick={() => onSave(text, tag)}>Save</Button>
    </div>
  );
}
