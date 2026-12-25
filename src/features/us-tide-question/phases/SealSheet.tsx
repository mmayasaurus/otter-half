// The last look before an answer goes into its clamshell, with room for a one-word hint on the outside.
import type { ReactElement } from 'react';
import { Button, Card, Row, Sheet, Stack, TextField } from '@/core/ui';
import type { Prompt } from '@/kits/us-prompt-kit';
import { TEASER_ERROR, TEASER_PLACEHOLDERS } from '../copy';
import { cleanTeaser, labelOf, pickLine, tidyAnswer } from '../logic';
import type { TideAnswer } from '../model';
import { useTide } from '../tide';
import type { Draft } from '../useDraft';
import { AnswerBody } from './Answer';

export function SealSheet({ open, onClose, onSeal, dayId, prompt, draft, askTeaser, busy }: {
  open: boolean; onClose(): void; onSeal(teaser: string | undefined): void; dayId: string; prompt: Prompt; draft: Draft; askTeaser: boolean; busy: boolean;
}): ReactElement {
  const { me } = useTide();
  const teaser = cleanTeaser(draft.teaser);
  const value = draft.value && tidyAnswer(draft.value);
  const body: TideAnswer | null = value ? { v: 1, promptId: prompt.id, form: prompt.form, value, label: labelOf(prompt, value) } : null;
  return (
    <Sheet
      open={open} onClose={onClose} title="Ready to tuck it in?"
      footer={
        <Row gap={2}>
          <Button variant="ghost" onClick={onClose}>Keep writing</Button>
          <Button className="flex-1" loading={busy} disabled={!body || (askTeaser && !teaser.ok)} onClick={() => onSeal(askTeaser && teaser.ok ? teaser.teaser : undefined)}>
            Tuck it in
          </Button>
        </Row>
      }
    >
      <Stack gap={4}>
        {body && <Card variant="inset"><AnswerBody body={body} prompt={prompt} by={me} mine /></Card>}
        {askTeaser && (
          <TextField
            label="Leave a one-word hint?" optional value={draft.teaser} onChange={draft.setTeaser} maxLength={24}
            placeholder={pickLine(`${dayId}:teaser`, TEASER_PLACEHOLDERS)} error={teaser.ok ? undefined : TEASER_ERROR}
            hint="It shows on the outside of your clamshell." autoComplete="off"
          />
        )}
      </Stack>
    </Sheet>
  );
}
