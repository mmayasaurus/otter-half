// One Well, Two Paws: three pieces a turn in one shared well. My turn, their turn, and Home Cove.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Anchor, ArrowUpToLine, History, PawPrint, Undo2, Waves } from 'lucide-react';
import { celebrate, haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { OfflineError, useMe, usePartner, type Doc, type Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { Button, Card, EmptyState, IconButton, OtterAvatar, PartnerGate, ProgressBar, Screen, Skeleton, cx, toast } from '@/core/ui';
import { otterColors, useCalmEffects } from '@/kits/arcade-board-kit';
import { useCoopRecord } from '@/kits/arcade-kit';
import { COPY, SAY, WAITING_LINES, pick, stageArrival, stageName } from '../content';
import { piecesToRise, placements, type CoopState, type WellDoc } from '../coop';
import { stillDriver, turnDriver } from '../coopDriver';
import { useControls } from '../input/prefs';
import { GAME_ID, NEED, PIECES_PER_TURN, RULES_VERSION, STAGE_COUNT } from '../rules';
import { PlaySurface } from '../surface';
import { SEEN_PREF, turnId, useReplay, wasSeen } from '../useReplay';
import { useVoyage, type Voyage } from '../useVoyage';
import { TURN_KEY, outcomeLine, stagesOfLast, type PassOutcome } from '../voyage';

const BANNER_MS = 2400;
const SHORT_SCREEN = 720;
/** Pass and Undo appear where the Drop pad was: the tap that placed the third piece must not press them too. */
const PASS_GUARD_MS = 600;

const onResize = (cb: () => void): (() => void) => {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
};
/** A short phone with thumb pads has no height to spare: Lift and Undo move up beside the title. */
function useTight(): boolean {
  const [{ scheme }] = useControls();
  const short = useSyncExternalStore(onResize, () => window.innerHeight < SHORT_SCREEN, () => false);
  return short && scheme === 'pads';
}

export function Well() {
  const partner = usePartner();
  if (!partner) return <Screen title={COPY.well.title} tone="play"><PartnerGate partner={null}>{null}</PartnerGate></Screen>;
  return <WellRoom partner={partner} />;
}

function WellRoom({ partner }: { partner: Member }) {
  const me = useMe();
  const voyage = useVoyage(me, partner.id);
  const { doc, state } = voyage;
  const [busy, setBusy] = useState(false);

  const report = useCallback((outcome: PassOutcome) => {
    const line = outcomeLine(outcome, partner.name);
    if (line) toast(line);
  }, [partner.name]);

  const setSail = (): void => {
    setBusy(true);
    voyage.setSail()
      .catch((error: unknown) => {
        if (!(error instanceof OfflineError)) console.warn('Tidestack: could not set sail', error);
        toast(COPY.well.needsNet);
      })
      .finally(() => setBusy(false));
  };

  if (!doc && voyage.loading) {
    return <Screen title={COPY.well.title} tone="play"><Skeleton variant="card" height={420} /></Screen>;
  }
  if (!doc) {
    return (
      <Screen title={COPY.well.title} tone="play">
        <EmptyState
          icon={<Pair me={me} partner={partner} />} title={COPY.well.empty} body={COPY.well.emptyBody}
          action={<Button block size="lg" loading={busy} onClick={setSail}>{COPY.well.setSail}</Button>}
        />
      </Screen>
    );
  }
  if (!state && doc.data.rulesVersion > RULES_VERSION) {
    // The partner's phone already has a newer game. The voyage is fine; it is this page that has to catch up.
    return (
      <Screen title={COPY.well.title} tone="play">
        <EmptyState
          icon={<Pair me={me} partner={partner} />} title={COPY.well.newRules} body={COPY.well.newRulesBody}
          action={<Button block onClick={() => window.location.reload()}>{COPY.well.refresh}</Button>}
        />
      </Screen>
    );
  }
  if (!state) {
    return (
      <Screen title={COPY.well.title} tone="play">
        <EmptyState
          icon={<Pair me={me} partner={partner} />} title={COPY.well.oldRules} body={COPY.well.oldRulesBody}
          action={<Button block loading={busy} onClick={setSail}>{COPY.well.again}</Button>}
        />
      </Screen>
    );
  }
  if (state.status === 'arrived') return <Arrived doc={doc} me={me} partner={partner} busy={busy} onAgain={setSail} />;
  if (doc.data.turn === me.id) {
    if (voyage.loading) return <Screen title={stageName(state.stage)} tone="play"><Skeleton variant="card" height={420} /></Screen>;
    return <MyTurn key={turnId(doc)} doc={doc} start={state} voyage={voyage} me={me} partner={partner} onOutcome={report} />;
  }
  return <TheirTurn key={turnId(doc)} doc={doc} state={state} me={me} partner={partner} />;
}

function Pair({ me, partner }: { me: Member; partner: Member }) {
  return (
    <span className="-mx-12 flex w-max flex-none items-end justify-center">
      <OtterAvatar look={me.otter} size={92} mood="happy" />
      <OtterAvatar look={partner.otter} size={92} mood="happy" />
    </span>
  );
}

// ---------------------------------------------------------------- the strip over the well

function Strip({ state, placed, color, tight = false }: { state: CoopState; placed?: number; color: string; tight?: boolean }) {
  const need = NEED[state.stage];
  // The voyage is over but not passed yet: the last stage is full, and there is no next tide.
  const home = state.status === 'arrived';
  // On a tight phone it is all one line: the height goes to the well.
  const line = tight && !home;
  const done = home ? need : state.stageRows;
  const rows = COPY.well.rows(done, need);
  const left = piecesToRise(state);
  const progress = <ProgressBar className={line ? 'min-w-0 flex-1' : undefined} value={Math.min(done, need)} max={need} size="sm" label={rows} showValue={rows} />;
  const tide = (
    <span className="inline-flex items-center gap-1.5" data-testid="ts-rise">
      {home ? <Anchor size={16} aria-hidden="true" /> : <Waves size={16} aria-hidden="true" />}
      {line && <span aria-hidden="true">{COPY.well.riseShort(left)}</span>}
      <span className={line ? 'sr-only' : undefined}>{home ? COPY.well.docked : COPY.well.rise(left)}</span>
    </span>
  );
  const paws = placed !== undefined && (
    <span className="inline-flex gap-1" role="img" aria-label={COPY.well.pieces(placed)}>
      {Array.from({ length: PIECES_PER_TURN }, (_, i) => (
        <PawPrint key={i} size={18} strokeWidth={2.4} aria-hidden="true" className={i < placed ? undefined : 'text-ink-3'} color={i < placed ? color : undefined} fill={i < placed ? color : 'none'} />
      ))}
    </span>
  );
  return (
    <div
      className={cx('flex px-1', line ? 'items-center gap-3 text-sm font-bold text-ink-2' : 'flex-col gap-1.5 pb-1')}
      data-testid="ts-strip" data-stage={state.stage} data-rows={done}
    >
      {progress}
      {line ? <>{tide}{paws}</> : <div className="flex items-center justify-between gap-2 text-sm font-bold text-ink-2">{tide}{paws}</div>}
    </div>
  );
}

function VoyageMap({ done }: { done: number }) {
  return (
    <span className="flex items-center justify-center gap-1.5" role="img" aria-label={COPY.well.stage(Math.min(STAGE_COUNT, done + 1))}>
      {Array.from({ length: STAGE_COUNT }, (_, i) => (
        <span key={i} aria-hidden="true" className={cx('size-3 rounded-pill border-2 border-tone', i < done && 'bg-tone')} />
      ))}
    </span>
  );
}

function StageBanner({ stage }: { stage: number }) {
  const calm = useCalmEffects();
  return (
    <motion.div
      className="pointer-events-none absolute inset-x-0 top-1/3 z-10 flex flex-col items-center gap-3 border-y-2 border-line bg-surface px-6 py-5 text-center shadow-pop"
      role="status" data-testid="ts-stage"
      initial={calm ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
    >
      <p className="font-display text-2xl text-tone">{stageName(stage)}</p>
      <p className="text-balance font-bold">{stageArrival(stage)}</p>
      <VoyageMap done={stage} />
    </motion.div>
  );
}

/** Shows finished stages for a moment, one banner for the furthest of them. */
function useBanner(): [number, (stage: number) => void] {
  const [stage, setStage] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = useCallback((next: number) => {
    setStage(next);
    celebrate('shells');
    haptics.success();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStage(0), BANNER_MS);
  }, []);
  return [stage, show];
}

function Room({ state, placed, me, actions, stage, tight, children }: {
  state: CoopState; placed?: number; me: Member; tight?: boolean; actions?: ReactNode; stage: number; children: ReactNode;
}) {
  return (
    <Screen
      title={stageName(state.stage)} subtitle={COPY.well.stage(state.stage)} tone="play" scroll={false} padded={false} actions={actions}
      headerExtra={<Strip state={state} placed={placed} color={me.color} tight={tight} />}
    >
      <div className="relative flex h-full min-h-0 flex-col">
        {children}
        {stage > 0 && <StageBanner stage={stage} />}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------- my turn

function MyTurn({ doc, start, voyage, me, partner, onOutcome }: {
  doc: Doc<WellDoc>; start: CoopState; voyage: Voyage; me: Member; partner: Member; onOutcome: (o: PassOutcome) => void;
}) {
  const [stage, showStage] = useBanner();
  const [bailed, setBailed] = useState(false);
  const [, redraw] = useState(0);
  const save = useRef(voyage.save);
  save.current = voyage.save;
  const [turn] = useState(() => turnDriver({
    start, actions: voyage.draft, mine: me.color, theirs: partner.color,
    onChange: (actions, outcome) => {
      save.current(actions);
      setBailed(outcome?.bailed === true);
      if (outcome && outcome.stageDone > 0) showStage(outcome.stageDone);
      redraw((n) => n + 1);
    },
  }));
  const replay = useReplay(doc, voyage.draft.length === 0 && !wasSeen(doc));
  const { onEnd } = replay;
  useEffect(() => onEnd(() => {
    const finished = stagesOfLast(doc.data);
    if (finished.length > 0) showStage(finished[finished.length - 1]);
  }), [onEnd, doc.data, showStage]);

  // Being here answers the notice.
  useEffect(() => {
    notify.clear(TURN_KEY).catch((error: unknown) => console.warn('Tidestack: the notice stayed', error));
  }, []);

  const otters = useMemo(() => [otterColors(me), otterColors(partner)], [me, partner]);
  const [passing, setPassing] = useState(false);
  const pass = (): void => {
    setPassing(true);
    voyage.pass(turn.actions).then(onOutcome, (error: unknown) => {
      console.warn('Tidestack: the pass did not go through', error);
      toast(COPY.well.offline);
    }).finally(() => setPassing(false));
  };

  const watching = replay.driver !== null;
  const placed = placements(turn.actions);
  const placing = !watching && !turn.done;
  const tight = useTight();
  const inHeader = tight && placing;
  const canUndo = turn.actions.length > 0 && !passing;
  const { done } = turn;
  const doneAt = useRef(0);
  useEffect(() => {
    if (done) doneAt.current = performance.now();
  }, [done]);
  const guard = (e: ReactMouseEvent): void => {
    if (!done || performance.now() - doneAt.current >= PASS_GUARD_MS) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const undo = (
    <Button variant="secondary" icon={Undo2} disabled={!canUndo} onClick={() => turn.undo()} data-testid="ts-undo">{COPY.well.undo}</Button>
  );
  return (
    <Room
      state={replay.state ?? turn.state} placed={watching ? undefined : placed} me={me} stage={stage} tight={tight}
      actions={watching ? undefined : (
        <>
          {doc.data.last && <IconButton icon={History} label={COPY.well.watch} onClick={replay.watch} />}
          {inHeader && <IconButton icon={ArrowUpToLine} label={COPY.well.lift} onClick={() => turn.lift()} data-testid="ts-lift" />}
          {inHeader && <IconButton icon={Undo2} label={COPY.well.undo} disabled={!canUndo} onClick={() => turn.undo()} data-testid="ts-undo" />}
        </>
      )}
    >
      <div className="min-h-0 flex-1">
        <PlaySurface
          key={watching ? 'replay' : 'turn'} driver={replay.driver ?? turn} running live={!watching && !turn.done && !voyage.leaving}
          previews={watching ? 0 : PIECES_PER_TURN * 2 - 1} otters={otters}
          say={watching ? COPY.well.watching(partner.name) : SAY.myTurn}
          overlay={bailed && !watching ? <p className="text-balance rounded-card bg-surface p-3 font-bold shadow-pop" data-testid="ts-bail">{COPY.well.bail}</p> : undefined}
        />
      </div>
      <div onClickCapture={guard} className={cx('flex flex-col gap-2 px-4', inHeader ? 'min-h-px pb-safe' : 'pb-safe-4 pt-2')} data-testid="ts-turn" data-placed={placed} data-watching={watching}>
        {watching ? (
          <>
            <p className="text-center font-bold">{COPY.well.watching(partner.name)}</p>
            <Button block variant="secondary" onClick={replay.stop}>{COPY.well.skip}</Button>
          </>
        ) : turn.done ? (
          <>
            {voyage.leaving && <p className="text-balance text-center text-sm font-bold text-ink-2" role="status">{COPY.well.offline}</p>}
            <div className="flex gap-2">
              {undo}
              <Button className="min-w-0 flex-1" loading={passing} disabled={voyage.leaving} onClick={pass} data-testid="ts-pass">
                {turn.state.status === 'arrived' ? COPY.well.bringHome : COPY.well.pass(partner.name)}
              </Button>
            </div>
          </>
        ) : inHeader ? null : (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" icon={ArrowUpToLine} onClick={() => turn.lift()} data-testid="ts-lift">{COPY.well.lift}</Button>
            {undo}
          </div>
        )}
      </div>
    </Room>
  );
}

// ---------------------------------------------------------------- their turn

function TheirTurn({ doc, state, me, partner }: { doc: Doc<WellDoc>; state: CoopState; me: Member; partner: Member }) {
  const nav = useNav();
  const replay = useReplay(doc, !wasSeen(doc));
  const still = useMemo(() => stillDriver(state, partner.color), [state, partner.color]);
  const otters = useMemo(() => [otterColors(me), otterColors(partner)], [me, partner]);
  const watching = replay.driver !== null;
  const line = pick(WAITING_LINES, state.seed + doc.data.turnNo, 'waiting')(partner.name);
  const by = doc.data.last?.by === partner.id ? COPY.well.watching(partner.name) : COPY.well.watchingMine;
  return (
    <Room
      state={replay.state ?? state} me={me} stage={0}
      actions={doc.data.last && !watching ? <IconButton icon={History} label={COPY.well.watch} onClick={replay.watch} /> : undefined}
    >
      <div className="min-h-0 flex-1">
        <PlaySurface
          key={watching ? 'replay' : 'still'} driver={replay.driver ?? still} running live={false}
          previews={watching ? 0 : PIECES_PER_TURN} otters={otters}
          say={watching ? by : SAY.theirTurn(partner.name)}
        />
      </div>
      <div className="flex flex-col gap-2 px-4 pb-safe-4 pt-2" data-testid="ts-waiting" data-watching={watching}>
        <p className="text-balance text-center font-bold">{watching ? by : line}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={() => nav.go('/play/endless')}>{COPY.well.endless}</Button>
          <Button variant="secondary" size="sm" onClick={() => nav.go('/play/sprint')}>{COPY.well.sprint}</Button>
        </div>
      </div>
    </Room>
  );
}

// ---------------------------------------------------------------- Home Cove

function Arrived({ doc, me, partner, busy, onAgain }: {
  doc: Doc<WellDoc>; me: Member; partner: Member; busy: boolean; onAgain: () => void;
}) {
  const { placed, totalRows, bails } = doc.data;
  const fewestPieces = useCoopRecord(GAME_ID, 'voyage-pieces') === placed;
  const fewestBails = useCoopRecord(GAME_ID, 'voyage-bails') === bails;
  const seen = turnId(doc);
  useEffect(() => {
    if (getPref<string>(SEEN_PREF, '') === seen) return;
    setPref(SEEN_PREF, seen);
    celebrate('confetti', { sound: true });
  }, [seen]);
  const totals = [
    { label: COPY.well.totals.pieces, value: placed }, { label: COPY.well.totals.rows, value: totalRows }, { label: COPY.well.totals.bails, value: bails },
  ];
  return (
    <Screen title={COPY.well.title} tone="play" footer={<Button block size="lg" loading={busy} onClick={onAgain}>{COPY.well.again}</Button>}>
      <div className="flex flex-col items-center gap-5 pt-4 text-center" data-testid="ts-arrived">
        <Pair me={me} partner={partner} />
        <div>
          <h2 className="font-display text-4xl text-tone">{COPY.well.arrived}</h2>
          <p className="mt-1 text-balance">{COPY.well.arrivedBody}</p>
        </div>
        <VoyageMap done={STAGE_COUNT} />
        <Card className="w-full">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {totals.map((t) => (
              <div key={t.label} className="flex flex-col-reverse">
                <dt className="text-sm text-ink-2">{t.label}</dt>
                <dd className="font-display text-3xl nums">{t.value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        {(fewestPieces || fewestBails) && (
          <p className="text-balance font-bold text-tone">
            {[fewestPieces && COPY.well.record.pieces, fewestBails && COPY.well.record.bails].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    </Screen>
  );
}
