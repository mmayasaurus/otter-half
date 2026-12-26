// One side of an opened day, whatever was put in: a written answer, a choice, "for in person", or nothing any more.
import type { ReactElement, ReactNode } from 'react';
import { MessagesSquare } from 'lucide-react';
import { Avatar, Card } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { AnswerView } from '@/kits/us-prompt-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { LINES } from '../copy';
import { answerText, fill, labelText } from '../logic';
import type { TideAnswer } from '../model';
import { useTide } from '../tide';

/** The answer alone, without a card: avatar, name and words. */
export function AnswerBody({ body, prompt, by, mine }: { body: TideAnswer; prompt: Prompt; by: Member | null; mine: boolean }): ReactElement {
  const { names } = useTide();
  const name = by?.name ?? 'Your partner';
  if (body.form === 'in-person' || !body.value) {
    return (
      <Signed by={by} name={mine ? 'You' : name}>
        <p className="flex items-center gap-2 text-ink">
          <MessagesSquare size={20} aria-hidden="true" className="flex-none text-together" />
          {fill(mine ? LINES.inPersonMine : LINES.inPersonTheirs, { name })}
        </p>
      </Signed>
    );
  }
  // A choice whose question is no longer in the deck still reads well from the label saved with it.
  const v = body.value;
  const orphan = (v.form === 'pick-one' || v.form === 'this-or-that') ? !prompt.options?.[v.pick] : v.form === 'slider' && !prompt.slider;
  if (orphan && body.label) {
    const note = answerText(v);
    return (
      <Signed by={by} name={mine ? 'You' : name}>
        <p className="font-display text-xl text-ink">{labelText(body.label, mine ? names.mine : names.theirs)}</p>
        {note && <p className="text-ink-2 [overflow-wrap:anywhere]">{note}</p>}
      </Signed>
    );
  }
  return <AnswerView prompt={prompt} value={v} by={by?.id ?? ''} />;
}

function Signed({ by, name, children }: { by: Member | null; name: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-center gap-2.5 text-sm font-bold text-ink-2"><Avatar member={by} size={36} decorative />{name}</p>
      {children}
    </div>
  );
}

/** A side whose answer was taken back. */
export function EmptySide({ text, action }: { text: string; action?: ReactNode }): ReactElement {
  return (
    <Card variant="outline">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <p className="text-ink-2">{text}</p>
        {action}
      </div>
    </Card>
  );
}
