// /session/:sid — the player while the lantern is lit, the recap once it is out (spec sections 3.3 to 3.5).
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, Screen, Skeleton } from '@/core/ui';
import { DealNotice, PromptCard, useDeal } from '@/kits/us-prompt-kit';
import { COPY } from './copy';
import { Player } from './Player';
import { Recap } from './Recap';
import { Lantern } from './parts/Lantern';
import { ConsentSheets } from './parts/sheets';
import type { Opened } from './parts/sheets';
import { clampCursor, isFromLater, isLive, parseSid, refOf } from './session';
import type { SessionDoc } from './session';
import { announceEnd, useOneSession } from './store';

export function SessionScreen({ sid }: { sid: string }): ReactElement {
  const known = parseSid(sid) !== null;
  const { session: s, loading } = useOneSession(known ? sid : null);
  const playing = s !== undefined && isLive(s, now()) && !isFromLater(s);
  const fresh = useLanding(s, playing);

  if (known && !s && loading) return <Lighting />;
  if (!s || s.deletedAt) return <Gone />;
  if (s.endedHow === 'empty') return <TideOut />;
  if (playing) return <Player s={s} />;
  if (isLive(s, now())) return <LookOnly s={s} />;
  return <Recap s={s} fresh={fresh} />;
}

/**
 * What happens on this phone at the moment the lantern goes out: once, and only if it was being played here. A phone
 * that opens an old evening finds it already over and stays silent.
 */
function useLanding(s: SessionDoc | undefined, playing: boolean): boolean {
  const was = useRef(false);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    if (playing) {
      was.current = true;
      return;
    }
    if (!was.current || !s?.endedAt || s.endedHow !== 'finished') return;
    was.current = false;
    setLanded(true);
    if (!s.quiet) {
      sfx.tone(330, 0.3, { volume: 0.3 });
      haptics.success();
    }
    if (announceEnd(s)) celebrate('pearls');
  }, [playing, s]);
  // Known one render early, so the recap opens with the flame still going out.
  return landed || (was.current && s?.endedAt !== undefined);
}

export function Lighting({ title }: { title?: string }): ReactElement {
  return (
    <Screen title={title ?? 'Lantern Decks'}>
      <div className="flex flex-col items-center gap-6 pt-6" role="status">
        <Card padded="lg" className="w-full" aria-hidden="true">
          <div className="flex min-h-44 flex-col gap-3"><Skeleton className="h-8 w-28" /><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-3/4" /></div>
        </Card>
        <p className="text-base text-ink-2">{COPY.lighting}</p>
      </div>
    </Screen>
  );
}

export function Gone({ title = COPY.gone, body = COPY.goneBody }: { title?: string; body?: string }): ReactElement {
  const nav = useNav();
  return (
    <Screen title="Lantern Decks">
      <EmptyState icon={<Lantern lit={false} size={64} />} title={title} body={body} action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shelf</Button>} />
    </Screen>
  );
}

/** Nothing could be dealt: the evening was put away before it began. */
function TideOut(): ReactElement {
  const nav = useNav();
  const [open, setOpen] = useState<Opened>(null);
  return (
    <Screen title="Lantern Decks" footer={<Button variant="secondary" size="lg" block onClick={() => nav.go('/', { replace: true })}>Back to the shelf</Button>}>
      <DealNotice deal={{ status: 'empty' }} onTopics={() => setOpen('topics')} onWrite={() => nav.go('/settings?to=write')} />
      <ConsentSheets open={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}

/** Lit by a newer app: the card can be read along, nothing here touches the evening. */
function LookOnly({ s }: { s: SessionDoc }): ReactElement {
  const deal = useDeal(refOf(s), null);
  const card = deal.cards[clampCursor(s.at, deal.cards.length)];
  return (
    <Screen title={s.deckTitle}>
      <div className="flex flex-col gap-4">
        <p className="rounded-control bg-warn-soft px-4 py-3 text-base text-ink" role="status">{COPY.fromLater}</p>
        {card && <PromptCard prompt={{ ...card, swapsLeft: 0 }} size="full" />}
      </div>
    </Screen>
  );
}
