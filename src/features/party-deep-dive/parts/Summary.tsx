import { useEffect, useRef, useState } from 'react';
import { celebrate } from '@/core/fx';
import { useDeck } from '@/kits/party-deck-kit';
import { finishPlay, useFinishReceipt, useStoryQueue } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { SummaryCard } from '@/kits/party-stage-kit';
import { bySlot, MODULE } from '../data';
import { deepDeck } from '../deck';
import type { Dive } from '../hooks';
import { useCardTexts } from '../hooks';
import { isDrifted, needsKeep } from '../logic/plan';
import type { Plan, Sum } from '../logic/plan';
import { KeepToggle } from './KeepToggle';
import { storyTextOf } from './RevealView';

/** The slots both of us answered, in order. */
export function answeredSlots(dive: Pick<Dive, 'mine' | 'theirs'>, plan: Plan): number[] {
  return Array.from({ length: plan.length }, (_, i) => i)
    .filter((i) => dive.mine[i] && dive.theirs[i] && !isDrifted(plan, i, dive.mine[i], dive.theirs[i]));
}

/** Records the dive once per member, however often it is called, and answers with what it brought. */
export async function finishDive(dive: Dive, plan: Plan, extra: { hearts: number; stories: number }): Promise<FinishResult> {
  const cards = answeredSlots(dive, plan).length;
  return finishPlay<Sum>({
    // Quiet in the kit's sense: a conversation never reaches the feed, not even as a first try.
    id: dive.sid, moduleId: MODULE, quiet: true, ...(dive.session?.launch ? { launch: dive.session.launch } : {}),
  }, {
    tier: cards === 0 ? 'none' : plan.arc === 'connect' ? 'quick' : 'standard',
    outcome: { kind: 'shared' },
    participants: dive.partner ? [dive.me.id, dive.partner.id] : [dive.me.id],
    mode: dive.session?.mode,
    stats: { sessions: 1, cards },
    feed: null,
    summary: { cards, ...extra },
    summaryLine: cards === 0 ? 'Back at the surface.' : cards === 1 ? 'One card, talked through.' : `${cards} cards, talked through.`,
  });
}

export function Summary({ dive, plan, onDone, onAnother }: { dive: Dive; plan: Plan; onDone: () => void; onAnother?: () => void }) {
  const deck = useDeck(deepDeck);
  const stories = useStoryQueue();
  const answered = answeredSlots(dive, plan);
  const deep = answered.filter((i) => needsKeep(plan.slots[i]!));
  const { texts, ready } = useCardTexts(answered.map((i) => plan.slots[i]!.cardId));
  const hearts = answered.filter((i) => deck.hearts.mine.has(plan.slots[i]!.cardId)).length;
  const wanted = new Set(answered.map((i) => storyTextOf(plan.slots[i]!, texts.get(plan.slots[i]!.cardId) ?? '')));
  const started = dive.session?.createdAt ?? 0;
  const later = stories.items.filter((s) => s.moduleId === MODULE && s.createdAt >= started && wanted.has(s.text)).length;

  const receipt = useFinishReceipt(dive.sid);
  const [paid, setPaid] = useState<FinishResult | null>(null);
  const [failed, setFailed] = useState(0);
  const asked = useRef(-1);
  useEffect(() => {
    if (!ready || asked.current === failed) return;
    asked.current = failed;
    finishDive(dive, plan, { hearts, stories: later }).then((r) => {
      setPaid(r);
      if (r.shells > 0) celebrate('shells', { count: 14, power: 0.6 });
    }, (err: unknown) => {
      // Not lost: the receipt is written the next time, here or on another visit.
      console.warn('[party-deep-dive] could not finish the dive yet', err);
      setTimeout(() => setFailed((n) => (n < 5 ? n + 1 : n)), 4000);
    });
  }, [ready, failed, dive, plan, hearts, later]);

  const rewards = receipt ?? paid;
  const lines = [
    answered.length ? `${answered.length} ${answered.length === 1 ? 'card' : 'cards'} answered together` : null,
    hearts ? `${hearts} hearted` : null,
    later ? `${later} ${later === 1 ? 'story' : 'stories'} saved for later` : null,
  ].filter((l): l is string => l !== null);

  return (
    <SummaryCard title="Back at the surface" lines={lines} rewards={rewards ? { shells: rewards.shells, pearls: rewards.pearls } : undefined}
      primary={{ label: dive.session?.launch ? 'Back to your evening' : 'Done', onPress: onDone }}
      secondary={onAnother ? { label: 'Another dive', onPress: onAnother } : undefined}>
      {deep.length ? (
        <div className="flex flex-col gap-4 rounded-card bg-surface-2 p-4">
          {deep.map((i, n) => (
            <KeepToggle key={i} docId={bySlot(dive.sid, i, dive.me.id)} label={texts.get(plan.slots[i]!.cardId) ?? 'A deep card'} explain={n === deep.length - 1} />
          ))}
        </div>
      ) : null}
    </SummaryCard>
  );
}
