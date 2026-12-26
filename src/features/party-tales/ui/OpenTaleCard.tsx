// A tale with a bookmark in it.
import type { JSX } from 'react';
import { BookX } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Menu, confirmDialog, toast } from '@/core/ui';
import { SealedBubble } from '@/kits/party-stage-kit';
import type { BubbleState, Who } from '@/kits/party-stage-kit';
import { Cover } from '../art/covers';
import type { TaleCard } from '../content';
import { usePutBack } from '../hooks/useStart';
import type { OpenStatus, OpenTale } from '../logic/shelf';
import { LOBBY, OPEN_LINE, PUT_BACK } from '../strings';

const BUBBLE: Record<OpenStatus, BubbleState> = { last: 'both', new: 'both', vote: 'theirs', carry: 'empty', asleep: 'mine' };

function Shell({ card, line, status, onOpen, bubble, menu }: {
  card: TaleCard; line: string; status: string; onOpen: () => void; bubble?: JSX.Element; menu?: JSX.Element;
}): JSX.Element {
  return (
    <div data-open={status} className="flex items-stretch overflow-hidden rounded-card bg-surface shadow-card">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className="relative w-[5.25rem] flex-none self-stretch"><Cover thumb cover={card.cover} className="absolute inset-0 h-full w-full" /></span>
        <span className="min-w-0 flex-1 py-3.5">
          <span className="block font-display text-[1.0625rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{card.title}</span>
          <span className="mt-1 block text-[0.9375rem] font-semibold leading-snug text-ink-2">{line}</span>
        </span>
        {bubble}
      </button>
      <span className="flex w-11 flex-none items-center justify-center">{menu}</span>
    </div>
  );
}

export function OpenTaleCard({ tale, card, partner }: { tale: OpenTale; card: TaleCard; partner: Who }): JSX.Element {
  const nav = useNav();
  const giveBack = usePutBack(tale.session);
  const putBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: PUT_BACK.title, body: PUT_BACK.text, confirmLabel: PUT_BACK.yes, cancelLabel: PUT_BACK.no })) return;
    await giveBack();
    toast(PUT_BACK.done);
  };
  return (
    <Shell card={card} line={OPEN_LINE[tale.status]} status={tale.status} onOpen={() => nav.go(`/s/${tale.session.id}`)}
      bubble={<span aria-hidden="true" className="flex-none"><SealedBubble state={BUBBLE[tale.status]} who={partner} size="sm" /></span>}
      {...(tale.session.status === 'collecting' ? { menu: (
        <Menu label={LOBBY.options(card.title)} items={[{ label: PUT_BACK.action, icon: BookX, onSelect: () => void putBack().catch((err) => console.warn('[party-tales] putting back', err)) }]} />
      ) } : {})} />
  );
}

export function SoloTaleCard({ card, runId }: { card: TaleCard; runId: string }): JSX.Element {
  const nav = useNav();
  return <Shell card={card} line={LOBBY.solo} status="solo" onOpen={() => nav.go(`/solo/${runId}`)} />;
}
