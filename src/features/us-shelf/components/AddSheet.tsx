// Putting something up, and changing it later (spec 3.2). It stays open between titles: shelves fill in one sitting.
import { useDeferredValue, useEffect, useRef, useState, type ClipboardEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, ChipGroup, Sheet, TextArea, TextField, confirmDialog, toast } from '@/core/ui';
import { WhoChips } from '@/kits/us-common-kit';
import { splitQuickAdd } from '@/kits/us-plan-kit';
import { SETTING, editItem, putUp, putUpAll } from '../actions';
import { INVENTED, KINDS, KIND_IDS, MOODS, MOOD_IDS, PUT_UP, steady } from '../copy';
import { exactMatch, matches, moodsOf, newTitles } from '../logic/items';
import { useShelf } from '../shelf';
import type { Item, Kind, Mood, Who } from '../types';
import { Cover } from './Cover';
import { flyToBoard, partnerName } from './parts';

const STATE = { want: 'Want', going: 'On the go', done: 'Done' } as const;

export function AddSheet({ open, onClose, editing }: { open: boolean; onClose(): void; editing?: Item }): ReactElement {
  // The form is a child, so every opening starts clean; it draws its own buttons into the sheet's footer.
  const [foot, setFoot] = useState<HTMLElement | null>(null);
  return (
    <Sheet open={open} onClose={onClose} title={editing ? 'Change it' : 'Put something up'} size={editing ? 'auto' : 'half'} footer={<div ref={setFoot} />}>
      <AddForm foot={foot} onClose={onClose} editing={editing} />
    </Sheet>
  );
}

function useDebounced(value: string, ms: number): string {
  const [late, setLate] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setLate(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return late;
}

function AddForm({ foot, onClose, editing }: { foot: HTMLElement | null; onClose(): void; editing?: Item }): ReactElement {
  const shelf = useShelf();
  const { me, partner, items } = shelf;
  const nav = useNav();
  const [lastKind, setLastKind] = useMySetting<Kind>(SETTING.lastKind, 'film');
  const [title, setTitle] = useState(editing?.title ?? '');
  const [picked, setPicked] = useState<Kind | null>(editing?.kind ?? null);
  const [who, setWho] = useState<Who>(editing?.who ?? 'both');
  const [from, setFrom] = useState(editing?.from ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [moods, setMoods] = useState<Mood[]>(editing ? moodsOf(editing) : []);
  const [more, setMore] = useState(Boolean(editing));
  const [said, setSaid] = useState<{ id: string; title: string } | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const kind = picked ?? lastKind;
  const drawn = useDebounced(title.trim(), 300);
  const typed = useDeferredValue(title.trim());

  const others = items.filter((i) => i.id !== editing?.id);
  const theirs = (i: Item): boolean => partner !== null && i.who === partner.id;
  // What sits on my partner's own pile never stands in the way of mine or ours; it is only worth a mention.
  const twin = editing || !title.trim() ? undefined : exactMatch(title, kind, others.filter((i) => !theirs(i) || who === partner?.id));
  const onTheirs = partner && who !== partner.id && title.trim() ? exactMatch(title, kind, others.filter(theirs)) : undefined;
  const alike = editing || typed.length < 2 ? [] : matches(typed, others);
  const openItem = (i: Item): void => nav.go(`/item/${i.id}`, { replace: true });

  const add = (beside?: Item): void => {
    if (!title.trim()) return;
    const id = putUp(shelf, { title, kind, who, from, note, moods }, beside?.id);
    sfx.play('place');
    haptics.light();
    flyToBoard(preview.current);
    if (kind !== lastKind) void setLastKind(kind);
    setSaid({ id, title: title.trim() });
    setTitle('');
    setFrom('');
    setNote('');
    setMoods([]);
    field.current?.focus();
  };
  const save = (): void => {
    if (!editing || !title.trim()) return;
    editItem(shelf, editing, { title, kind, who, from, note, moods });
    toast('Changed.');
    onClose();
  };
  const paste = async (e: ClipboardEvent<HTMLInputElement>): Promise<void> => {
    const lines = splitQuickAdd(e.clipboardData.getData('text'), { commas: false });
    if (editing || lines.length < 2) return;
    e.preventDefault();
    const fresh = newTitles(lines, kind, others.filter((i) => !theirs(i) || who === partner?.id));
    if (fresh.length === 0) return void toast('Those are all here already.');
    const sure = await confirmDialog({
      title: fresh.length === 1 ? `Put up “${fresh[0]}”?` : `Put up all ${fresh.length}?`,
      body: <PasteList titles={fresh} skipped={lines.length - fresh.length} />,
      confirmLabel: 'Put them up', cancelLabel: 'Not now', icon: KINDS[kind].emoji,
    });
    if (!sure) return;
    const ids = putUpAll(shelf, fresh, { kind, who });
    sfx.play('place');
    haptics.light();
    if (kind !== lastKind) void setLastKind(kind);
    setSaid({ id: ids[0] ?? '', title: `${fresh.length} things` });
    setTitle('');
  };

  return (
    <div className="flex flex-col gap-4 pb-1">
      <div className="flex items-start gap-3">
        <div ref={preview} className="mt-1 grid size-20 shrink-0 place-items-center">
          {drawn && title.trim() ? <span key={`${kind}/${said?.id ?? ''}`} className="sh-pop block"><Cover title={drawn} kind={kind} size={78} /></span>
            : <span aria-hidden="true" className="grid size-[4.5rem] place-items-center rounded-control border-2 border-dashed border-line-strong text-3xl opacity-70">{KINDS[kind].emoji}</span>}
        </div>
        <TextField ref={field} className="min-w-0 flex-1" label="What is it?" value={title} onChange={setTitle} maxLength={120} autoFocus={!editing} autoComplete="off" autoCapitalize="words" enterKeyHint="done"
          placeholder={steady(INVENTED, said?.id ?? me.id)} onSubmit={() => (editing ? save() : twin ? openItem(twin) : add())} onPaste={(e) => void paste(e)}
          hint={said && !title ? steady(PUT_UP, said.id) : undefined} />
      </div>
      <p className="sr-only" role="status" aria-live="polite">{said ? `Put up ${said.title}.` : ''}</p>

      {alike.length > 0 && (
        <ul className="-mt-1 flex flex-col divide-y divide-line overflow-hidden rounded-control border border-line bg-surface-2/50" aria-label="On the shelf already">
          {alike.map((i) => (
            <li key={i.id}>
              <button type="button" className="flex min-h-13 w-full items-center gap-3 px-3 py-1.5 text-left active:bg-surface-2" onClick={() => openItem(i)}>
                <Cover title={i.title} kind={i.kind} size={34} />
                <span className="min-w-0 flex-1"><span className="line-clamp-2 font-bold break-words text-ink">{i.title}</span>
                  <span className="block text-sm text-ink-2">{theirs(i) ? `On ${partnerName(shelf)}'s pile` : 'On the shelf already'} · {STATE[shelf.stateOf(i)]}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ChipGroup label="What kind?" hideLabel value={kind} onChange={setPicked} options={KIND_IDS.map((k) => ({ value: k, label: KINDS[k].label, icon: KINDS[k].emoji }))} />
      <WhoChips value={who} onChange={setWho} label="Whose pile?" />
      {onTheirs && !twin && <p className="text-sm font-semibold text-ink-2">{partnerName(shelf)} has this on their pile too.</p>}

      {more ? (
        <div className="flex flex-col gap-4">
          <TextField label="Who says it's good?" optional value={from} onChange={setFrom} maxLength={80} placeholder={`${partner ? `${partner.name}'s sister` : 'The baker'} swears by it`} />
          <TextArea label="A note" optional value={note} onChange={setNote} maxLength={280} minRows={2} placeholder="Two hours, and there is a goose" />
          <ChipGroup label="In the mood for it when it's…" optional multiple value={moods} onChange={(m) => setMoods(m.slice(0, 3))} options={MOOD_IDS.map((m) => ({ value: m, label: MOODS[m].label, icon: MOODS[m].emoji, disabled: moods.length >= 3 && !moods.includes(m) }))} />
        </div>
      ) : <Button variant="ghost" className="-ml-3 self-start" aria-expanded="false" onClick={() => setMore(true)}>More: who says so, a note, a mood</Button>}

      {foot && createPortal(
        editing ? <Button block size="lg" disabled={!title.trim()} onClick={save}>Save</Button> : (
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
              {twin ? <Button className="min-w-0 flex-1 basis-44" size="lg" onClick={() => openItem(twin)}>It's here already: open it</Button>
                : <Button className="min-w-0 flex-1 basis-44" size="lg" disabled={!title.trim()} onClick={() => add()}>Put it up</Button>}
              <Button variant="secondary" size="lg" onClick={onClose}>Done</Button>
            </div>
            {twin && <Button variant="ghost" onClick={() => add(twin)}>Put up another anyway</Button>}
          </div>
        ),
        foot,
      )}
    </div>
  );
}

function PasteList({ titles, skipped }: { titles: string[]; skipped: number }): ReactElement {
  return (
    <div className="text-left">
      <ul className="max-h-48 list-disc overflow-y-auto pl-5">{titles.map((t) => <li key={t} className="break-words">{t}</li>)}</ul>
      {skipped > 0 && <p className="mt-2 text-sm text-ink-2">{skipped === 1 ? 'One more is' : `${skipped} more are`} here already.</p>}
    </div>
  );
}
