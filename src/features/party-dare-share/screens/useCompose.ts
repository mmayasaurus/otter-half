// What I am about to say about the card in my hand: spoken, typed, photographed or simply done.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useConnection } from '@/core/sdk';
import { toast } from '@/core/ui';
import { completionOptions } from '../deal';
import { ANSWER_MAX, cleanNote, cleanText, lengthOf, type DoneMove, type How } from '../game';
import type { Draft } from '../model';
import type { Face } from '../parts/cards';
import { COPY, editDraft, uploadPhoto } from '../store';
import { checkText } from '../textCheck';

const SAVE_MS = 500;
interface Work { for: string; how?: How; text: string; file?: File; url?: string }

export function useCompose(i: { draftKey: string; draft: Draft | undefined; card: Face | undefined; quiet: boolean }) {
  const { draftKey, draft, card, quiet } = i;
  const { online } = useConnection();
  const holds = draft ? `${draftKey}|${draft.turn}|${draft.cardId}` : '';
  const fresh = (): Work => ({ for: holds, how: draft?.input?.how, text: draft?.input?.text ?? '' });
  const [stateNow, setWork] = useState<Work>(fresh);
  const work = stateNow.for === holds ? stateNow : fresh();
  if (work !== stateNow) setWork(work);
  const [uploading, setUploading] = useState(false);

  useEffect(() => () => { if (work.url) URL.revokeObjectURL(work.url); }, [work.url]);

  const options = useMemo(() => completionOptions({
    kind: draft?.kind ?? 'share', bottle: draft?.bottle ?? false, setting: draft?.setting ?? 'apart', quiet, card,
  }), [draft?.kind, draft?.bottle, draft?.setting, quiet, card]);
  const allowed = [options.primary, ...options.others];
  const how = work.how && allowed.includes(work.how) ? work.how : options.primary;

  // Half a sentence survives a reload and a change of phone.
  const pending = useRef<(() => void) | null>(null);
  const lastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => { pending.current?.(); }, [holds]);
  const keep = (next: Work) => {
    setWork(next);
    if (!draft) return;
    const save = () => {
      pending.current = null;
      clearTimeout(timer);
      void editDraft(draftKey, draft, (d) => (d.ready ? d : { ...d, input: { how: next.how ?? how, text: next.text } }));
    };
    if (pending.current) clearTimeout(lastTimer.current);
    const timer = setTimeout(save, SAVE_MS);
    lastTimer.current = timer;
    pending.current = save;
  };

  const check = how === 'text' ? card?.apart?.check : undefined;
  const text = how === 'report' ? cleanNote(work.text) : cleanText(work.text);
  const verdict = checkText(text, check);
  const left = ANSWER_MAX - lengthOf(text);
  const ready = how === 'typed' ? text !== '' && left >= 0
    : how === 'text' ? text !== '' && left >= 0 && verdict.ok
      : how === 'photo' ? work.file !== undefined : true;

  const submit = async (as: How = how): Promise<void> => {
    if (!draft || uploading) return;
    if (pending.current) { clearTimeout(lastTimer.current); pending.current = null; }
    const move: DoneMove = { t: 'done', kind: draft.kind, cardId: draft.cardId, bottle: draft.bottle, setting: draft.setting, how: as };
    if (draft.authorId) move.authorId = draft.authorId;
    if (as === 'typed' || as === 'text' || (as === 'report' && how === 'report' && text !== '')) move.text = text;
    if (as === 'photo') {
      if (!work.file) return;
      if (!online) { toast(COPY.photoOffline, { key: 'ds-photo' }); return; }
      setUploading(true);
      const up = await uploadPhoto(work.file);
      setUploading(false);
      if (!up.ok) { toast(up.say, { key: 'ds-photo' }); return; }
      move.blobId = up.blobId;
    }
    await editDraft(draftKey, draft, (d) => ({ ...d, input: { how, text: work.text }, ready: move }));
  };

  return {
    how, options, text: work.text, left, verdict, check, ready, uploading, photo: work.url, submit,
    setText: (value: string) => keep({ ...work, text: value }),
    setHow: (value: How) => keep({ ...work, how: value }),
    setFile: (file: File | undefined) => setWork({ ...work, how: 'photo', file, url: file ? URL.createObjectURL(file) : undefined }),
    /** Take the composed answer back into the editor. */
    reopen: () => (draft ? editDraft(draftKey, draft, ({ ready: _gone, ...d }) => d) : Promise.resolve()),
  };
}
export type Compose = ReturnType<typeof useCompose>;
