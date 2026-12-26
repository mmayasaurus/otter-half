// The evening, afterwards: when, how long about, one closing line and the cards you got to (spec section 3.5). Built from
// the session document alone.
import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Menu, Screen, Section, confirmDialog, formatDay } from '@/core/ui';
import { PromptCard, allowedForMe, getPrompt, prepare, useReady, useRetired } from '@/kits/us-prompt-kit';
import type { DealtCard, Prompt } from '@/kits/us-prompt-kit';
import { COPY, closingLine } from './copy';
import { HeartRow } from './parts/HeartRow';
import { LanternScene } from './parts/Lantern';
import { ReadAloud } from './parts/ReadAloud';
import { isDuo, reached, summaryLine } from './session';
import type { CardSnap, ReachedCard, SessionDoc } from './session';
import { removeFromLog, report } from './store';
import { useCouple } from './useCouple';
import { useSaveForLater } from './useSaveForLater';

/** The full card when its deck is here; the words the evening kept when it is not. */
function promptOf(card: CardSnap): Prompt {
  return getPrompt(card.id) ?? {
    id: card.id, text: card.text, depth: card.depth, form: 'text', topics: [], pack: card.pack, secs: 45, apartOk: true, sameRoomOk: true, askMore: [],
  };
}

export function Recap({ s, fresh }: { s: SessionDoc; fresh: boolean }): ReactElement {
  const nav = useNav();
  const { me, partner } = useCouple();
  const cards = useMemo(() => reached(s), [s]);
  const packs = useMemo(() => [...new Set(cards.map((c) => c.card.pack))], [cards]);
  useReady(packs);                                             // draws again once options and reasons are here
  useEffect(() => {
    prepare(packs).catch(report('fetching the decks'));
  }, [packs]);
  const remove = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Remove this evening from the log?', body: 'It goes for both of you. Hearts and saved cards stay.', confirmLabel: 'Remove', danger: true })) return;
    removeFromLog(s.sid);
    nav.go('/', { replace: true });
  };
  // Two hearts to light belong to the one phone that lay on the table; anywhere else I light my own.
  const sharedPhone = partner !== null && s.host === me.id && !isDuo(s, partner.id);
  return (
    <Screen
      title={COPY.recapTitle}
      subtitle={`${formatDay(s.startedAt)} · ${s.deckTitle}`}
      actions={<Menu label="More" items={[{ label: 'Remove from the log', icon: Trash2, danger: true, onSelect: () => void remove() }]} />}
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" size="lg" className="flex-1" onClick={() => nav.go(`/one/${s.deck}`)}>One more card</Button>
          <Button size="lg" className="flex-1" onClick={() => nav.go('/', { replace: true })}>Done</Button>
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <LanternScene me={me} partner={partner} lit={false} mood="sleepy" {...(fresh ? { moment: s.quiet ? 'fade' as const : 'out' as const } : {})} />
        {s.endedHow === 'finished' && <p className="max-w-xs font-display text-2xl leading-tight text-ink text-balance">{closingLine(s.sid, s.quiet, cards.length)}</p>}
        <p className="text-base font-semibold text-ink-2">{summaryLine(s)}</p>
      </div>
      <Section title="What you talked about">
        <div className="flex flex-col gap-6">
          {cards.map((c) => <Reached key={c.i} c={c} s={s} shared={sharedPhone} />)}
        </div>
      </Section>
    </Screen>
  );
}

function Reached({ c, s, shared }: { c: ReachedCard; s: SessionDoc; shared: boolean }): ReactElement {
  const prompt = promptOf(c.card);
  const retired = useRetired().some((r) => r.id === prompt.id);
  const [shown, setShown] = useState(false);
  const items = useSaveForLater(prompt);
  // What I switched off since then stays covered here as well. Depth is no reason: we were both there.
  const veiled = !shown && !allowedForMe(prompt, { cap: 4 });
  const card: DealtCard = {
    index: c.i, prompt, source: c.card.source, at: s.startedAt, held: true, veiled, swapsLeft: 0,
    ...(veiled ? { veiledFor: retired ? 'retired' as const : 'topic' as const } : {}),
  };
  return (
    <div className="flex flex-col gap-2">
      <PromptCard prompt={card} size="compact" showWhy={false} onUnveil={() => setShown(true)}
        extraActions={items.map((item) => ({ label: item.label, onSelect: item.onSelect }))} />
      {!veiled && <ReadAloud prompt={prompt} />}
      {!veiled && <HeartRow prompt={prompt} sid={s.sid} shared={shared} compact />}
    </div>
  );
}
