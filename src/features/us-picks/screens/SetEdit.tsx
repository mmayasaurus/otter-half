// A usual: a name, a question and up to 24 options that the two of you keep (spec 3.4).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Trash2, X } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, IconButton, Menu, Screen, Section, Select, Sheet, Skeleton, Stack, TextField, EmojiPicker, confirmDialog, toast } from '@/core/ui';
import { addSet, addToSet, patchSet, patchSetOption, sameName } from '../data';
import { useSets, useWorld } from '../hooks';
import { addTitles, cleanTitle } from '../logic/options';
import { QUESTION_MAX, SET_MAX, SET_NAME_MAX, TITLE_MAX, type Mode, type SavedSet } from '../types';

const WAYS: { value: Mode; label: string }[] = [
  { value: 'swipe', label: 'Swipe on it' }, { value: 'strike', label: 'Strike out' }, { value: 'tide', label: 'Let the tide decide' },
];
interface Row { key: string; title: string; emoji?: string }

export function SetEdit({ id }: { id: string }): ReactElement {
  const nav = useNav();
  const { sets, loading } = useSets();
  if (id === 'new') return <Create />;
  const set = sets.find((s) => s.id === id);
  if (set) return <Edit set={set} />;
  return (
    <Screen title="Our usuals">
      {loading ? <Skeleton variant="card" height={260} /> : <EmptyState icon="🪵" title="This usual drifted off." body="It may have been removed." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Fair Pick</Button>} />}
    </Screen>
  );
}

function Create(): ReactElement {
  const nav = useNav();
  const { me } = useWorld();
  const { sets } = useSets();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('⭐');
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<Mode>('swipe');
  const [rows, setRows] = useState<Row[]>([]);
  const twin = sameName(sets, name);
  const ready = cleanTitle(name) !== '' && rows.length >= 2 && !twin;
  const create = (): void => {
    const id = addSet(me.id, { name, emoji, question: cleanTitle(question, QUESTION_MAX) || asQuestion(name), mode }, rows);
    sfx.play('success');
    nav.go(`/new/set/${id}`, { replace: true });
  };
  return (
    <Screen title="New usual" footer={
      <Stack gap={1}>
        {!ready && <p className="text-center text-sm font-semibold text-ink-2">{twin ? `You already have "${twin.name}".` : !cleanTitle(name) ? 'Give it a name.' : 'Two options at least.'}</p>}
        <Button block size="lg" disabled={!ready} onClick={create}>Create</Button>
      </Stack>
    }>
      <Fields name={name} emoji={emoji} question={question} mode={mode} rows={rows} onName={setName} onEmoji={setEmoji} onQuestion={setQuestion} onMode={setMode}
        onAdd={(titles) => setRows((r) => [...r, ...titles.map((title) => ({ key: title, title }))])}
        onRename={(key, title) => setRows((r) => r.map((x) => (x.key === key ? { ...x, title } : x)))}
        onRemove={(key) => setRows((r) => r.filter((x) => x.key !== key))} />
    </Screen>
  );
}

const asQuestion = (name: string): string => `${cleanTitle(name).replace(/[?!.]+$/u, '')}?`;

function Edit({ set }: { set: SavedSet }): ReactElement {
  const nav = useNav();
  const [name, setName] = useSaved(set.name, (v) => cleanTitle(v, SET_NAME_MAX) && patchSet(set.id, { name: cleanTitle(v, SET_NAME_MAX) }));
  const [question, setQuestion] = useSaved(set.question, (v) => patchSet(set.id, { question: cleanTitle(v, QUESTION_MAX) || asQuestion(set.name) }));
  const rows = Object.entries(set.options).map(([key, o]) => ({ key, ...o })).sort((a, b) => a.at - b.at || (a.key < b.key ? -1 : 1));
  const remove = async (): Promise<void> => {
    if (!(await confirmDialog({ title: `Remove "${set.name}" for both of you?`, body: 'The log keeps what it decided.', confirmLabel: 'Remove', danger: true }))) return;
    patchSet(set.id, { deletedAt: now() });
    nav.go('/', { replace: true });
    toast(`"${set.name}" is gone.`, { icon: '🫙', action: { label: 'Undo', onClick: () => patchSet(set.id, { deletedAt: null }) } });
  };
  return (
    <Screen title={set.name} subtitle="Saved as you go, for both of you" actions={<Menu label="More" items={[{ label: 'Remove', icon: Trash2, danger: true, onSelect: () => void remove() }]} />}
      footer={<Button block size="lg" onClick={() => nav.go(`/new/set/${set.id}`)}>Use it now</Button>}>
      <Fields name={name} emoji={set.emoji} question={question} mode={set.mode} rows={rows} onName={setName} onQuestion={setQuestion}
        onEmoji={(emoji) => patchSet(set.id, { emoji })} onMode={(mode) => patchSet(set.id, { mode })}
        onAdd={(titles) => addToSet(set.id, titles.map((title) => ({ title })))}
        onRename={(key, title) => patchSetOption(set.id, key, { title })} onRemove={(key) => patchSetOption(set.id, key, null)} />
    </Screen>
  );
}

/** A text that saves itself a moment after the last key, and on the way out. */
function useSaved(stored: string, save: (v: string) => unknown): [string, (v: string) => void] {
  const [text, setText] = useState<string | null>(null);
  const latest = useRef({ text, save });
  useEffect(() => {
    latest.current = { text, save };
  });
  useEffect(() => {
    if (text === null) return;
    const timer = setTimeout(() => {
      latest.current.save(text);
      setText(null);
    }, 900);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(() => () => {
    const { text: unsaved, save: keep } = latest.current;
    if (unsaved !== null) keep(unsaved);
  }, []);
  return [text ?? stored, setText];
}

function Fields(p: {
  name: string; emoji: string; question: string; mode: Mode; rows: Row[]; onName(v: string): void; onEmoji(v: string): void; onQuestion(v: string): void; onMode(v: Mode): void;
  onAdd(titles: string[]): void; onRename(key: string, title: string): void; onRemove(key: string): void;
}): ReactElement {
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const add = (): void => {
    const { added, repeats } = addTitles(p.rows, text);
    const room = SET_MAX - p.rows.length;
    if (added.length) p.onAdd(added.slice(0, room));
    setError(added.length > room ? "Twenty-four's the limit." : !added.length && repeats ? 'Already in there' : undefined);
    if (added.length && room > 0) setText('');
  };
  return (
    <Stack gap={5}>
      <div className="flex items-end gap-3">
        <button type="button" aria-label={`Picture: ${p.emoji}. Change it`} onClick={() => setPicking(true)} className="grid size-14 shrink-0 place-items-center rounded-control border-2 border-line-strong bg-surface text-3xl">{p.emoji}</button>
        <div className="min-w-0 flex-1"><TextField label="Name" value={p.name} maxLength={SET_NAME_MAX} onChange={p.onName} placeholder="Friday films" /></div>
      </div>
      <TextField label="Question" value={p.question} maxLength={QUESTION_MAX} onChange={p.onQuestion} placeholder={p.name.trim() ? asQuestion(p.name) : 'What are we watching?'} />
      <Select label="Usually we…" value={p.mode} onChange={p.onMode} options={WAYS} />
      <Section title="Options" action={<span className="nums text-sm font-bold text-ink-2">{p.rows.length} of {SET_MAX}</span>}>
        <Stack gap={3}>
          {p.rows.length > 0 && <Card padded={false}>{p.rows.map((r) => <OptionRow key={r.key} row={r} onRename={(t) => p.onRename(r.key, t)} onRemove={() => p.onRemove(r.key)} />)}</Card>}
          {p.rows.length < SET_MAX && (
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1"><TextField label="Add an option" value={text} maxLength={400} error={error} enterKeyHint="done" onChange={(v) => { setText(v); setError(undefined); }} onSubmit={add} placeholder="One, or several with commas" /></div>
              <Button variant="secondary" disabled={!text.trim()} onClick={add}>Add</Button>
            </div>
          )}
        </Stack>
      </Section>
      <Sheet open={picking} onClose={() => setPicking(false)} title="Pick a picture"><EmojiPicker label="Picture" value={p.emoji} onChange={(e) => { p.onEmoji(e); setPicking(false); }} /></Sheet>
    </Stack>
  );
}

function OptionRow({ row, onRename, onRemove }: { row: Row; onRename(title: string): void; onRemove(): void }): ReactElement {
  const [text, setText] = useState<string | null>(null);
  const commit = (): void => {
    const title = cleanTitle(text ?? '');
    if (text !== null && title && title !== row.title) onRename(title);
    setText(null);
  };
  return (
    <div className="flex items-center gap-2 border-b border-line px-3 py-1 last:border-0">
      {row.emoji && <span aria-hidden="true" className="text-xl">{row.emoji}</span>}
      <input className="min-h-11 min-w-0 flex-1 rounded-control bg-transparent px-1 text-ink" aria-label={`Rename ${row.title}`} value={text ?? row.title} maxLength={TITLE_MAX}
        onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      <IconButton label={`Remove ${row.title}`} icon={X} onClick={onRemove} />
    </div>
  );
}
