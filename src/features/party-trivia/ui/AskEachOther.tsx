// The one question a result leaves you with, and a way to keep it for later.
import { useMe } from '@/core/sdk';
import { toast } from '@/core/ui';
import { FollowUp, type Who } from '@/kits/party-stage-kit';
import { useStoryQueue } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import type { Finish } from '../hooks/useFinish';
import { later } from '../hooks/quiet';
import { pickFollowUp } from '../logic/score';
import type { Row, StepItem } from '../logic/types';

const clip = (text: string): string => (text.length > 100 ? `${text.slice(0, 99).trimEnd()}…` : text);

export function AskEachOther({ steps, rows, people, finish }: {
  steps: readonly StepItem[]; rows: readonly Row[]; people: readonly [Who, Who]; finish: Finish;
}) {
  const me = useMe();
  const { add } = useStoryQueue();
  const pick = pickFollowUp(steps, rows);
  const knower = pick.kind === 'knew' ? people[pick.seat] : null;
  const text = pick.kind === 'twin' ? `You both went for "${pick.option}". Where did that come from?`
    : pick.kind === 'repeat' ? 'Which payoff line would you actually repeat to someone?'
      : knower!.id === me.id ? 'One only you knew. Tell them how you knew it.' : 'Ask them: how did you know that one?';
  const keep = (): void => {
    const note = pick.kind === 'knew' ? `How did you know: ${pick.step.q}` : text;
    finish.saveLater();
    add(clip(note), { moduleId: MODULE_ID, ...(knower ? { owedBy: knower.id } : {}) })
      .then(() => toast('Kept for later.'), later('keeping that question'));
  };
  return (
    <div className="flex flex-col gap-2" data-follow-up={pick.kind}>
      {pick.kind === 'knew' ? <p className="px-1 text-sm font-semibold leading-snug text-ink-2">{pick.step.q}</p> : null}
      <FollowUp text={text} onTellMeLater={keep} laterDone={finish.view?.later === true} />
    </div>
  );
}
