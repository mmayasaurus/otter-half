// The rotating angle on a step (spec 4.4): a card from the prompt kit, or one of this module's own lines for
// "what went well". Both phones see the same one. A step never needs it: with no card there is simply no nudge.
import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { rng } from '@/core/gamekit';
import { Button } from '@/core/ui';
import { PromptCard, renderText, useDeal } from '@/kits/us-prompt-kit';
import type { DealOptions, DealRef, DealtCard } from '@/kits/us-prompt-kit';
import { WELL_NUDGES } from '../content';
import { mondayOf, parseId } from '../logic/ids';
import type { Step } from '../types';

const PACKS: Partial<Record<Step, { pack: string; short: string; cap: 1 | 2 | 3 }>> = {
  thanks: { pack: 'checkin-warmth', short: 'warm', cap: 2 },
  week: { pack: 'checkin-week', short: 'week', cap: 2 },
  ask: { pack: 'checkin-ask', short: 'ask', cap: 3 },
  plan: { pack: 'checkin-close', short: 'plan', cap: 1 },
};

export interface NudgeView {
  /** as it reads to whoever is answering; stored with the answer */
  text: string;
  card?: DealtCard;
  another?(): void;
  retire?(): void;
}

export function useNudge(checkId: string, step: Step, names: { me: string; partner: string }, apart: boolean): NudgeView | null {
  const { ref, opts } = useMemo<{ ref: DealRef | null; opts: DealOptions | null }>(() => {
    const id = parseId(checkId);
    const source = PACKS[step];
    if (!id || !source) return { ref: null, opts: null };
    return {
      ref: { scope: 'us-raft-check', day: mondayOf(id.week), n: `${id.mode === 'own' ? 'o' : 'r'}${id.n}${source.short}` },
      opts: {
        seed: `${checkId}/${source.short}`, packs: [source.pack], maxDepth: source.cap, forms: ['text', 'finish'],
        setting: id.mode === 'room' ? 'same-room' : apart ? 'apart' : 'any',
      },
    };
  }, [checkId, step, apart]);
  const deal = useDeal(ref, opts);
  if (step === 'well') return { text: rng(`${checkId}/well`).pick(WELL_NUDGES) };
  const card = deal.status === 'ready' ? deal.cards[0] : undefined;
  if (!card || card.veiled) return null;
  return {
    text: renderText(card.prompt.text, names), card, retire: () => deal.retire(0), ...(card.swapsLeft > 0 ? { another: () => void deal.swap(0) } : {}),
  };
}

/** Quiet, on a step of my own half. */
export function NudgeLine({ nudge }: { nudge: NudgeView | null }): ReactElement | null {
  if (!nudge) return null;
  return (
    <div className="rc-fade rounded-card bg-tone-soft px-4 py-3">
      <p className="font-display text-xl leading-snug text-balance text-ink">{nudge.text}</p>
      {nudge.retire && (
        <div className="-mb-2 -ml-3 flex flex-wrap">
          {nudge.another && <Button size="sm" variant="ghost" onClick={nudge.another}>Another angle</Button>}
          <Button size="sm" variant="ghost" onClick={nudge.retire}>Not for us</Button>
        </div>
      )}
    </div>
  );
}

/** Large enough to read at arm's length, side by side. */
export function NudgeTable({ nudge }: { nudge: NudgeView | null }): ReactElement | null {
  if (!nudge) return null;
  if (nudge.card) return <PromptCard prompt={nudge.card} size="table" showWhy={false} {...(nudge.another ? { onSwap: nudge.another } : {})} {...(nudge.retire ? { onRetire: nudge.retire } : {})} />;
  return <p className="rc-fade rounded-card bg-surface px-5 py-6 text-center font-display text-3xl leading-tight text-balance text-ink shadow-card">{nudge.text}</p>;
}
