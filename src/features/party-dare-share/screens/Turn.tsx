// One game, whatever its moment: choosing, holding a card, a bottle's signature, waiting, or the summary.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner, type Member } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, Menu, PartnerGate, Screen, Skeleton, toast } from '@/core/ui';
import { DeckCompleteCeremony } from '@/kits/party-deck-kit';
import { ChoiceRow, HostLine, PromptCard, SessionShell, WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import { newState, type Kind, type TurnEntry } from '../game';
import { RESTING_LINE, line as hostLine } from '../lines';
import { useTableState } from '../live';
import { spareTwin } from '../launch';
import { actions, useRow, useRows } from '../matchApi';
import { PLAIN, memory } from '../memory';
import type { Extra, Row } from '../model';
import { useFaces, type Shown } from '../parts/cards';
import { Boat } from '../parts/Boat';
import { ComfortSheet, FiltersSheet, TonightChips, filterLine, useFilters } from '../parts/controls';
import { Review } from '../parts/Review';
import { COPY, draftId, isFull, restWarm, sendCard, useDraft, useExtras, useSettlePass, useSignals, wrapGame } from '../store';
import { viewOf } from '../view';
import { CardInHand, PRIMARY } from './CardInHand';
import { OtterPick } from './OtterPick';
import { Summary } from './Summary';
import { useCompose } from './useCompose';
import { useHand } from './useHand';

const RETRY_MS = 6000;
const TENS: Record<number, string> = { 10: 'Ten', 20: 'Twenty', 30: 'Thirty', 40: 'Forty', 50: 'Fifty' };

export function Loading() {
  return (
    <Screen title="Dare or Share">
      <div className="flex flex-col gap-4" aria-busy="true"><Skeleton className="h-14 rounded-card" /><Skeleton className="h-48 rounded-card" /></div>
    </Screen>
  );
}

/** An existing game. */
export function Game({ id }: { id: string }) {
  const nav = useNav();
  const partner = usePartner();
  const { loading, missing, row } = useRow(id);
  if (!partner) return <Alone />;
  if (row) return <Table key={id} row={row} partner={partner} />;
  if (loading || !missing) return <Loading />;
  return (
    <Screen title="Dare or Share" back={() => nav.go('/', { replace: true })}>
      <EmptyState icon="🌊" title="This game has drifted away." body="It was put away a while ago, or it never got its first card."
        action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the table</Button>} />
    </Screen>
  );
}

/** A game that exists only once its first card is played. */
export function NewGame({ quick }: { quick: boolean }) {
  const me = useMe();
  const nav = useNav();
  const partner = usePartner();
  const { rows, loading } = useRows();
  const signals = useSignals();
  const { draft, loading: reading } = useDraft(draftId('new', me.id));
  // With three games on the go there is no fourth; a card already drawn for one may still be looked at.
  const full = !loading && !reading && !draft && isFull(rows, signals);
  const entered = useRef(false);
  useEffect(() => {
    if (loading || reading || entered.current) return;
    entered.current = true;
    if (full) { toast(COPY.full, { key: 'ds-full' }); nav.go('/', { replace: true }); }
  }, [full, loading, reading, nav]);
  if (!partner) return <Alone />;
  if (loading || reading || (full && !entered.current)) return <Loading />;
  return <Table key="new" row={null} quick={quick} partner={partner} />;
}

function Alone() {
  return <Screen title="Dare or Share"><PartnerGate title="A share or a dare?" body="Invite your partner to the Raft and deal the first card." /></Screen>;
}

function Table({ row, quick, partner }: { row: Row | null; quick?: boolean; partner: Member }) {
  const nav = useNav();
  const me = useMe();
  const { online } = useConnection();
  const { rows } = useRows();
  const signals = useSignals();
  const extras = useExtras();
  useSettlePass(rows, signals);

  const gameId = row?.id ?? null;
  const signal = gameId ? signals.get(gameId) : undefined;
  const { draft: unborn } = useDraft(draftId('new', me.id));
  // A new game keeps the choices it was opened with; after a reload they come back from its draft.
  const [opened] = useState(() => (row ? PLAIN : quick ? PLAIN : memory.config ?? PLAIN));
  const config = row?.match.config ?? unborn?.pending?.config ?? opened;
  const mySeat = row?.mySeat ?? 0;
  const state = row?.match.state ?? newState(config);
  const hand = useHand({ gameId, config, state, mySeat, signal });
  const { draft } = hand;

  const [signed, setSigned] = useState(() => (gameId ? memory.signed.get(gameId) : undefined));
  const view = viewOf({ match: row?.match ?? { status: 'active', state }, mySeat, signal, draft, justSigned: signed });
  const faces = useFaces(draft ? [draft] : []);
  const shown: Shown = draft ? faces(draft.cardId) : { is: 'loading' };
  const compose = useCompose({ draftKey: hand.key, draft, card: shown.is === 'card' ? shown.card : undefined, quiet: config.warm });

  // ---- sending ------------------------------------------------------------------------------------------------
  const [sending, setSending] = useState(false);
  const [again, setAgain] = useState(0);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  const send = useCallback(async () => {
    setSending(true);
    const res = await sendCard(gameId, me.id);
    if (!here.current) return;
    setSending(false);
    if (!res) return;
    if (res.is === 'sent') { partySfx.seal(); haptics.success(); setSigned(memory.signed.get(res.id)); }
    if (res.is === 'waiting') setTimeout(() => { if (here.current) setAgain((n) => n + 1); }, RETRY_MS);
    if ((res.is === 'dropped' || res.is === 'kept') && res.say) toast(res.say, { key: 'ds-send' });
    if (gameId === null && res.id) nav.go(`/m/${res.id}`, { replace: true });
  }, [gameId, me.id, nav]);
  const composed = draft?.ready ? `${draft.turn}.${draft.cardId}` : null;
  useEffect(() => { if (composed && online) void send(); }, [composed, online, again, send]);

  // ---- a card that may no longer be shown makes room for another -------------------------------------------------
  const resting = draft && !draft.ready && shown.is === 'resting' ? draft : null;
  const { take } = hand;
  useEffect(() => {
    if (resting && hand.status === 'ready') void take(resting.kind, { gone: resting, say: RESTING_LINE });
  }, [resting, hand.status, take]);

  // ---- my partner ended the game while I held a card ---------------------------------------------------------------
  const ending = useRef(false);
  const leftOver = view.v === 'summary' && hand.stored !== undefined && !sending;
  const { letGo } = hand;
  const drop = useRef(letGo);
  useEffect(() => { drop.current = letGo; });
  useEffect(() => {
    if (!leftOver || ending.current) return;
    toast(COPY.wrapped, { key: 'ds-send' });
    void drop.current();
  }, [leftOver]);

  // ---- their card lands while I am looking -------------------------------------------------------------------------
  const last = state.log[state.log.length - 1];
  const seen = useRef(state.n);
  const [landed, setLanded] = useState(0);
  useEffect(() => {
    if (state.n > seen.current && last && last.seat !== mySeat) { setLanded(last.n); partySfx.pop(); }
    seen.current = state.n;
  }, [state.n, last, mySeat]);

  // ---- one quick card: straight to the otter ------------------------------------------------------------------------
  const { askOtter } = hand;
  const asked = useRef(false);
  const quickNow = quick === true && !hand.loading && !hand.stored && hand.status === 'ready' && view.v === 'choose';
  useEffect(() => {
    if (!quickNow || asked.current) return;
    asked.current = true;
    askOtter();
  }, [quickNow, askOtter]);

  // ---- two phones launched the same step at once: the empty twin goes -----------------------------------------------
  const twin = row ? spareTwin(row, rows, me.id) : null;
  useEffect(() => {
    if (!twin || !gameId) return;
    void actions.callOff(gameId);
    nav.go(`/m/${twin}`, { replace: true });
  }, [twin, gameId, nav]);

  const phase = view.v === 'choose' ? 'choosing' as const : view.v === 'card' ? 'holding' as const : 'away' as const;
  const partnerState = useTableState(gameId, phase);

  const [panel, setPanel] = useState<'filters' | 'comfort' | null>(null);
  const [kept, setKept] = useState(0);
  const close = () => setPanel(null);

  const enough = async () => {
    if (ending.current) return;
    ending.current = true;
    await hand.letGo();
    if (!row) { memory.config = null; nav.go('/', { replace: true }); return; }
    const empty = row.match.state.n === 0;
    await wrapGame(row);
    if (empty && here.current) nav.go('/', { replace: true });
  };

  const frame = (body: ReactNode, footer?: ReactNode) => (
    <SessionShell title="Dare or Share" me={me} partner={partner} partnerState={partnerState} onExit={nav.back}
      step={config.cap !== null ? Math.min(state.n, config.cap - 1) : undefined} steps={config.cap ?? undefined} footer={footer}
      menu={view.v === 'summary' ? undefined : (
        <Menu label="Game options" items={[
          { label: 'Filters', onSelect: () => setPanel('filters') },
          { label: 'Comfort', onSelect: () => setPanel('comfort') },
          row !== null && hand.warmOn && { label: 'Rest the Warm deck for this game', onSelect: () => {
            void restWarm(row.id);
            toast('Resting. Lighter cards from here.', { key: 'ds-warm' });
          } },
        ]} />
      )}>
      {config.warm && view.v !== 'summary' ? <div><Badge tone="accent">{hand.warmOn ? 'Warm' : 'Warm deck resting'}</Badge></div> : null}
      {body}
      <FiltersSheet open={panel === 'filters'} onClose={close} onFresh={draft && !draft.ready ? () => void hand.pass(draft) : undefined} />
      <ComfortSheet open={panel === 'comfort'} onClose={close} />
      {hand.completed && view.v !== 'card' && !hand.flip ? <DeckCompleteCeremony deck={hand.completed as Parameters<typeof DeckCompleteCeremony>[0]['deck']} onClose={() => undefined} /> : null}
    </SessionShell>
  );
  const stop = (
    <Button block variant={state.n >= 10 ? 'secondary' : 'ghost'} onClick={() => void enough()}>{state.n === 0 ? 'Put this game away' : "That's enough"}</Button>
  );

  if (view.v === 'missing') return <Loading />;
  if (view.v === 'summary' && row) return <Summary row={row} drifted={view.drifted} partner={partner} extras={extras} />;
  if (hand.loading) return frame(<Skeleton className="h-52 rounded-card" />);

  if (hand.flip) return frame(<OtterPick me={me} kind={hand.flip} onDone={hand.otterDone} />, stop);

  if (view.v === 'card') {
    const held = view.draft;
    const idle = !hand.busy && !sending && !compose.uploading;
    return frame(
      <CardInHand draft={held} shown={shown} compose={compose} line={hand.line} entrance={hand.entrance} sending={sending || (view.sending && online)}
        onRetired={() => void hand.take(held.kind, { gone: held })} onSwap={() => void hand.swap(held)} onRetry={hand.retry} />,
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" size="lg" className="flex-1" disabled={!idle} onClick={() => void hand.pass(held)}>Pass</Button>
        <Button size="lg" className="flex-[1.6] whitespace-nowrap" loading={sending || compose.uploading} disabled={hand.busy || shown.is !== 'card' || (!held.ready && !compose.ready)}
          onClick={() => void (held.ready ? send() : compose.submit())}>
          {held.ready ? 'Send now' : PRIMARY[compose.how]}
        </Button>
      </div>,
    );
  }

  if (hand.empty) {
    const kind = hand.empty;
    return frame(
      <EmptyState icon="🐚" title="This corner of the deck is dealt out" body="Try the other kind, or loosen tonight's filters."
        action={(
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => void hand.take(kind === 'share' ? 'dare' : 'share')}>Swap for a {kind === 'share' ? 'dare' : 'share'}</Button>
            <Button variant="secondary" onClick={() => setPanel('filters')}>Open filters</Button>
          </div>
        )} />,
      stop,
    );
  }

  if (view.v === 'signed' && row) {
    return frame(<Signature entry={view.entry} partner={partner} onNice={() => { memory.signed.delete(row.id); setSigned(undefined); }} />);
  }

  if (view.v === 'waiting' && row) {
    return frame(<Waiting row={row} mine={view.mine} theirs={view.review} first={view.first} full={isFull(rows, signals)} me={me} partner={partner} extras={extras} />, stop);
  }

  const review = view.v === 'choose' ? view.review : undefined;
  return frame(
    <Choose key={state.n} hand={hand} row={row} review={review} me={me} partner={partner} extras={extras} fresh={landed === review?.n}
      suggest={view.v === 'choose' && view.suggest && kept !== state.n ? `${TENS[state.n] ?? state.n} cards in. Keep going, or call it a night?` : null}
      onKeep={() => setKept(state.n)} onEnough={() => void enough()} onFilters={() => setPanel('filters')} />,
    stop,
  );
}

function Choose({ hand, row, review, me, partner, extras, fresh, suggest, onKeep, onEnough, onFilters }: {
  hand: ReturnType<typeof useHand>; row: Row | null; review?: TurnEntry; me: Member; partner: Member; extras: ReadonlyMap<string, Extra>;
  fresh: boolean; suggest: string | null; onKeep: () => void; onEnough: () => void; onFilters: () => void;
}) {
  const [filters] = useFilters();
  const faces = useFaces(review ? [review] : []);
  return (
    <>
      {row && review ? (
        <Review key={review.n} row={row} entry={review} shown={faces(review.cardId)} extra={extras.get(`${row.id}.${review.n}`)} me={me} partner={partner}
          stamps="tray" nudge fresh={fresh} />
      ) : null}
      {suggest ? (
        <Card tone="play" className="flex flex-col gap-3">
          <p className="font-display text-[1.125rem] font-semibold leading-snug">{suggest}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onKeep}>Keep going</Button>
            <Button size="sm" variant="secondary" onClick={onEnough}>That's enough</Button>
          </div>
        </Card>
      ) : null}
      {hand.status === 'error' ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="font-semibold">The deck would not open. Try again.</p>
          <Button size="sm" variant="secondary" onClick={hand.retry}>Try again</Button>
        </Card>
      ) : null}
      <h2 className="px-1 pt-1 font-display text-[1.375rem] font-semibold">Your turn.</h2>
      <ChoiceRow layout="two" disabled={hand.busy || hand.status !== 'ready'} onPick={(kind: Kind) => void hand.take(kind)}
        options={[{ id: 'share', label: 'Share', sub: 'Answer a question' }, { id: 'dare', label: 'Dare', sub: 'Do a small thing' }]} />
      <Button variant="ghost" block icon="🦦" disabled={hand.busy || hand.status !== 'ready'} onClick={hand.askOtter}>Let the otter choose</Button>
      <Card variant="flat" className="flex flex-col gap-3">
        <TonightChips label="Tonight you are" />
        <Button variant="ghost" size="sm" className="self-start" onClick={onFilters} aria-label={`Filters: ${filterLine(filters)}`}>{filterLine(filters)}</Button>
      </Card>
    </>
  );
}

/** The one moment a bottle gets its name (spec 3.5). */
function Signature({ entry, partner, onNice }: { entry: TurnEntry; partner: Member; onNice: () => void }) {
  const still = useReducedMotion();
  const faces = useFaces([entry]);
  const shown = faces(entry.cardId);
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    partySfx.discovery();
    haptics.success();
    celebrate('hearts');
  }, []);
  return (
    <div className="flex flex-col gap-4">
      <HostLine text={hostLine('bottle', entry.cardId)} />
      <PromptCard text={shown.is === 'card' ? shown.card.text : 'This card is resting.'} from={partner} />
      <motion.p initial={still ? false : { scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ delay: still ? 0 : 0.25, duration: 0.45, ease: 'easeOut' }}
        className="origin-left rounded-r-pill rounded-l-[0.375rem] border-l-4 border-accent bg-accent-soft px-4 py-3 text-center font-display text-[1.125rem] font-semibold">
        From your otter, {partner.name}.
      </motion.p>
      <Button size="lg" block onClick={onNice}>Nice</Button>
    </div>
  );
}

function Waiting({ row, mine, theirs, first, full, me, partner, extras }: {
  row: Row; mine?: TurnEntry; theirs?: TurnEntry; first: boolean; full: boolean; me: Member; partner: Member; extras: ReadonlyMap<string, Extra>;
}) {
  const nav = useNav();
  const [sailed] = useState(() => memory.sent.get(row.id));
  const boat = mine !== undefined && sailed === mine.n;
  useEffect(() => {
    const timer = setTimeout(() => memory.sent.delete(row.id), 1200);
    return () => clearTimeout(timer);
  }, [row.id]);
  const keyOf = (e: TurnEntry) => `${row.id}.${e.n}`;
  // A stamp I still owed when I got here keeps its tray, so the press can be seen.
  const [owed] = useState(() => (theirs && !extras.get(keyOf(theirs))?.stamp ? theirs.n : 0));
  const turns = [mine, theirs && owed === theirs.n ? theirs : undefined].filter((e): e is TurnEntry => e !== undefined);
  const faces = useFaces(turns);
  return (
    <div className="relative flex flex-col gap-4">
      {boat ? <Boat /> : null}
      {boat ? <HostLine text={hostLine('sent', keyOf(mine))} /> : null}
      {turns.map((e) => (
        <Review key={e.n} row={row} entry={e} shown={faces(e.cardId)} extra={extras.get(keyOf(e))} me={me} partner={partner} stamps={e === mine ? 'none' : 'tray'} />
      ))}
      <WaitingPanel headline={first ? `The first card is ${partner.name}'s.` : 'Card played. Nothing more to do here.'} actions={[
        ...(full ? [] : [{ label: 'Start another game', hint: 'Up to three at once', onPress: () => nav.go('/start') }]),
        { label: 'Write a bottle', hint: 'A dare or a question for later', onPress: () => nav.go('/bottles') },
        { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') },
      ]} />
    </div>
  );
}
