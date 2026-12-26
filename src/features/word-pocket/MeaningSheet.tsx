// The meaning editor (spec 3.2). It writes my line only; the other one's is never touched.
import { useRef, useState } from 'react';
import { floatText } from '@/core/fx';
import { Button, Chip, Sheet, TextArea, toast } from '@/core/ui';
import type { Word } from '@/kits/word-kit';
import { copy, promptFor } from './content';
import { KINDS, LINE_MAX, canSave, cleanLine, lineBy } from './logic/pocket';
import type { Kind, NoteView } from './logic/pocket';
import { failed, removeLine, restoreLine, saveLine, usePocket } from './store';

interface Draft {
  text: string;
  kind: Kind | null;
}

/** What was typed and not saved, until the app is reloaded. */
const drafts = new Map<Word, Draft>();

const ALMOST_FULL = 20;
const sizeOf = (text: string): number => Array.from(text).length;

export function MeaningSheet({ word, view, open, onClose }: { word: Word; view: NoteView; open: boolean; onClose: () => void }) {
  const { me, partner } = usePocket();
  const mine = lineBy(view, me.id);
  const theirs = lineBy(view, partner?.id);
  const [start] = useState<Draft & { theirsAt: number | null }>(() => {
    const line = mine ?? view.current;
    return { text: line?.text ?? '', kind: line?.kind ?? null, theirsAt: theirs?.at ?? null };
  });
  const [draft, setDraft] = useState<Draft>(() => drafts.get(word) ?? start);
  const [room, setRoom] = useState('');
  const save = useRef<HTMLButtonElement>(null);

  const change = (next: Draft): void => {
    setDraft(next);
    if (next.text === start.text && next.kind === start.kind) drafts.delete(word);
    else drafts.set(word, next);
  };
  const type = (raw: string): void => {
    const text = Array.from(raw).slice(0, LINE_MAX).join('');
    const left = LINE_MAX - sizeOf(text);
    const before = LINE_MAX - sizeOf(draft.text);
    // Said when the room gets tight and when it is gone, not at every letter.
    if (left > ALMOST_FULL) setRoom('');
    else if (left === 0 || before > ALMOST_FULL) setRoom(copy.left(left));
    change({ ...draft, text });
  };

  const changed = cleanLine(draft.text) !== cleanLine(start.text) || draft.kind !== start.kind;
  const ready = changed && canSave(view, me.id, draft.text, draft.kind);
  const submit = (): void => {
    if (!ready) return;
    const box = save.current?.getBoundingClientRect();
    const from = box ? { x: box.left + box.width / 2, y: box.top } : null;
    saveLine(word, draft.text, draft.kind)
      .then((shells) => shells > 0 && from && floatText(`+${shells}`, from))
      .catch(failed);
    drafts.delete(word);
    onClose();
  };
  const remove = (): void => {
    if (!mine) return;
    removeLine(word).catch(failed);
    drafts.delete(word);
    onClose();
    toast(copy.lineGone, { action: { label: copy.undo, onClick: () => void restoreLine(word, mine).catch(failed) } });
  };

  const news = theirs && partner && theirs.at !== start.theirsAt ? copy.partnerWrote(partner.name, theirs.text) : '';
  return (
    <Sheet
      open={open} onClose={onClose} title={word}
      footer={
        <div className="flex flex-col gap-2">
          <Button ref={save} block disabled={!ready} onClick={submit}>{copy.save}</Button>
          {mine && <Button block variant="ghost" onClick={remove}>{copy.removeLine}</Button>}
        </div>
      }
    >
      <div role="status" className="wrap-anywhere">
        {news && <p className="mb-3 rounded-control bg-together-soft px-3 py-2 text-ink">{news}</p>}
      </div>
      <TextArea
        label={copy.meaning} value={draft.text} onChange={type} onSubmit={submit} placeholder={promptFor(word)} autoFocus minRows={3}
      />
      <p className="nums mt-1 text-right text-sm text-ink-2" aria-hidden="true">{copy.counter(sizeOf(draft.text), LINE_MAX)}</p>
      <p className="sr-only" role="status">{room}</p>
      <fieldset className="mt-2">
        <legend className="mb-2 font-bold text-ink">{copy.kindLabel}</legend>
        <div className="flex flex-wrap gap-x-2 gap-y-3">
          {KINDS.map((kind) => (
            <Chip key={kind} selected={draft.kind === kind} onClick={() => change({ ...draft, kind: draft.kind === kind ? null : kind })}>{kind}</Chip>
          ))}
        </div>
      </fieldset>
    </Sheet>
  );
}
