// One round at /s/:id. Which view shows is worked out from the data; this screen only remembers what is open.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { haptics } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { useConnection, usePresence } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton, toast } from '@/core/ui';
import { useDeck } from '@/kits/party-deck-kit';
import { PartyError, notifyPartner, useModuleSessions, usePartnerState } from '@/kits/party-play-kit';
import { SealedBubble, SessionShell, WaitingPanel } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { clearDrafts, ensureCoral, keepDiscoveries, noteMine, quietly, saveDrafts } from '../commit';
import { deckOf } from '../decks';
import { holdView, nextView, pickSurprise } from '../rules';
import type { View } from '../rules';
import { MODULE_ID } from '../types';
import type { KyDraft } from '../types';
import { noteWatched } from '../useReef';
import { useQuietAside, useRound, useSeals } from '../useRound';
import type { RoundData } from '../useRound';
import { useStart } from '../useStart';
import type { StartResult } from '../useStart';
import type { KyMode } from '../types';
import { AnswerView, ReviewView, titleOf } from './AnswerFlow';
import { FollowUpView, RevealView } from './RevealFlow';
import { SummaryView } from './Summary';

const same = (a: View | null, b: View): boolean => a?.kind === b.kind && (!('step' in b) || (a as { step?: number }).step === b.step);
const GONE: Who = { id: 'nobody', name: 'Your otter', color: '#8aa0ad' };

function Plain({ title, icon, body, action }: { title: string; icon: string; body: string; action: JSX.Element }): JSX.Element {
  return <Screen title="Know Your Otter"><EmptyState icon={icon} title={title} body={body} action={action} /></Screen>;
}

export function RoundScreen({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const round = useRound(id);
  const deck = useDeck(deckOf(round.family));
  useQuietAside(round);
  const lobby = <Button onClick={() => nav.go('/', { replace: true })}>Back to the lobby</Button>;
  if (round.status === 'missing') {
    return <Plain icon="🌊" title="That round has drifted off." body="It may have been put back, or it is simply too long ago." action={lobby} />;
  }
  if (round.status === 'error') {
    return <Plain icon="🃏" title="The question deck didn't open." body="Try again, or come back in a moment." action={<Button onClick={deck.retry}>Try again</Button>} />;
  }
  if (round.status === 'loading' || !round.session) {
    return (
      <Screen title="Know Your Otter">
        <div className="flex flex-col gap-4" aria-busy="true"><Skeleton height={150} /><Skeleton height={56} /><Skeleton height={56} /><Skeleton height={56} /></div>
      </Screen>
    );
  }
  return <Playing key={id} round={round} />;
}

function Playing({ round }: { round: RoundData }): JSX.Element {
  const nav = useNav();
  const { id, view: state, live, family, session, pair, revealed } = round;
  const partner: Who = round.partner ?? GONE;
  const seals = useSeals(id);
  const deck = useDeck(deckOf(family));
  const { online } = useConnection();
  const where = usePresence();
  const [held, setHeld] = useState<View | null>(null);
  /** I sealed last: the reveal opens by itself the moment the bubbles do. */
  const [eager, setEager] = useState(false);
  /** Something popped while this screen was open, so the ending gets its follow-up and its stars. */
  const [popped, setPopped] = useState(false);
  /** Live pace: my seal completed this question, and it is on its way open. */
  const [opensNext, setOpensNext] = useState<number | null>(null);
  const redoing = useRef(false);
  const [asked, setAsked] = useState(false);
  const steps = session!.steps;

  let view = holdView(held, state);
  if (view.kind === 'sealed' && eager) view = nextView(state);
  if (opensNext !== null && online && live.includes(opensNext) && !state.revealed.has(opensNext)) view = { kind: 'sealed' };
  if (redoing.current && held) view = held;
  useEffect(() => { if (!same(held, view)) setHeld(view); }, [held, view]);
  const advance = useCallback(() => setHeld(null), []);
  const exit = nav.back;
  const latest = useRef(round);
  latest.current = round;

  // ---- Bookkeeping, all of it silent --------------------------------------------------------------------------

  const { markWatched } = round;
  const watch = useCallback((done: number[]) => {
    const { view: v, session: s, pair: p } = latest.current;
    // Steps out of play have nothing to show: they count as seen as soon as anything is.
    const rest = s!.revealedSteps.filter((i) => !v.live.includes(i));
    const all = [...new Set([...v.watched, ...done, ...rest])].sort((x, y) => x - y);
    quietly(noteMine(id, p.me, { watched: all }));
    quietly(markWatched(all));
  }, [id, markWatched]);

  const showing = view.kind === 'reveal' || view.kind === 'summary';
  const revealedKey = revealed.join();
  useEffect(() => {
    if (!showing || !revealedKey) return;
    const r = latest.current;
    quietly(ensureCoral(r.session!, r.pair, r.outcome.steps, r).then(() => keepDiscoveries(r.session!, r.pair, r.outcome.steps, r)));
  }, [showing, revealedKey]);

  // A question both partners skipped has no beat; its card comes round once more.
  const blank = revealed.filter((i) => !state.watched.has(i) && (round.outcome.steps.find((o) => o.step === i)?.results.length ?? 0) === 0).join();
  const { skip } = deck;
  useEffect(() => {
    if (!blank) return;
    const list = blank.split(',').map(Number);
    watch(list);
    for (const i of list) quietly(skip(steps[i]!.cardId));
  }, [blank, watch, skip, steps]);

  // The kit still counts steps out of play as unseen once a round is over.
  const leftover = view.kind === 'summary' && session!.revealedSteps.some((i) => !(session!.watched[pair.me] ?? []).includes(i));
  useEffect(() => { if (leftover) watch([]); }, [leftover, watch]);

  // A question set aside after I sealed it goes back in as a skip, as long as nobody has opened anything.
  const redo = online ? steps.findIndex((_, i) => !live.includes(i) && !state.revealed.has(i) && Boolean(round.entry(pair.me, i)?.answer) && (state.perStep ? seals[i]!.canUnseal : !round.partnerTouched)) : -1;
  const redoNow = useCallback(async (i: number) => {
    if (redoing.current) return;
    redoing.current = true;
    try {
      await seals[i]!.unseal();
      await seals[i]!.seal(null);
    } finally { redoing.current = false; }
  }, [seals]);
  const redoRef = useRef(redoNow);
  redoRef.current = redoNow;
  useEffect(() => { if (redo >= 0) quietly(redoRef.current(redo)); }, [redo]);

  // ---- Sealing -------------------------------------------------------------------------------------------------

  /** Once per round, after my last seal. Moonpath already has both phones in one place. */
  const tell = useCallback(() => {
    const { session: s, partnerDone } = latest.current;
    if (!s || s.launch) return;
    const inHere = where.online && where.at?.startsWith(link(MODULE_ID, `/s/${id}`));
    if (partnerDone) { if (!inHere) quietly(notifyPartner(s, 'reveal', 'Bubbles popped in Know Your Otter. Come and see what surfaced.')); }
    else if (s.pace === 'async') quietly(notifyPartner(s, 'waiting', 'A round of Know Your Otter is floating on the Sandbar.'));
  }, [id, where]);

  const sealOne = async (step: number, draft: KyDraft) => {
    try {
      const rest = steps.map((_, i) => i).filter((i) => !live.includes(i) && !state.sealedMine.has(i));
      const jobs = [seals[step]!.seal(draft.answer, draft.answer ? { prediction: draft.prediction, note: draft.note } : undefined), ...rest.map((i) => seals[i]!.seal(null))];
      await Promise.all(jobs);
      haptics.light();
      quietly(clearDrafts(id, pair.me, [step]));
      if (live.every((i) => i === step || state.sealedMine.has(i))) tell();
      setOpensNext(seals[step]!.partnerSealed ? step : null);
      advance();
    } catch (err) { console.warn(`[${MODULE_ID}] could not seal`, err); toast("That didn't seal. Try once more.", { tone: 'bad' }); }
  };
  const sealAll = async () => {
    try {
      const { drafts } = latest.current;
      setEager(round.partnerDone);
      await Promise.all(steps.map((_, i) => {
        const d = live.includes(i) ? drafts.get(i) : undefined;
        return seals[i]!.seal(d?.answer ?? null, d?.answer ? { prediction: d.prediction, note: d.note } : undefined);
      }));
      haptics.light();
      quietly(clearDrafts(id, pair.me, steps.map((_, i) => i)));
      tell();
      advance();
    } catch (err) { console.warn(`[${MODULE_ID}] could not seal`, err); toast("That didn't seal. Try once more.", { tone: 'bad' }); }
  };
  const [opening, setOpening] = useState(false);
  const change = async () => {
    setOpening(true);
    try {
      const mine = new Map(live.flatMap((i): [number, KyDraft][] => {
        const e = round.entry(pair.me, i);
        return e ? [[i, { answer: e.answer, ...(e.prediction ? { prediction: e.prediction } : {}), ...(e.note ? { note: e.note } : {}) }]] : [];
      }));
      await saveDrafts(id, pair.me, mine);
      for (let i = 0; i < steps.length; i++) await seals[i]!.unseal();
      setHeld({ kind: 'review' });
    } catch (err) {
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'too-late' ? 'Too late to change it: the bubbles are about to pop.' : code === 'offline' ? "You can change it when you're back online." : "That didn't open. Try once more.");
    } finally { setOpening(false); }
  };

  // ---- Every question out of play --------------------------------------------------------------------------------

  const empty = live.length === 0 && !round.mine?.settled && session!.status !== 'finished';
  if (empty) return <SetAside round={round} onClear={() => { void Promise.all(steps.map((_, i) => seals[i]!.seal(null))).catch(() => undefined); }} />;

  // ---- Views -------------------------------------------------------------------------------------------------------

  const ready = nextView(state).kind === 'reveal';
  switch (view.kind) {
    case 'answer':
      return (
        <AnswerView key={`answer.${view.step}`} round={round} step={view.step} partner={partner} onExit={exit}
          notice={state.perStep && ready ? advance : undefined} onKeep={advance} onSeal={(d) => { void sealOne((view as { step: number }).step, d); }} />
      );
    case 'review':
      return <ReviewView round={round} partner={partner} onExit={exit} onEdit={(step) => setHeld({ kind: 'answer', step })} onSeal={() => { void sealAll(); }} />;
    case 'reveal':
      return <RevealView key={`reveal.${view.step}`} round={round} step={view.step} partner={partner} onExit={exit} onWatched={(step) => { noteWatched(id); setPopped(true); setAsked(false); watch([step]); advance(); }} />;
    case 'sealed':
      return <SealedView round={round} partner={partner} ready={ready && !state.perStep} busy={opening} onExit={exit} onPop={advance} onChange={!round.partnerTouched && !state.perStep ? () => { void change(); } : undefined} />;
    case 'summary': {
      const surprise = popped && !asked
        ? pickSurprise({ outcomes: round.outcome.steps, me: pair.me, depth: (s) => round.card(s)?.depth ?? 1, mine: (s) => round.entry(pair.me, s)?.answer ?? null }) : null;
      return surprise ? <FollowUpView round={round} surprise={surprise} partner={partner} onExit={exit} onNext={() => setAsked(true)} />
        : <SummaryView round={round} partner={partner} fresh={popped} onExit={exit} />;
    }
  }
}

function SetAside({ round, onClear }: { round: RoundData; onClear: () => void }): JSX.Element {
  const nav = useNav();
  const { start, busy } = useStart();
  const { session, partnerTouched, withdraw, pair, view } = round;
  const [seed] = useState(() => ({ mode: session!.mode as KyMode, length: session!.config.length, live: session!.pace === 'live' }));
  const mine = session!.createdBy === pair.me;
  const done = useRef(false);
  const clear = useRef(onClear);
  clear.current = onClear;
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (mine && !partnerTouched) quietly(withdraw());
    else if (view.sealedMine.size < session!.steps.length) clear.current();
  }, [mine, partnerTouched, withdraw, view, session]);
  const fresh = async () => {
    const r: StartResult = await start(seed.mode, seed.length, seed.live);
    if (r && typeof r === 'object') nav.go(`/s/${r.id}`, { replace: true });
    else if (r) nav.go('/', { replace: true });
  };
  return <Plain icon="🫧" title="This round was set aside. Fresh one?" body="Plenty more questions in the sea." action={<Button loading={busy} onClick={() => { void fresh(); }}>Start a fresh round</Button>} />;
}

function SealedView({ round, partner, ready, busy, onExit, onPop, onChange }: {
  round: RoundData; partner: Who; ready: boolean; busy: boolean; onExit: () => void; onPop: () => void; onChange?: () => void;
}): JSX.Element {
  const nav = useNav();
  const { online } = useConnection();
  const { canBank } = useModuleSessions(MODULE_ID);
  const { state } = usePartnerState(round.id);
  const actions = useMemo(() => [
    ...(canBank && !round.session?.launch ? [{ label: 'Bank another round', onPress: () => nav.go('/') }] : []),
    { label: 'Write an "ask me this"', onPress: () => nav.go('/bottles'), hint: 'A question about you, for a later round' },
    { label: 'Visit the reef', onPress: () => nav.go('/reef') },
  ], [canBank, nav, round.session?.launch]);
  return (
    <SessionShell title={titleOf(round.family)} me={round.me} partner={partner} partnerState={state} onExit={onExit}
      footer={ready ? <Button size="lg" block onClick={onPop}>Pop it</Button> : undefined}>
      <div className="flex flex-col items-center gap-3 pt-4 text-center" aria-live="polite" data-sealed={ready ? 'ready' : 'floating'}>
        <span className={ready ? 'ky-wobble inline-flex' : 'inline-flex'}><SealedBubble state={ready ? 'both' : 'mine'} who={partner} size="lg" /></span>
        <h2 className="font-display text-[1.5rem] font-semibold">{ready ? 'Ready to pop.' : 'Sealed and floating.'}</h2>
        {!online ? <p className="text-ink-2">It'll pop the moment you're back online.</p> : null}
      </div>
      {ready ? null : <WaitingPanel headline="Meanwhile, if you like" actions={actions} />}
      {onChange && !ready ? <Button variant="ghost" block loading={busy} onClick={onChange}>Change my answers</Button> : null}
    </SessionShell>
  );
}
