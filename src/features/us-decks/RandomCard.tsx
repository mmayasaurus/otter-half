// /one/:deckKey? — a card for no reason: no session, nothing shared except hearts and saves (spec sections 3.6 and 4.12).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Type } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, IconButton, Screen, confirmDialog } from '@/core/ui';
import { DealNotice, PromptCard, dealOne, listPacks, markSeen, retire } from '@/kits/us-prompt-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { COPY } from './copy';
import { HeartRow } from './parts/HeartRow';
import { Lantern } from './parts/Lantern';
import { ReadAloud } from './parts/ReadAloud';
import { ConsentSheets } from './parts/sheets';
import type { Opened } from './parts/sheets';
import { FEATURE, SURPRISE, TALK_FORMS, isKnownDeck, mintN, resolvePacks, settingFor } from './session';
import { Gone } from './SessionScreen';
import { deckFace } from './Setup';
import { recordTalked, usePrefs } from './store';
import { TalkOverlay } from './TalkOverlay';
import { useCards } from './useCards';
import { useCouple } from './useCouple';
import { useSaveForLater } from './useSaveForLater';
import { useWakeLock } from './useWakeLock';

const SHOWN_MS = 10_000;
const TALKED_MS = 45_000;
/** React's double mount in development is not somebody looking at a card. */
const BLINK_MS = 200;

/** What the time on screen says about a card, for the kit's seen log and our own progress. */
export function dwell(ms: number): { seen: 'shown' | 'passed' | null; talked: boolean } {
  return { seen: ms < BLINK_MS ? null : ms < SHOWN_MS ? 'passed' : 'shown', talked: ms >= TALKED_MS };
}

/** Puts a card away when it leaves the screen, by any way out. */
function useDwell(card: Prompt | null | undefined): void {
  const id = card?.id;
  const pack = card?.pack;
  useEffect(() => {
    if (!id || !pack) return undefined;
    const since = now();
    return () => {
      const { seen, talked } = dwell(now() - since);
      if (seen) markSeen(id, FEATURE, seen);
      if (talked) recordTalked({ id, pack }, pack === 'custom' ? 'custom' : 'pack');
    };
  }, [id, pack]);
}

export function RandomCard({ deckKey = SURPRISE, apart }: { deckKey?: string; apart: boolean }): ReactElement {
  if (!isKnownDeck(deckKey, listPacks('deck').map((p) => p.id))) return <Gone title={COPY.unknownDeck} body="It may have a new name. Everything there is sits on the shelf." />;
  return <Draw key={deckKey} deckKey={deckKey} apart={apart} />;
}

function Draw({ deckKey, apart }: { deckKey: string; apart: boolean }): ReactElement {
  const nav = useNav();
  const { me } = useCouple();
  const [visit] = useState(() => mintN());
  const [opened, setOpened] = useState<Opened>(null);
  /** undefined = not drawn so far, null = nothing left to draw */
  const [card, setCard] = useState<Prompt | null | undefined>(undefined);
  const shown = useRef<string[]>([]);
  const setting = settingFor(deckKey, apart);
  const packs = useMemo(() => resolvePacks(deckKey, listPacks('deck').map((p) => p.id), setting), [deckKey, setting]);
  const { ready, missing } = useCards(packs);

  const draw = useCallback((): void => {
    const next = dealOne({
      seed: `${me.id}:${visit}:${shown.current.length}`, packs, maxDepth: 3, setting, forms: TALK_FORMS, exclude: shown.current,
    });
    // Over a very long visit the kit would bring old cards back; here the pile simply ends.
    const again = next !== null && shown.current.includes(next.id);
    if (next && !again) shown.current = [...shown.current, next.id];
    setCard(again ? null : next);
  }, [me.id, visit, packs, setting]);
  useEffect(() => {
    if (ready && card === undefined) draw();
  }, [ready, card, draw]);
  useDwell(card);

  const another = (): void => {
    haptics.light();
    draw();
  };
  const notForUs = async (): Promise<void> => {
    if (!card || !await confirmDialog({ title: COPY.retireAsk, body: COPY.retireBody, confirmLabel: 'Never again', cancelLabel: 'Keep it' })) return;
    retire(card.id);
    draw();
  };
  const title = deckKey === SURPRISE ? 'Just one card' : deckFace(deckKey)?.title ?? 'Just one card';

  if (!card) {
    return (
      <Screen title={title}>
        <DealNotice deal={card === null ? { status: 'empty' } : { status: 'loading', ...(missing ? { offline: true as const } : {}) }}
          onTopics={() => setOpened('topics')} onWrite={() => nav.go('/settings?to=write')} />
        {card === null && <Button variant="ghost" block className="mt-3" onClick={() => setCard(undefined)}>Look again</Button>}
        <ConsentSheets open={opened} onClose={() => setOpened(null)} />
      </Screen>
    );
  }
  return <SingleCard title={title} card={card} seed={visit} onAnother={another} onRetire={() => void notForUs()} />;
}

/** One card on its own, as the random card and /card/:id show it. */
export function SingleCard({ title, card, seed, onAnother, onRetire }: {
  title: string; card: Prompt; seed: string; onAnother?(): void; onRetire?(): void;
}): ReactElement {
  const nav = useNav();
  const [prefs, setPrefs] = usePrefs();
  const [since, setSince] = useState<number | null>(null);
  const items = useSaveForLater(card);
  const deck = listPacks('deck').find((p) => p.id === card.pack);
  useWakeLock(since !== null && prefs.keepAwake);
  const talk = <Button variant="secondary" size="lg" className="min-w-0 flex-auto px-3" icon={<Lantern size={16} lit={false} />} onClick={() => setSince(now())}>{"We're talking"}</Button>;
  return (
    <Screen
      title={title}
      actions={<IconButton label={`Text size: ${prefs.textSize === 'table' ? 'table' : 'in hand'}`} icon={Type} onClick={() => setPrefs({ textSize: prefs.textSize === 'table' ? 'full' : 'table' })} />}
      footer={<div className="flex gap-2">{talk}{onAnother && <Button size="lg" className="min-w-0 flex-auto px-3" onClick={onAnother}>Another one</Button>}</div>}
    >
      <div className="flex min-h-full flex-col gap-5">
        <PromptCard prompt={card} size={prefs.textSize} showWhy="toggle" {...(onRetire ? { onRetire } : {})}
          extraActions={items.map((item) => ({ label: item.label, onSelect: item.onSelect }))} />
        <ReadAloud prompt={card} />
        <div className="mt-auto flex flex-col gap-3">
          <HeartRow prompt={card} shared={false} />
          {deck && <Button variant="ghost" block onClick={() => { sfx.play('tap'); nav.go(`/new/${deck.id}`); }}>Deal a session from {deck.title}</Button>}
        </div>
      </div>
      {since !== null && <TalkOverlay text={card.text} seed={seed} i={0} since={since} onBack={() => setSince(null)} />}
    </Screen>
  );
}
