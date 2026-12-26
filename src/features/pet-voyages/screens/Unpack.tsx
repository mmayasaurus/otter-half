// Back on the Float: five cards, forward by button, back by swipe or the arrow.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError, useConnection, useMe } from '@/core/sdk';
import { Button, Screen, Spinner, cx, toast } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { playOtterCall } from '@/kits/pet-otter-kit';
import { useWorldPack } from '@/kits/pet-world-kit';
import type { Reply } from '@/kits/pet-world-kit';
import { COPY, fill, pickLine } from '../content/copy';
import { HOMECOMING_LINES } from '../content/lines';
import { arrive, quietly, submitReply } from '../data/actions';
import { blankFor, discoveryOf, placeOf } from '../data/places';
import { markUnpacked, useOtters, useStoryPace } from '../data/store';
import { useArriveInputs } from '../data/upkeep';
import { crewIds } from '../logic/phase';
import { standInLine, standInSeed } from '../logic/reveal';
import type { Voyage } from '../types';
import { Boat } from '../parts/Boat';
import { passengers } from '../parts/Crew';
import { DiscoveryCard } from '../parts/DiscoveryCard';
import { LootList } from '../parts/LootList';
import { PlaceArt } from '../parts/PlaceArt';
import { SatchelArt } from '../parts/SatchelArt';
import { ReplyChooser } from '../parts/ReplyChooser';
import { StoryBeats } from '../parts/StoryBeats';

const CARDS = ['Home', 'The story', 'The find', COPY.cameHome, COPY.theQuestion] as const;
const LAST = CARDS.length - 1;
const EVEN = { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 };

export function Unpack({ voyage, startAtQuestion, onSent, onLater }: {
  voyage: Voyage; startAtQuestion: boolean; onSent: () => void; onLater: () => void;
}): ReactNode {
  const { id, data: v } = voyage;
  const nav = useNav();
  const me = useMe();
  const { online } = useConnection();
  const reduced = useReducedMotion();
  const [pace] = useStoryPace();
  const otters = useOtters();
  const [{ quietCalls }] = useCoveSettings();
  const { ready, input } = useArriveInputs();
  const pack = useWorldPack();
  const [card, setCard] = useState(startAtQuestion && v.story ? LAST : 0);
  const allAtOnce = pace === 'all' || reduced;
  const [beats, setBeats] = useState(1);
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const place = placeOf(v.destinationId);
  const story = v.story;
  const shown = allAtOnce ? Infinity : beats;
  const told = !story || shown >= story.beats.length;

  // The first crew phone that opens this settles the voyage; coming back later only picks up what is left.
  const settling = useRef(false);
  useEffect(() => {
    if (!online || !ready || settling.current || (v.story && v.lootDone)) return;
    settling.current = true;
    arrive(id, input)
      .catch((e: unknown) => {
        if (e instanceof OfflineError) return;
        console.warn('[pet-voyages] the return could not be finished', e);
        toast(COPY.toastSnag, { icon: '⛵', key: 'pet-voyages:arrive' });
      })
      .finally(() => { settling.current = false; });
  }, [online, ready, id, input, v.story, v.lootDone, tries]);

  // A quiet second attempt when the first one got no answer.
  const waiting = !story && online;
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setTries((n) => n + 1), 12_000);
    return () => clearTimeout(t);
  }, [waiting, tries]);

  const greeted = useRef(false);
  useEffect(() => {
    if (card !== 0 || greeted.current) return;
    greeted.current = true;
    if (!quietCalls) playOtterCall('chirp', { memberId: v.launchedBy });
    haptics.success();
  }, [card, quietCalls, v.launchedBy]);

  useEffect(() => { if (card === LAST) quietly(markUnpacked(id)); }, [card, id]);

  const go = (to: number): void => { setCard(Math.max(0, Math.min(LAST, to))); sfx.play('slide'); };
  const next = (): void => {
    if (card === 1 && !told) { setBeats((n) => n + 1); sfx.play('tap'); return; }
    go(card + 1);
  };
  const back = (): void => { if (card > 0) go(card - 1); else nav.go('/', { replace: true }); };

  const from = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onPointerDown: (e: PointerEvent) => { from.current = (e.target as Element).closest('input, textarea') ? null : { x: e.clientX, y: e.clientY }; },
    onPointerUp: (e: PointerEvent) => {
      const a = from.current;
      from.current = null;
      if (a && card > 0 && e.clientX - a.x > 70 && Math.abs(e.clientY - a.y) < 45) go(card - 1);
    },
    onPointerCancel: () => { from.current = null; },
  };

  const send = async (reply: Reply, line: string): Promise<void> => {
    if (!me) return;
    setBusy(true);
    try {
      const typed = line.replace(/\s+/g, ' ').trim();
      const text = typed || standInLine(otters.mine?.traits ?? EVEN, standInSeed(id, me.id));
      const result = await submitReply(id, { reply, line: text, auto: !typed }, me.name);
      if (result === 'offline') { toast(COPY.toastReplyOffline, { icon: '🐚', key: 'pet-voyages:reply' }); return; }
      if (result === 'there') toast(COPY.toastReplyThere, { icon: '🐚', key: 'pet-voyages:reply' });
      else sfx.play('success');
      onSent();
    } catch (e) {
      console.warn('[pet-voyages] the reply was not taken', e);
      toast(COPY.toastSnag, { icon: '🐚', key: 'pet-voyages:reply' });
    } finally {
      setBusy(false);
    }
  };

  const found = discoveryOf(story?.discoveryId, pack);
  const kept = me ? v.reveal?.standIns?.[me.id] : undefined;
  const note = kept && me ? `${fill(COPY.keptSeat, otters.named(me.id))} ${found?.replies.find((r) => r.id === kept.replyId)?.text ?? kept.line}` : undefined;
  const speaker = otters.named(v.launchedBy);
  const footer = card === LAST ? undefined : (
    <div className="flex flex-col gap-1.5">
      {!story && !online && <p className="text-center text-sm text-ink-2" data-testid="offline-ashore">{COPY.offlineAshore}</p>}
      <Button block size="lg" loading={!story && online} disabled={!story} onClick={next}>
        {card === 0 ? COPY.unpack : card === 1 && !told ? COPY.more : COPY.next}
      </Button>
    </div>
  );

  return (
    <Screen tone="cove" title={card === 0 ? place.name : CARDS[card]} back={back} footer={footer}
      headerExtra={
        <div className="flex justify-center gap-2 pb-2" role="img" aria-label={`Card ${card + 1} of ${CARDS.length}`} data-testid="pager" data-card={card}>
          {CARDS.map((c, i) => <span key={c} className={cx('h-2 rounded-full transition-all duration-300', i === card ? 'w-6 bg-tone' : 'w-2 bg-line')} />)}
        </div>
      }>
      <div key={card} className={cx('pvy-rise pvy-cross flex min-h-[60vh] touch-pan-y flex-col gap-5 pb-4', reduced && 'pvy-still')} {...swipe}>
        {card === 0 && (
          <>
            <PlaceArt id="cove-edge" height={300} timeOfDay={v.sky.timeOfDay} tide={v.sky.tide} className="-mx-4 -mt-4">
              <div className="absolute inset-x-0 bottom-[52px] flex justify-center"><div className="pvy-arrive"><Boat crew={passengers(v)} named={otters.named} size={220} pose="cheer" still={reduced} /></div></div>
            </PlaceArt>
            <p className="text-center font-display text-2xl leading-snug font-semibold text-balance text-ink" data-testid="homecoming">
              {fill(pickLine(HOMECOMING_LINES, id), speaker, { place: place.inText })}
            </p>
          </>
        )}
        {card === 1 && (
          <>
            <PlaceArt id={v.destinationId} height={168} timeOfDay={v.sky.timeOfDay} tide={v.sky.tide} className="-mx-4 -mt-4">
              <div className="absolute inset-x-0 bottom-7 flex justify-center"><Boat crew={passengers(v)} named={otters.named} size={128} still={reduced} /></div>
            </PlaceArt>
            <StoryBeats voyage={v} otters={otters} upTo={shown} />
          </>
        )}
        {card === 2 && (found ? <DiscoveryCard voyage={v} otters={otters} /> : <div className="grid place-items-center py-16"><Spinner /></div>)}
        {card === 3 && <><SatchelArt width={220} className="mx-auto mt-2 -mb-2" /><LootList voyage={v} lively /></>}
        {card === LAST && story && me && (found
          ? <ReplyChooser found={found} blank={blankFor(story, me.id)} note={note} otter={otters.named(me.id)} duo={crewIds(v).length > 1} busy={busy} onSend={(r, l) => void send(r, l)} onLater={onLater} />
          : <div className="grid place-items-center py-16"><Spinner /></div>)}
      </div>
    </Screen>
  );
}
