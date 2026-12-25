// The calm page. By rule there is nothing on it but its words: no art, sound, motion, reactions or reward.
import type { ReactElement } from 'react';
import { Screen } from '@/core/ui';
import { BIGGER_END, BIGGER_LIST, BIGGER_LIST_INTRO, BIGGER_PARAGRAPHS, BIGGER_TITLE } from '../content/bigger';

export function BiggerScreen(): ReactElement {
  return (
    <Screen title={BIGGER_TITLE} tone="neutral">
      <article className="mx-auto flex max-w-[34rem] flex-col gap-4 pb-10 pt-2 text-[1.0625rem] leading-relaxed text-ink">
        {BIGGER_PARAGRAPHS.map((p) => <p key={p}>{p}</p>)}
        <p>{BIGGER_LIST_INTRO}</p>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {BIGGER_LIST.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <p>{BIGGER_END}</p>
      </article>
    </Screen>
  );
}
