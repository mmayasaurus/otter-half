// The session while it glows: one card, whose turn it is, two hearts, and as little else as possible (spec section 3.3).
// Everything shared lives in the session document, so the partner's phone follows by itself; this screen keeps only the
// finger's position and the three-second stamp to itself.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ArrowLeft, Hand, Sunrise, Type, Wind } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Variants } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { now, setPresence, usePresence } from '@/core/sdk';
import { Avatar, Button, Card, IconButton, Menu, Screen, Skeleton, confirmDialog, toast } from '@/core/ui';
import type { MenuItem } from '@/core/ui';
import { sendWave } from '@/kits/us-common-kit';
import { DealNotice, PromptCard, renderText, useDeal } from '@/kits/us-prompt-kit';
import type { DealtCard, SessionOptions } from '@/kits/us-prompt-kit';
import { COPY, fill } from './copy';
import { FinishSheet } from './FinishSheet';
import { ArcStrip } from './parts/ArcStrip';
import { FlameRow, flameWords } from './parts/FlameRow';
import { HeartRow } from './parts/HeartRow';
import { HouseRules } from './parts/HouseRules';
import { Lantern } from './parts/Lantern';
import { ReadAloud } from './parts/ReadAloud';
import { clampCursor, cursorPatch, isDuo, nextFlame, refOf, snapOf, stampFor, togetherByPhones, unreached, withStamp } from './session';
import type { SessionDoc } from './session';
import {
  closeTalk, endEmpty, finishSession, moveCursor, openTalk, passFlame, plannedCount, recordTalked, report, sessionRef, stampCard, useIntroSeen,
  usePrefs, wrapUp,
} from './store';
import { TalkOverlay } from './TalkOverlay';
import { useCouple } from './useCouple';
import { useSaveForLater } from './useSaveForLater';
import { useSwipe } from './useSwipe';
import { useWakeLock } from './useWakeLock';

const STAMP_MS = 3000;
const TAKEOVER_MS = 8000;

const SLIDE: Variants = {
  from: (way: number) => (way === 0 ? { y: 48, opacity: 0 } : { x: `${way * 60}%`, opacity: 0 }),
  here: { x: 0, y: 0, opacity: 1, transition: { duration: 0.18, ease: 'easeOut' } },
  gone: (way: number) => ({ x: `${way * -60}%`, opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } }),
};
const FADE: Variants = {
  from: { opacity: 0 },
  here: { opacity: 1, transition: { duration: 0.15 } },
  gone: { opacity: 0, transition: { duration: 0.075 } },
};

/** The host deals. If the host's phone vanished before it could, the other phone does it after a while. */
function useSessionDeal(s: SessionDoc, me: string) {
  const [takeover, setTakeover] = useState(false);
  const mayDeal = s.host === me || takeover;
  const options: SessionOptions = {
    seed: s.sid, packs: s.opts.packs, maxDepth: 4, minutes: s.opts.minutes, dive: s.opts.dive, setting: s.opts.setting,
    forms: s.opts.forms, mix: { custom: true },
  };
  const deal = useDeal(refOf(s), mayDeal ? options : null);
  const alone = deal.status === 'idle' && !mayDeal;
  useEffect(() => {
    if (!alone) return undefined;
    const timer = setTimeout(() => setTakeover(true), TAKEOVER_MS);
    return () => clearTimeout(timer);
  }, [alone]);
  const empty = deal.status === 'empty';
  useEffect(() => {
    if (empty) endEmpty(s.sid);
  }, [empty, s.sid]);
  return deal;
}

export function Player({ s }: { s: SessionDoc }): ReactElement {
  const { me, partner } = useCouple();
  const [prefs, setPrefs] = usePrefs();
  const [introSeen, setIntroSeen] = useIntroSeen();
  const deal = useSessionDeal(s, me.id);
  const presence = usePresence();
  const partnerHere = presence.online && presence.state.usDecks === s.sid;
  useWakeLock(prefs.keepAwake);
  useEffect(() => {
    setPresence({ usDecks: s.sid });
    return () => setPresence({ usDecks: null });
  }, [s.sid]);

  const count = deal.cards.length;
  const i = clampCursor(s.at, count);
  const card = deal.cards[i];
  const where = `${clampCursor(s.at, count || plannedCount(s)) + 1} of ${count || plannedCount(s)}`;
  const saveItems = useSaveForLater(card?.prompt ?? null);

  const wave = async (): Promise<void> => {
    if (!partner) return;
    const result = await sendWave('wave', sessionRef(s));
    const said = { sent: COPY.waveSent, 'held-for-quiet-hours': COPY.waveQuiet, 'cap-reached': COPY.waveCap, 'too-soon': COPY.waveSoon, 'no-partner': COPY.wentWrong };
    toast(fill(said[result], { name: partner.name }));
  };
  const menu: (MenuItem | 'divider' | false)[] = card ? [
    ...saveItems,
    deal.cards.some((c) => c.index > i && c.prompt.depth >= 3) && {
      label: 'Come up for air', icon: Wind, onSelect: () => {
        deal.surfaceFrom(i);
        toast(COPY.surfaced);
      },
    },
    count - 1 - i >= 2 && { label: 'Wrap up here', icon: Sunrise, onSelect: () => wrapUp(s.sid, count) },
    partner !== null && !partnerHere && {
      label: `Wave ${partner.name} over`, icon: Hand, onSelect: () => void wave().catch((e: unknown) => {
        report('waving')(e);
        toast(COPY.wentWrong, { tone: 'warn' });
      }),
    },
    { label: 'Text size', icon: Type, hint: prefs.textSize === 'table' ? 'Table' : 'In hand', onSelect: () => setPrefs({ textSize: prefs.textSize === 'table' ? 'full' : 'table' }) },
  ] : [];

  const frame = {
    title: s.deckTitle,
    subtitle: where,
    actions: (
      <>
        {partner && partnerHere && <span className="mr-1 inline-flex items-center gap-1.5 text-sm font-bold text-ink-2"><Avatar member={partner} size={32} presence="online" decorative /><span className="sr-only">{partner.name} is </span>here too</span>}
        {menu.length > 0 && <Menu label="More" items={menu} />}
      </>
    ),
  };

  if (!card) {
    return (
      <Screen {...frame}>
        <div className="flex flex-col gap-5 pt-6">
          {deal.offline ? <DealNotice deal={deal} /> : (
            <>
              <Card padded="lg" aria-hidden="true"><div className="flex min-h-44 flex-col gap-3"><Skeleton className="h-8 w-28" /><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-3/4" /></div></Card>
              <p className="text-center text-base text-ink-2" role="status">{COPY.lighting}</p>
            </>
          )}
        </div>
      </Screen>
    );
  }
  if (!introSeen) return <Screen {...frame}><HouseRules onGotIt={() => setIntroSeen(true)} /></Screen>;
  return <Table s={s} deal={deal} card={card} i={i} count={count} frame={frame} prefs={prefs} />;
}

function Table({ s, deal, card, i, count, frame, prefs }: {
  s: SessionDoc; deal: ReturnType<typeof useDeal>; card: DealtCard; i: number; count: number;
  frame: Omit<Parameters<typeof Screen>[0], 'children' | 'footer'>; prefs: ReturnType<typeof usePrefs>[0];
}): ReactElement {
  const couple = useCouple();
  const { me, partner, partnerName } = couple;
  const still = useReducedMotion();
  const [blowing, setBlowing] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const last = i === count - 1;
  const words = flameWords(s, i, couple);
  const sid = s.sid;

  // This phone has shown the card for a moment: say so, once.
  const { id, text, depth, pack } = card.prompt;
  const missing = stampFor(s, i, snapOf({ id, text, depth, pack }, card.source, me.id, 0)) !== null;
  useEffect(() => {
    if (!missing) return undefined;
    const timer = setTimeout(() => stampCard(sid, i, snapOf({ id, text, depth, pack }, card.source, me.id, now()), count), STAMP_MS);
    return () => clearTimeout(timer);
  }, [missing, sid, i, id, text, depth, pack, card.source, me.id, count]);

  // Turning to another card, on whichever phone it was tapped.
  const [way, setWay] = useState({ i, dir: 0 });
  if (way.i !== i) {
    setWay({ i, dir: i > way.i ? 1 : -1 });
    setBlowing(false);                                         // the other phone turned back: nobody is finishing now
  }
  const seen = useRef(i);
  useEffect(() => {
    if (seen.current === i) return;
    seen.current = i;
    sfx.play('slide');
    haptics.light();
    body.current?.scrollTo({ top: 0 });
  }, [i]);

  // Read out once per card; the kit announces swaps itself.
  const [said, setSaid] = useState('');
  const spoken = `Card ${i + 1} of ${count}. ${card.veiled ? '' : `${renderText(text, { me: me.name, partner: partnerName })} `}${words.first} answers first.`;
  const latest = useRef(spoken);
  useEffect(() => {
    latest.current = spoken;
  });
  useEffect(() => setSaid(latest.current), [i]);

  const goTo = (to: number): void => {
    const patch = cursorPatch(i, to, count);
    if (!patch) return;
    if (to > i) recordTalked(card.prompt, card.source);
    moveCursor(sid, patch);
  };
  const finish = (together: boolean): void => {
    const snap = snapOf(card.prompt, card.source, me.id, now());
    if (stampFor(s, i, snap)) stampCard(sid, i, snap, count);
    recordTalked(card.prompt, card.source);
    const landed = withStamp(s, i, snap);
    finishSession(sid, { together, count, unreachedIds: unreached(landed, count).flatMap((k) => deal.cards[k]?.prompt.id ?? []) });
  };
  const blowOut = (): void => {
    if (!partner) return finish(false);
    const landed = withStamp(s, i, snapOf(card.prompt, card.source, me.id, now()));
    if (togetherByPhones(landed, count, me.id, partner.id)) return finish(true);
    setBlowing(true);
  };
  const next = last ? undefined : () => goTo(i + 1);
  const back = i === 0 ? undefined : () => goTo(i - 1);
  const swipe = useSwipe({ onNext: next, onBack: back, still });
  const pass = useCallback((from: 0 | 1 | 2) => passFlame(sid, i, nextFlame(from)), [sid, i]);
  const swapped = (): void => {
    const result = deal.swap(i);
    if (result === 'none-left') toast(COPY.noneLeft);
    if (result === 'held') toast(COPY.held);
  };
  const retire = async (): Promise<void> => {
    if (await confirmDialog({ title: COPY.retireAsk, body: COPY.retireBody, confirmLabel: 'Never again', cancelLabel: 'Keep it' })) deal.retire(i);
  };
  const talking = s.talk?.i === i ? s.talk : null;

  return (
    <Screen {...frame} bodyRef={body} bodyClassName="overflow-x-clip" footer={(
      <div className="flex items-center gap-2">
        {back && <IconButton label="Back one card" icon={ArrowLeft} variant="soft" size="lg" onClick={back} />}
        <Button variant="secondary" size="lg" className="min-w-0 flex-auto px-3" icon={<Lantern size={16} lit={false} />} onClick={() => openTalk(sid, i)}>{"We're talking"}</Button>
        <Button size="lg" className="min-w-0 flex-auto px-3" onClick={last ? blowOut : next}>{last ? 'Blow out the lantern' : 'Next card'}</Button>
      </div>
    )}>
      <div className="flex min-h-full flex-col gap-4">
        <ArcStrip cards={deal.cards} at={i} />
        <motion.div className="dk-swipe" style={{ x: swipe.x }} {...swipe.handlers}>
          <AnimatePresence mode="wait" custom={way.dir}>
            <motion.div key={i} custom={way.dir} variants={still ? FADE : SLIDE} initial="from" animate="here" exit="gone" className="flex flex-col gap-4">
              <PromptCard prompt={card} size={prefs.textSize} showWhy="toggle" onSwap={swapped} onRetire={() => void retire()} onUnveil={() => deal.unveil(i)} />
              {!card.veiled && <ReadAloud prompt={card.prompt} />}
            </motion.div>
          </AnimatePresence>
        </motion.div>
        <div className="mt-auto flex flex-col gap-3">
          <FlameRow s={s} i={i} hints={prefs.listenHints} onPass={pass} />
          {!card.veiled && <HeartRow prompt={card.prompt} sid={sid} shared={partner !== null && !isDuo(s, partner.id)} />}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
      {partner && <FinishSheet open={blowing} me={me} partner={partner} quiet={s.quiet} onClose={() => setBlowing(false)} onFinish={finish} />}
      {talking && <TalkOverlay text={card.veiled ? '' : text} seed={sid} i={i} since={talking.since} flame={s} onBack={() => closeTalk(sid, talking.since)} />}
    </Screen>
  );
}
