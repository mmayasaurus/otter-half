import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { MessageCircleHeart } from 'lucide-react';
import { rng } from '@/core/gamekit';
import { haptics, useReducedMotion } from '@/core/fx';
import { now, useDoc } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { toast } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import { giveStamp, useStamps, useStoryQueue } from '@/kits/party-play-kit';
import { FollowUp, partySfx, popDelay, PromptCard, RevealStage, SealedBubble, StampTray } from '@/kits/party-stage-kit';
import type { StampId } from '@/kits/party-stage-kit';
import { FOLLOW_UPS } from '../content/followups';
import { ANSWERS, bySlot, MODULE } from '../data';
import { anyDeck, isSurfacingId } from '../deck';
import type { CardView } from '../hooks';
import { needsKeep } from '../logic/plan';
import type { Answer, Slot } from '../logic/plan';
import { LATER_NEUTRAL } from '../strings';
import { surfacingAnyDeck } from './decks';
import { KeepToggle } from './KeepToggle';

export const storyTextOf = (slot: Pick<Slot, 'depth' | 'heat'>, text: string): string =>
  (slot.depth <= 3 && slot.heat <= 1 ? text : LATER_NEUTRAL);

const Aloud = () => (
  <span className="inline-flex items-center gap-1.5 rounded-pill bg-surface-2 px-3 py-1.5 text-[0.9375rem] font-bold leading-tight text-ink">
    <MessageCircleHeart aria-hidden="true" size={16} className="flex-none text-primary" />Said it out loud
  </span>
);
const Words = ({ text }: { text: string }) => <p className="whitespace-pre-line text-[1.0625rem] leading-snug [overflow-wrap:anywhere]">{text}</p>;

export interface RevealViewProps {
  sid: string;
  i: number;
  slot: Slot;
  card: CardView;
  me: Member;
  partner: Member;
  /** when the pair was complete, on the server's clock */
  sealedAt: number;
  online: boolean;
  tide?: ReactNode;
  onTalking: () => void;
  onRetired: () => void;
}

export function RevealView(p: RevealViewProps) {
  const { sid, i, slot, card, me, partner } = p;
  const still = useReducedMotion();
  const mine = useDoc<Answer>(ANSWERS, bySlot(sid, i, me.id)).data;
  const theirs = useDoc<Answer>(ANSWERS, bySlot(sid, i, partner.id)).data;
  const open = mine !== undefined && theirs !== undefined && mine.cardId === theirs.cardId;
  const bothAloud = open && mine.kind === 'aloud' && theirs.kind === 'aloud';
  const [popped, setPopped] = useState(false);
  const settled = popped || bothAloud;

  // Should the words themselves be lost on the way, the dive still goes on.
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (open) return undefined;
    const t = setTimeout(() => setLate(true), 8000);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => { if (bothAloud) { partySfx.pop(); haptics.light(); } }, [bothAloud]);

  const stories = useStoryQueue();
  const stamps = useStamps();
  const text = card.card?.text ?? '';
  const closing = slot.kind === 'surfacing';
  const calm = slot.depth >= 3 || slot.heat >= 2;
  const story = storyTextOf(slot, text);
  const deck = isSurfacingId(slot.cardId) ? surfacingAnyDeck : anyDeck;
  const author = slot.authorId ? (slot.authorId === me.id ? me : partner) : undefined;
  const roundKey = `${sid}.${i}`;
  const [given, setGiven] = useState<StampId | undefined>(undefined);
  const nudge = card.card?.followUp ?? rng(`${sid}:${i}`).pick(calm ? FOLLOW_UPS.deep : FOLLOW_UPS.light);
  const long = Math.max(mine?.text?.length ?? 0, theirs?.text?.length ?? 0) > 40;

  return (
    <>
      <PromptCard size="md" text={card.status === 'ready' && !card.card ? 'That card is resting now.' : text} depth={slot.depth}
        eyebrow={closing ? 'The closing card' : undefined} from={author}
        actions={card.card ? <CardMenu deck={deck} cardId={slot.cardId} authorId={slot.authorId} onRetired={p.onRetired} /> : undefined} />
      {!open ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center" role="status">
          <SealedBubble state="both" size="lg" label="Both answers are in" />
          {late ? <p className="font-semibold leading-snug">{p.online ? 'These words are still on their way. You can come back to them in Soundings.' : 'These words need a signal to surface.'}</p> : null}
        </div>
      ) : bothAloud ? (
        <p role="status" className="py-3 text-center font-display text-xl font-semibold">You both said this one out loud.</p>
      ) : (
        <RevealStage key={roundKey} me={me} partner={partner} verdict="none" layout={long ? 'stack' : 'side'}
          left={mine.kind === 'aloud' ? <Aloud /> : <Words text={mine.text ?? ''} />}
          right={theirs.kind === 'aloud' ? <Aloud /> : <Words text={theirs.text ?? ''} />}
          answers={{ me: mine.kind === 'aloud' ? 'said it out loud' : mine.text ?? '', partner: theirs.kind === 'aloud' ? 'said it out loud' : theirs.text ?? '' }}
          reducedMotion={still} delayMs={popDelay(p.sealedAt, now())} onDone={() => setPopped(true)} />
      )}
      {settled && !bothAloud && !calm && theirs?.kind === 'typed' ? (
        <StampTray given={given ?? stamps.find((s) => s.to === partner.id && s.label === text.slice(0, 60) && s.moduleId === MODULE)?.stamp}
          onStamp={(s) => { setGiven(s); void giveStamp(partner.id, s, { moduleId: MODULE, label: text, roundKey }); }} />
      ) : null}
      {settled ? (
        <FollowUp text={nudge} onTalking={p.onTalking} laterDone={stories.items.some((s) => s.moduleId === MODULE && s.text === story && s.toldAt === undefined)}
          onTellMeLater={() => {
            stories.add(story, { moduleId: MODULE, owedBy: partner.id }).catch((err: unknown) => {
              console.warn('[party-deep-dive] could not save a story for later', err);
              toast('Your list of stories is full. Tell a few first.');
            });
          }} />
      ) : null}
      {settled && mine && needsKeep(slot) ? <KeepToggle docId={bySlot(sid, i, me.id)} /> : null}
      {p.tide}
    </>
  );
}
