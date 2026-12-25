// My partner got here first: their closed clamshell with its hint, or, when they sent it ahead, their answer.
import type { ReactElement } from 'react';
import { Card } from '@/core/ui';
import { ThreadButton } from '@/kits/us-common-kit';
import { ResponseTray } from '@/kits/us-seal-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { ClamPair } from '../art';
import { LEFT_FOR_YOU_LINES, PLAIN_LEFT } from '../copy';
import { fill, pickLine } from '../logic';
import { dayRef } from '../model';
import type { TideDay } from '../model';
import type { Side } from '../pairs';
import { neutral } from '../store';
import { useTide } from '../tide';
import { AnswerBody } from './Answer';

export function TheirsSealed({ day, theirs }: { day: TideDay; theirs: Side }): ReactElement {
  const { partner, partnerName } = useTide();
  const line = day.depth >= 3 ? PLAIN_LEFT : pickLine(`${day.day}:left`, LEFT_FOR_YOU_LINES);
  return (
    <div className="flex flex-col gap-3">
      <ClamPair
        solo wobble={day.depth < 3}
        theirs={{
          member: partner, name: partnerName, state: 'sealed', mood: 'calm', teaser: theirs.teaser,
          label: `${partnerName}'s answer, sealed${theirs.teaser ? `, hint: ${theirs.teaser}` : ''}`,
        }}
      />
      <p className="text-center font-display text-xl text-balance text-ink">{fill(line, { name: partnerName })}</p>
    </div>
  );
}

export function TheirsAhead({ day, prompt, theirs }: { day: TideDay; prompt: Prompt; theirs: Side }): ReactElement | null {
  const { partner } = useTide();
  if (!theirs.body) return null;
  const ref = dayRef(day.day, neutral(day.promptText));
  return (
    <Card>
      <div className="flex flex-col gap-4">
        <AnswerBody body={theirs.body} prompt={prompt} by={partner} mine={false} />
        <ResponseTray target={ref} by={partner?.id} askMore={prompt.askMore} quiet={day.depth >= 3} />
        <div><ThreadButton target={ref} /></div>
      </div>
    </Card>
  );
}
