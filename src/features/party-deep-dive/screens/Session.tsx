// One dive, from the depth pick to the surface. What is on screen comes from viewOf; this file acts on it.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { LifeBuoy, LogOut, Settings2 } from 'lucide-react';
import { sfx, useReducedMotion } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { ConflictError, OfflineError } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { AvatarPair, Button, confirmDialog, EmptyState, Menu, Screen, Skeleton, toast } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import { leaveTo, PartyError, useModuleSessions, useSealedStep } from '@/kits/party-play-kit';
import { partySfx, PromptCard, SealedBubble, SessionShell, StageLabelsProvider, TalkingOverlay, WaitingPanel } from '@/kits/party-stage-kit';
import type { PartnerState } from '@/kits/party-stage-kit';
import { DIVE_NOTES } from '../content/notes';
import {
  clearDraft, clearToDeal, clearWithdrawn, closeSummary, dealSlot, drift, forgetOrphan, interludeDone, markSeen, MODULE, pickDepth, sealAnswer, settleCap,
  settleDeeper, skipCard, surfaceNow, takeBack, tideStay, voteDeeper,
} from '../data';
import { anyDeck, isSurfacingId } from '../deck';
import { useDecks, useDive, useLive, useRoomy, useSlotCard } from '../hooks';
import type { CardView, Dive } from '../hooks';
import { isDrifted, DEALER_WAIT_MS, isQuiet, strandedSlots } from '../logic/plan';
import type { Cap, Entry, Plan, Slot } from '../logic/plan';
import { offerSlotOf, tideOpen, tideResult } from '../logic/view';
import type { View, WaitReason } from '../logic/view';
import { AnswerPad } from '../parts/AnswerPad';
import { ComfortSheet, usePrefs } from '../parts/ComfortSheet';
import { surfacingAnyDeck } from '../parts/decks';
import { DepthChoice } from '../parts/DepthChoice';
import { DepthScene } from '../parts/DepthScene';
import { Interlude, InterludeButtons } from '../parts/Interlude';
import { RevealView } from '../parts/RevealView';
import { finishDive, Summary } from '../parts/Summary';
import { TideResult, TideRow } from '../parts/TideRow';
import { CardIn, Water } from '../parts/Water';
import { DRIFTED, LABELS, SEALED, SKIPPED, SURFACING, SWAPPED, WAITING } from '../strings';
import { endVisit, noteSeal, noteUnseal } from '../visit';

export function Session({ sid }: { sid: string }) {
  const dive = useDive(sid);
  const nav = useNav();
  if (dive.status === 'missing') {
    return (
      <Screen title="Deep Dive" back={() => nav.go('/', { replace: true })}>
        <EmptyState icon="🫧" title="This dive has drifted off." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to Deep Dive</Button>} />
      </Screen>
    );
  }
  if (dive.status === 'loading' || !dive.plan || !dive.view || !dive.partner) {
    return (
      <Screen title="Deep Dive" back={() => nav.go('/', { replace: true })}>
        <div role="status" aria-label="Opening the dive" className="flex flex-col gap-4 pt-2"><Skeleton variant="card" height={220} /><Skeleton height={56} /></div>
      </Screen>
    );
  }
  return (
    <StageLabelsProvider value={LABELS}>
      <Table key={sid} dive={dive} plan={dive.plan} view={dive.view} partner={dive.partner} />
    </StageLabelsProvider>
  );
}

/** Something went sideways while writing. Being offline is not worth a word: the write is queued or tried again. */
function report(what: string) {
  return (err: unknown): void => {
    if (err instanceof OfflineError || err instanceof ConflictError) return;
    console.warn(`[party-deep-dive] ${what}`, err);
  };
}

const TRY_AGAIN_MS = 3000;
/** How often a deal steps back for a reveal that should be here any moment. Then it goes ahead: a dive never gets stuck. */
const STEP_BACKS = 3;

/** Runs a compare-and-set both phones agree on while it is due. A signal that drops for a moment only delays it. */
function useAgreed(due: boolean, what: string, run: () => Promise<void>): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!due) return undefined;
    let on = true;
    let t: ReturnType<typeof setTimeout> | undefined;
    const go = (): void => {
      latest.current().catch((err: unknown) => {
        report(what)(err);
        if (on) t = setTimeout(go, TRY_AGAIN_MS);
      });
    };
    go();
    return () => { on = false; clearTimeout(t); };
  }, [due, what]);
}

function Table({ dive, plan, view, partner }: { dive: Dive; plan: Plan; view: View; partner: Member }) {
  const nav = useNav();
  const still = useReducedMotion();
  const roomy = useRoomy();
  const decks = useDecks();
  const { canBank } = useModuleSessions(MODULE);
  const [prefs] = usePrefs();
  const [comfort, setComfort] = useState(false);
  const [busy, setBusy] = useState(false);
  const { sid, me, session } = dive;
  const together = session?.setting === 'together';
  const connect = plan.arc === 'connect';

  // The card I have just sealed stays in view until I move on or it pops.
  const [held, setHeld] = useState<number | null>(null);
  const holding = held !== null && dive.sealedMine.includes(held) && !dive.sealedTheirs.includes(held) && !isDrifted(plan, held, dive.mine[held], undefined);
  const slot = holding ? held : 'slot' in view ? view.slot : Math.max(0, ...dive.sealedMine);
  const at = plan.slots[slot];
  const live = useLive(sid, slot);
  const step = useSealedStep<Entry>(sid, slot);
  const card = useSlotCard(at?.cardId);
  const seal = step.seal;
  const markWatched = step.markWatched;
  const screenKey = holding ? `held.${slot}` : `${view.v}.${slot}`;

  useEffect(() => {
    const hide = (): void => { if (document.visibilityState === 'hidden') endVisit(); };
    document.addEventListener('visibilitychange', hide);
    return () => { document.removeEventListener('visibilitychange', hide); endVisit(); };
  }, []);

  // ---- agreements either phone may write down
  const { online } = dive;
  const { mine: myPick, theirs: theirPick } = dive.picks;
  useAgreed(online && plan.cap === null && myPick !== undefined && theirPick !== undefined, 'could not settle the depth',
    async () => { if (myPick && theirPick) await settleCap(sid, myPick.d, theirPick.d); });
  const bothDeeper = dive.tides.mine !== undefined && dive.tides.theirs !== undefined;
  useAgreed(online && bothDeeper && !plan.tide, 'could not go deeper', () => settleDeeper(sid));

  // ---- steps that need no one's attention
  const leave = useCallback(async (i: number) => {
    await Promise.all([markSeen(sid, i, me), markWatched()]);
  }, [sid, me, markWatched]);

  const effect = view.v === 'effect' ? `${view.do}.${view.slot}` : null;
  useEffect(() => {
    if (!effect) return;
    if (effect.startsWith('mark-seen')) leave(slot).catch(report('could not pass a drifted card'));
    else seal(null).catch(report('could not let a card pass'));
  }, [effect, leave, seal, slot]);

  // ---- dealing, one card at a time
  const wanted = view.v === 'dealing' ? view.slot : null;
  const dealer = session?.createdBy === me.id || !live.here;
  const latest = useRef({ decks, plan });
  latest.current = { decks, plan };
  const [again, setAgain] = useState(0);
  const steppedBack = useRef({ slot: -1, times: 0 });
  const deckReady = decks.deep.status === 'ready' && decks.surfacing.status === 'ready' && decks.wild.status === 'ready';
  useEffect(() => {
    if (wanted === null || !deckReady) return undefined;
    let on = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const later = (ms: number): void => { if (on) retry = setTimeout(() => setAgain((n) => n + 1), ms); };
    if (steppedBack.current.slot !== wanted) steppedBack.current = { slot: wanted, times: 0 };
    const deal = async (): Promise<void> => {
      if (steppedBack.current.times < STEP_BACKS && !await clearToDeal(sid, me)) {
        steppedBack.current.times++;
        later(1000);
        return;
      }
      if (on) await dealSlot(latest.current.decks, latest.current.plan, wanted);
    };
    const wait = setTimeout(() => {
      deal().catch((err: unknown) => {
        report('could not deal a card yet')(err);
        later(2000);
      });
    }, dealer ? 0 : DEALER_WAIT_MS);
    return () => { on = false; clearTimeout(wait); clearTimeout(retry); };
  }, [wanted, deckReady, dealer, again, sid, me]);

  // ---- cards that may no longer be shown
  const rests = card.status === 'ready' && card.card === null && at !== undefined && !at.drifted && !busy;
  const restingAnswer = rests && view.v === 'answer' && !holding;
  const restingReveal = rests && view.v === 'reveal';
  useEffect(() => {
    if (!restingAnswer && !restingReveal) return undefined;
    // A beat of patience: comfort settings from the other phone can arrive in two steps.
    const t = setTimeout(() => {
      if (restingReveal) leave(slot).catch(report('could not pass a resting card'));
      else drift(sid, slot).catch(report('could not let a resting card go'));
    }, 400);
    return () => clearTimeout(t);
  }, [restingAnswer, restingReveal, sid, slot, leave]);

  // My words were for a card that was swapped away in the same moment: they stay mine.
  const mineC = dive.mine[slot]?.c;
  const mismatch = view.v === 'drifted' && at !== undefined && !at.drifted && mineC !== undefined;
  useEffect(() => { if (mismatch) drift(sid, slot).catch(report('could not let a card go')); }, [mismatch, sid, slot]);
  // The same, noticed before the partner spends any words on the new card.
  const stranded = strandedSlots(plan, dive.mine).join(' ');
  useEffect(() => {
    if (stranded) for (const i of stranded.split(' ')) drift(sid, Number(i)).catch(report('could not let a card go'));
  }, [stranded, sid]);

  // The partner let go of the card I was reading: another one slides in.
  const reading = useRef<{ slot: number; id: string } | null>(null);
  const ownSwap = useRef(false);
  const answering = view.v === 'answer' && !holding ? at?.cardId : undefined;
  useEffect(() => {
    const before = reading.current;
    reading.current = answering ? { slot, id: answering } : null;
    if (!before || !answering || before.slot !== slot || before.id === answering) return;
    if (ownSwap.current) { ownSwap.current = false; return; }
    toast(SWAPPED);
    void clearDraft(sid, slot, me);
  }, [answering, slot, sid, me]);

  // ---- how the one offer ended: once, wherever I am when it is settled
  const offer = offerSlotOf(plan);
  const passed = offer !== null && plan.seen?.[me.id]?.[offer] === true;
  const [toldAt, setToldAt] = useState<string | null>(() => (plan.tide && passed ? 'before' : null));
  const onOffer = (view.v === 'reveal' || view.v === 'drifted') && !holding && view.slot === offer;
  const settled = plan.tide !== undefined;
  useEffect(() => {
    if (settled && toldAt === null && (onOffer || passed) && view.v !== 'effect') setToldAt(screenKey);
  }, [settled, toldAt, onOffer, passed, view.v, screenKey]);
  const result = tideResult(plan);
  const told = result && toldAt === screenKey && view.v !== 'summary' ? <TideResult text={result} deeper={plan.tide === 'deeper'} /> : null;
  const offered = onOffer && tideOpen(plan, slot);
  const tideRow = offered && plan.cap !== null
    ? <TideRow cap={plan.cap} voted={dive.tides.mine !== undefined} onDeeper={() => void voteDeeper(sid, me)} onStay={() => void tideStay(sid)} /> : null;

  // ---- what the buttons do
  const act = async (what: string, job: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } catch (err) {
      report(what)(err);
      if (!(err instanceof OfflineError)) toast("That didn't take. Try once more.");
    } finally {
      setBusy(false);
    }
  };

  const answer = (text: string | null): void => void act('could not seal', async () => {
    if (text === null) partySfx.seal();
    const theyWereIn = dive.sealedTheirs.includes(slot);
    setHeld(theyWereIn ? null : slot);
    if (!session?.launch) noteSeal(sid, { quiet: isQuiet(plan), paired: theyWereIn, heardAt: live.heardAt });
    await sealAnswer(plan, slot, me, seal, text);
  });

  const skip = (): void => void act('could not skip', async () => {
    ownSwap.current = true;
    const how = await skipCard(decks, plan, slot, me, seal, online && !dive.sealedMine.includes(slot) && !dive.sealedTheirs.includes(slot));
    if (how === 'drifted') ownSwap.current = false;
    toast(SKIPPED);
  });

  const undo = (): void => void act('could not take it back', async () => {
    try {
      await takeBack(plan, slot, me, step.unseal);
      noteUnseal(sid);
    } catch (err) {
      // They got there first: the reveal is already on its way.
      if (!(err instanceof PartyError && err.code === 'too-late')) throw err;
    }
    setHeld(null);
  });

  const last = slot === plan.length - 1;
  const next = (): void => void act('could not move on', async () => {
    if (offered && dive.tides.mine === undefined) void tideStay(sid);
    if (view.v === 'drifted') void forgetOrphan(sid, slot, me);
    if (connect && last) {
      const done = await finishDive(dive, plan, { hearts: 0, stories: 0 });
      await leave(slot);
      closeSummary(sid, me, [me.id, partner.id]).catch(report('could not tidy up'));
      if (done.returnTo) leaveTo(done.returnTo);
      else nav.go('/', { replace: true });
      return;
    }
    await leave(slot);
  });

  const callOff = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Call this dive off?', body: 'Its cards and your sealed answers go back to the sea.', confirmLabel: 'Call it off' })) return;
    try {
      await dive.withdraw();
      await clearWithdrawn(plan, me);
      nav.go('/', { replace: true });
    } catch (err) {
      report('could not call it off')(err);
      toast(online ? `${partner.name} has already joined this one.` : 'Calling it off needs a signal.');
    }
  };

  const exit = (): void => { if (session?.launch) leaveTo(session.launch.returnTo); else nav.go('/', { replace: true }); };
  const openSlots = plan.length > dive.sealedMine.length;
  const menu = (
    <Menu label="Dive options" items={[
      !connect && !plan.surfaceNow && view.v !== 'pick' && openSlots && { label: 'Surface now', icon: LifeBuoy, onSelect: () => { void surfaceNow(sid); setHeld(null); } },
      session?.createdBy === me.id && !session.launch && dive.sealedTheirs.length === 0 && { label: 'Call it off', icon: LogOut, onSelect: () => void callOff() },
      { label: 'Comfort settings', icon: Settings2, onSelect: () => setComfort(true) },
    ]} />
  );
  const partnerState: PartnerState = !live.here ? 'away' : live.typing ? 'thinking' : dive.sealedTheirs.includes(slot) ? 'sealed' : 'here';

  // ---- the screen
  let body: ReactNode;
  let footer: ReactNode;
  const onwards = !last ? 'Next card' : connect ? 'Back to your evening' : 'Come up for air';
  // The offer sits right above "Next card": moving on means staying, so nobody moves on without having seen it.
  const goOn = <div className="flex flex-col gap-3">{tideRow}<Button size="lg" block disabled={busy} onClick={next}>{onwards}</Button></div>;
  const closing = at?.kind === 'surfacing';

  if (view.v === 'summary') {
    const done = async (to: string): Promise<void> => {
      closeSummary(sid, me, [me.id, partner.id]).catch(report('could not tidy up'));
      if (session?.launch) leaveTo(session.launch.returnTo);
      else nav.go(to, { replace: true });
    };
    body = <Summary dive={dive} plan={plan} onDone={() => void done('/')} onAnother={session?.launch || plan.length === 2 || !canBank ? undefined : () => void done(`/new/${plan.length}`)} />;
  } else if (view.v === 'pick') {
    body = <PickView sid={sid} me={me} length={plan.length} />;
  } else if (holding && at) {
    body = (
      <Water depth={at.depth} closing={closing}>
        <SlotCard sid={sid} i={slot} plan={plan} slot={at} card={card} onRetired={undefined} />
        <SealedNote still={still} />
      </Water>
    );
    footer = (
      <div className="flex gap-2">
        {view.v === 'waiting' ? null : <Button size="lg" className="flex-1" onClick={() => setHeld(null)}>{'slot' in view && plan.slots[view.slot]?.kind === 'surfacing' ? 'Last card' : 'Next card'}</Button>}
        <Button variant={view.v === 'waiting' ? 'secondary' : 'ghost'} size="lg" className={view.v === 'waiting' ? 'flex-1' : undefined} disabled={busy || !online} onClick={undo}>Take it back</Button>
      </div>
    );
    if (view.v === 'waiting') body = <>{body}<Waiting why={view.why} canBank={canBank} /></>;
  } else if (view.v === 'waiting') {
    body = (
      <>
        <div className="flex justify-center py-3"><SealedBubble state="mine" size="lg" count={dive.sealedMine.filter((i) => !dive.sealedTheirs.includes(i)).length} label="Your sealed bubbles" /></div>
        <Waiting why={view.why} canBank={canBank} />
      </>
    );
  } else if (view.v === 'reveal' && at && !restingReveal) {
    body = (
      <Water depth={at.depth} closing={closing}>
        <RevealView key={screenKey} sid={sid} i={slot} slot={at} card={card} me={me} partner={partner} sealedAt={dive.sealedAt(slot)} online={online}
          onTalking={() => live.setTalking(true)} onRetired={() => void act('could not move on', () => leave(slot))} />
      </Water>
    );
    footer = goOn;
  } else if (view.v === 'drifted') {
    body = <EmptyState icon="🫧" title={DRIFTED} />;
    footer = goOn;
  } else if (view.v === 'interlude' && at?.inter) {
    const done = (): void => void interludeDone(sid, slot, together ? [me.id, partner.id] : [me.id]);
    body = <Water depth={2}><CardIn id={at.inter.cardId}><Interlude cardId={at.inter.cardId} onDone={done} /></CardIn></Water>;
    footer = <InterludeButtons onDone={done} />;
  } else if (view.v === 'answer' && at && !restingAnswer) {
    body = (
      <Water depth={at.depth} closing={closing}>
        {closing && plan.surfaceNow ? <QuietLine text={SURFACING} /> : null}
        <SlotCard sid={sid} i={slot} plan={plan} slot={at} card={card} onRetired={skip} />
        {dive.sealedTheirs.includes(slot) ? <SealedBubbleLine partner={partner} /> : null}
      </Water>
    );
    footer = card.card ? (
      <AnswerPad key={`${slot}.${at.cardId}`} sid={sid} slot={slot} cardId={at.cardId} me={me} together={together} busy={busy}
        onTyping={live.touch} onSeal={answer} onSkip={skip} />
    ) : undefined;
  } else {
    body = <div role="status" aria-label="Finding a card"><Water depth={at?.depth ?? 1}><PromptCard text="" /></Water></div>;
  }

  if (decks.deep.status === 'error') {
    body = <EmptyState icon="🌿" title="The deck got tangled in kelp. Try again." action={<Button onClick={decks.deep.retry}>Try again</Button>} />;
    footer = undefined;
  }

  // Very large letters: buttons that stay put would leave no room for the card, so they follow it instead.
  if (!roomy && footer) {
    body = <>{body}{footer}</>;
    footer = undefined;
  }

  return (
    <>
      <SessionShell title="Deep Dive" step={view.v === 'summary' || view.v === 'pick' ? undefined : slot} steps={view.v === 'summary' || view.v === 'pick' ? undefined : plan.length}
        me={me} partner={partner} partnerState={partnerState} onExit={exit} menu={menu} footer={footer}>
        <div data-view={holding ? 'held' : view.v} data-slot={slot} className="contents">
          {live.talking && !prefs.dimOnTalk ? (
            <section role="status" className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
              <AvatarPair size={40} />
              <p className="flex-1 font-semibold leading-snug">Tap when you're back</p>
              <Button size="sm" variant="secondary" onClick={() => live.setTalking(false)}>We're back</Button>
            </section>
          ) : null}
          {told}
          {body}
        </div>
      </SessionShell>
      {live.talking && prefs.dimOnTalk ? <TalkingOverlay onResume={() => live.setTalking(false)} /> : null}
      <ComfortSheet open={comfort} onClose={() => setComfort(false)} />
    </>
  );
}

const QuietLine = ({ text }: { text: string }) => <p role="status" className="text-center font-display text-lg font-semibold">{text}</p>;

function SealedBubbleLine({ partner }: { partner: Member }) {
  return (
    <div className="flex items-center justify-center gap-3">
      <SealedBubble state="theirs" who={partner} size="sm" />
      <p className="text-[0.9375rem] font-semibold leading-snug">{partner.name} has answered. Yours pops it.</p>
    </div>
  );
}

function SealedNote({ still }: { still: boolean }) {
  return (
    <motion.div role="status" className="flex flex-col items-center gap-2 pb-1 text-center"
      initial={still ? { opacity: 0 } : { opacity: 0, y: 120, scale: 1.5 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={still ? { duration: 0.15 } : { type: 'spring', stiffness: 90, damping: 14 }}>
      <SealedBubble state="mine" size="lg" />
      <p className="font-semibold leading-snug">{SEALED}</p>
    </motion.div>
  );
}

function SlotCard({ sid, i, plan, slot, card, onRetired }: { sid: string; i: number; plan: Plan; slot: Slot; card: CardView; onRetired: (() => void) | undefined }) {
  const bottle = slot.src === 'custom' || slot.authorId !== undefined;
  const deck = isSurfacingId(slot.cardId) ? surfacingAnyDeck : anyDeck;
  const closing = slot.kind === 'surfacing';
  return (
    <CardIn id={`${i}.${slot.cardId}`} closing={closing} bottle={bottle}>
      <PromptCard size="lg" text={card.card?.text ?? ''} depth={slot.depth}
        eyebrow={bottle ? 'A bottle washed up' : closing ? 'The closing card' : `Card ${i + 1} of ${plan.length}`}
        note={slot.depth === 4 ? rng(`${sid}:${i}`).pick(DIVE_NOTES) : undefined}
        actions={card.card ? <CardMenu deck={deck} cardId={slot.cardId} onRetired={onRetired} /> : undefined} />
    </CardIn>
  );
}

function Waiting({ why, canBank }: { why: WaitReason; canBank: boolean }) {
  const nav = useNav();
  return (
    <WaitingPanel headline={WAITING[why]} actions={[
      { label: 'Ponder a few cards', onPress: () => nav.go('/ponder') },
      { label: 'Write a bottle', onPress: () => nav.go('/bottles') },
      ...(canBank ? [{ label: 'Start another dive', onPress: () => nav.go('/new') }] : []),
      { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') },
    ]} />
  );
}

function PickView({ sid, me, length }: { sid: string; me: Member; length: Plan['length'] }) {
  const [lastPick, setLastPick] = useMySetting<Cap | null>('party-deep-dive.lastPick', null);
  const [chosen, setChosen] = useState<Cap | null>(null);
  const [busy, setBusy] = useState(false);
  const value = chosen ?? (length === 2 && lastPick === 4 ? 3 : lastPick);
  const go = async (): Promise<void> => {
    if (value === null || busy) return;
    setBusy(true);
    sfx.play('splash');
    try {
      await pickDepth(sid, me, value);
      await setLastPick(value);
    } catch (err) {
      report('could not keep the pick')(err);
      toast("That didn't take. Try once more.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-4">
      <DepthScene caption={null} />
      <p className="text-center font-display text-xl font-semibold">A {length}-card dive</p>
      <DepthChoice value={value} onChange={setChosen} length={length} />
      <Button size="lg" block disabled={value === null} loading={busy} onClick={() => void go()}>Dive in</Button>
    </div>
  );
}
