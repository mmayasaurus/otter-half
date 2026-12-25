// "Edit my otter": pet-otter-kit's creator in a sheet. The otter's document is the truth; that kit copies the look
// onto the member itself.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { LABEL } from '@/core/copy';
import { Button, Sheet, Skeleton } from '@/core/ui';
import { OtterCreator, createOtter, saveLook, saveOtter, useMyOtter, validateDraft } from '@/kits/pet-otter-kit';
import type { OtterDraft, OtterProfile } from '@/kits/pet-otter-kit';
import { useSave } from '../sections/rows';
import { str } from '../strings';

function draftOf({ name, pronouns, look }: OtterProfile): OtterDraft {
  const { coat, muzzle, eyes, whiskers, cheeks } = look;
  return { name, pronouns, look: { coat, muzzle, eyes, whiskers, cheeks } };
}

function Editor({ mine, onClose }: { mine: OtterProfile; onClose(): void }): ReactElement {
  const [draft, setDraft] = useState(() => draftOf(mine));
  const { save, line } = useSave();
  const keep = async () => {
    if (mine.provisional) await createOtter(draft);
    else {
      await saveOtter({ name: draft.name, pronouns: draft.pronouns });
      await saveLook(draft.look);
    }
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={str('you.otter')} footer={<Button block disabled={!validateDraft(draft).ok} onClick={() => save(keep)}>{LABEL.save}</Button>}>
      <OtterCreator mode="edit" value={draft} onChange={setDraft} memberId={mine.memberId} />
      {line}
    </Sheet>
  );
}

export default function OtterSheet({ onClose }: { onClose(): void }): ReactElement {
  const mine = useMyOtter();
  if (!mine) return <Sheet open onClose={onClose} title={str('you.otter')}><Skeleton height={260} /></Sheet>;
  return <Editor mine={mine} onClose={onClose} />;
}
