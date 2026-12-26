// One match on screen: the controller, the frame, the game's View, the bar, the banner, the menu and the result.
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  Archive, BookOpen, Flag, Handshake, History, Lightbulb, Mail, MessageCircle, RefreshCw, ScrollText, ShieldCheck, SlidersHorizontal,
} from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, EmptyState, IconButton, Skeleton, confirmDialog, cx, promptDialog, toast } from '@/core/ui';
import { defaultRules, ERROR_TEXT, matchPreset, normalizeRules, payFor, ruleChips, useComfort, useResults } from '@/kits/table-core-kit';
import type { BreakdownLine, Feat, LuckReport, TableEvent, TableSession, TurnRecord } from '@/kits/table-core-kit';
import { CatchUpBar, Postcard } from './CatchUp';
import { ComfortSheet } from './ComfortSheet';
import { MoveLog } from './MoveLog';
import { OurRulesSheet } from './OurRulesSheet';
import { ResultCard } from './ResultCard';
import { RulesSheet } from './RulesSheet';
import { TableShell } from './TableShell';
import { TurnBar } from './TurnBar';
import { BANNERS, POSTCARD_IDEAS, STAKE_ABOUT, STATES, TIDE_LEVELS, clip, fill, pick } from './copy';
import { entryOf, titleOf } from './catalog';
import { FairShakeCard } from './small/FairShakeCard';
import { RowChip, SeriesChip } from './small/chips';
import { SheetOrInline } from './small/SheetOrInline';
import type { MenuItem, ShellBotHandle, TableGameDef } from './types';
import { useTablePlay } from './useTablePlay';

const RESULT_DELAY_MS = 600;
const NOTE_MAX = 80;

type Open = 'rules' | 'mine' | 'comfort' | 'log' | 'fair' | null;

export interface PlaySurfaceProps<S, M, E extends TableEvent, O> {
  def: TableGameDef<S, M, E, O>;
  session: TableSession<S, M, E>;
  bot?: ShellBotHandle<S, M>;
  onOpenMatch(matchId: string): void;
  onLobby(): void;
  onBack(): void;
  /** Solo: choose rules and level again. */
  onNew(): void;
  /** `?rules=1`: the rules sheet starts open. */
  rulesOpen?: boolean;
}

export function PlaySurface<S, M, E extends TableEvent, O>(p: PlaySurfaceProps<S, M, E, O>): ReactElement {
  const { session: s, def } = p;
  const title = titleOf(def);
  if (s.phase === 'missing') {
    return (
      <TableShell session={s} title={title} onBack={p.onBack}>
        <EmptyState title={STATES.missingTitle} body={STATES.missingBody} action={<Button onClick={p.onLobby}>Back to the games</Button>} />
      </TableShell>
    );
  }
  if (s.phase === 'error') {
    const away = (): void => void s.resign().then(p.onLobby, p.onLobby);
    return (
      <TableShell session={s} title={title} onBack={p.onBack}>
        <EmptyState
          title={STATES.errorTitle} body={ERROR_TEXT[s.errorKind ?? 'engine']}
          action={
            <div className="flex flex-col gap-2">
              <Button onClick={away}>Put it away</Button>
              <Button variant="secondary" onClick={p.onLobby}>Back to the games</Button>
            </div>
          }
        />
      </TableShell>
    );
  }
  return <Surface {...p} title={title} />;
}

function Surface<S, M, E extends TableEvent, O>(p: PlaySurfaceProps<S, M, E, O> & { title: string }): ReactElement {
  const { def, session: s, title } = p;
  const play = useTablePlay(def, s, { bot: p.bot });
  const [comfort] = useComfort();
  const nav = useNav();
  const [open, setOpen] = useState<Open>(p.rulesOpen ? 'rules' : null);
  const entry = entryOf(def.game.id);
  const solo = s.mode === 'solo';
  const shared = s.mode === 'partner' || s.mode === 'team';
  const other = s.seats[s.me === 0 ? 1 : 0];
  const partnerName = s.mode === 'team' ? null : other.name;
  const running = s.phase === 'active';
  const close = useCallback(() => setOpen(null), []);
  const { phase, caption, catchUp, postcard } = play;
  const active = catchUp.active;

  // ---- result --------------------------------------------------------------------------------------------------
  const [result, setResult] = useState<'wait' | 'shown' | 'put-by'>('wait');
  const [party, setParty] = useState(false);
  useEffect(() => {
    if (!play.settled) {
      setResult('wait');
      return;
    }
    const shine = play.sawFinal;
    const timer = setTimeout(() => {
      setParty(shine);
      setResult('shown');
    }, RESULT_DELAY_MS);
    return () => clearTimeout(timer);
    // only the moment it settles counts: a replay later must not set off the confetti again
  }, [play.settled]);
  const report = useReport(def, s, play.settled, play.viewProps.names);
  const records = useResults({ game: def.game.id });
  const record = useMemo(() => records.find((r) => r.matchId === s.matchId), [records, s.matchId]);

  // ---- keys, focus, small sounds ---------------------------------------------------------------------------------
  const { cancel, proposed } = play.viewProps;
  const pending = proposed !== null;
  useEffect(() => {
    if (!pending) return;
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role="dialog"], [role="menu"]')) cancel();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [pending, cancel]);
  const bar = useRef<HTMLDivElement>(null);
  const inBar = useRef(false);
  if (active) inBar.current = bar.current?.contains(document.activeElement) ?? false;
  useEffect(() => {
    if (active || !inBar.current) return;
    inBar.current = false;
    document.querySelector<HTMLElement>('[data-table-view]')?.focus({ preventScroll: true });
  }, [active]);
  // a position nobody animated (undo, a stale move) fades in; the View itself stays mounted
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (play.fades > 0) board.current?.animate?.([{ opacity: 0.25 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }, [play.fades]);
  const postText = postcard?.text;
  useEffect(() => {
    if (postText) sfx.play('pop');
  }, [postText]);

  // ---- banner ----------------------------------------------------------------------------------------------------
  const [answering, setAnswering] = useState(false);
  const answer = (work: Promise<unknown>): void => {
    setAnswering(true);
    work.catch(() => undefined).finally(() => setAnswering(false));
  };
  const { asking } = s;
  let banner: ReactNode = null;
  if (play.hold === 'offline') banner = <Banner text={BANNERS.offline} />;
  else if (asking && running && partnerName) {
    const words = { name: partnerName };
    banner = asking.mine ? (
      <Banner text={fill(asking.kind === 'draw' ? BANNERS.askedDraw : BANNERS.askedTakeback, words)}>
        {asking.kind === 'takeback' && <Button size="sm" variant="ghost" disabled={answering} onClick={() => answer(s.answerTakeback(false))}>{BANNERS.neverMind}</Button>}
      </Banner>
    ) : (
      <Banner text={fill(asking.kind === 'draw' ? BANNERS.wantsDraw : BANNERS.wantsTakeback, words)}>
        <Button size="sm" disabled={answering} onClick={() => answer(asking.kind === 'draw' ? s.answerDraw(true) : s.answerTakeback(true))}>
          {asking.kind === 'draw' ? BANNERS.shake : BANNERS.sure}
        </Button>
        <Button size="sm" variant="secondary" disabled={answering} onClick={() => answer(asking.kind === 'draw' ? s.answerDraw(false) : s.answerTakeback(false))}>
          {BANNERS.playOn}
        </Button>
      </Banner>
    );
  }

  // ---- menu ------------------------------------------------------------------------------------------------------
  const rules = useMemo(() => normalizeRules(def.ruleSpecs, s.rules ?? {}), [def.ruleSpecs, s.rules]);
  const ownRules = Boolean(s.rulesName) || matchPreset(def.ruleSpecs, [{ id: 'default', title: '', blurb: '', kind: 'classic', rules: defaultRules(def.ruleSpecs) }], rules) === undefined;
  const cut = shared && !s.online;
  const needs = cut ? { disabled: true, hint: STATES.needsConnection } : {};
  const callIt = async (): Promise<void> => {
    const early = await tooEarly(s, entry ? payFor(entry.id, s.presetId).minCommitsEach : 0);
    const body = early
      ? "It's early days, so this one just gets put away. Nobody takes it."
      : s.mode === 'team' ? 'The Tide takes this one.' : `This one goes to ${partnerName}. Well played either way.`;
    if (await confirmDialog({ title: s.mode === 'team' ? 'Call it?' : 'Call it here?', body, confirmLabel: 'Call it', cancelLabel: BANNERS.playOn, danger: true })) await s.resign();
  };
  const shelve = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Put this game on the Back Shelf?', body: 'It keeps its place, and either of you can bring it back.', confirmLabel: 'Put it there' }))) return;
    await s.shelve();
    toast('On the Back Shelf.');
    p.onLobby();
  };
  const draw = async (): Promise<void> => {
    if (await confirmDialog({ title: `Offer ${partnerName} a draw?`, confirmLabel: 'Offer it', cancelLabel: BANNERS.playOn })) await s.offerDraw();
  };
  const startOver = async (): Promise<void> => {
    if (phase === 'over' || (await confirmDialog({ title: 'Start fresh?', body: 'This practice game will be cleared.', confirmLabel: 'Start fresh' }))) p.onNew();
  };
  const items: (MenuItem | false)[] = [
    solo && play.askHint !== null && { id: 'hint', label: 'What would the Tide do?', icon: <Lightbulb />, onSelect: play.askHint },
    { id: 'rules', label: 'How to play', icon: <BookOpen />, onSelect: () => setOpen('rules') },
    (ownRules || s.stake !== undefined || s.headStart != null) && { id: 'mine', label: s.stake ? 'Rules and stake' : 'Rules for this game', icon: <ScrollText />, onSelect: () => setOpen('mine') },
    { id: 'comfort', label: 'Comfort', icon: <SlidersHorizontal />, onSelect: () => setOpen('comfort') },
    { id: 'log', label: 'Move log', icon: <History />, onSelect: () => setOpen('log') },
    shared && { id: 'chat', label: partnerName ? `Chat with ${partnerName}` : 'Chat', icon: <MessageCircle />, onSelect: () => nav.open('us-chat') },
    shared && running && (s.canOfferDraw || (cut && s.mode === 'partner')) && { id: 'draw', label: 'Offer a draw', icon: <Handshake />, onSelect: () => void draw(), ...needs },
    shared && running && { id: 'shelve', label: 'Put it on the Back Shelf', icon: <Archive />, onSelect: () => void shelve(), ...needs },
    shared && running && { id: 'call', label: 'Call it', icon: <Flag />, danger: true, onSelect: () => void callIt(), ...needs },
    solo && { id: 'over', label: 'Start over', icon: <RefreshCw />, onSelect: () => void startOver() },
    s.phase === 'over' && s.fair.words.length > 0 && { id: 'fair', label: 'Fair Shake', icon: <ShieldCheck />, onSelect: () => setOpen('fair') },
  ];

  // ---- chips -----------------------------------------------------------------------------------------------------
  const chips = useMemo(() => {
    const preset = def.presets.find((x) => x.id === s.presetId);
    const named = s.rulesName ?? (preset && preset.kind !== 'classic' ? preset.title : undefined);
    // a preset's own title says it all; its single rules would only repeat it
    return [...(named ? [named] : []), ...(preset ? [] : ruleChips(def.ruleSpecs, rules))];
  }, [def.presets, def.ruleSpecs, s.presetId, s.rulesName, rules]);
  const lift = s.headStart && def.headStarts?.find((h) => h.id === s.headStart!.optionId);
  const liftLine = lift ? `Head Start: ${s.seats[s.headStart!.forSeat].name}, ${lift.label}` : '';
  const extraChips = (s.botLevel || lift || s.stake || record?.seriesId) && (
    <>
      {s.botLevel && <RowChip tone="tide">{`The Tide: ${TIDE_LEVELS[s.botLevel].name}`}</RowChip>}
      {liftLine && <RowChip>{liftLine}</RowChip>}
      {s.stake && <RowChip icon={Handshake} tone="stake">{clip(s.stake, 22)}</RowChip>}
      {record?.seriesId && <SeriesChip row seriesId={record.seriesId} />}
    </>
  );

  // ---- caption strip ---------------------------------------------------------------------------------------------
  const writeNote = async (): Promise<void> => {
    const { draftNote } = play;
    if (!draftNote) return;
    const text = await promptDialog({
      title: 'Add a postcard', label: 'A line to go with your move', maxLength: NOTE_MAX, required: false, initialValue: draftNote.text,
      placeholder: pick(POSTCARD_IDEAS, `${s.matchId}${s.commitNo}`), confirmLabel: 'Tuck it in',
    });
    if (text !== null) draftNote.set(text);
  };
  const strip = (
    <div className={cx('flex w-full items-center gap-2', comfort.leftHanded && 'flex-row-reverse')}>
      <p key={caption?.text ?? ''} className={cx('min-w-0 flex-1 leading-tight', caption?.kind === 'why' ? 'ts-nudge font-semibold' : 'ts-fade text-ink-2')} data-caption-kind={caption?.kind}>
        {caption?.text}
      </p>
      {play.draftNote && !postcard && (
        <button type="button" onClick={() => void writeNote()} className="relative inline-flex shrink-0 items-center gap-1 font-bold text-primary after:absolute after:-inset-2">
          <Mail size={14} aria-hidden="true" />{play.draftNote.text ? 'Postcard added' : 'Add a postcard'}
        </button>
      )}
      {play.askHint && !play.draftNote && !pending && <IconButton label="What would the Tide do?" icon={Lightbulb} size="sm" className="-my-1" onClick={play.askHint} />}
    </div>
  );

  const overBar = phase === 'over';
  const primary = overBar && play.primary ? { ...play.primary, onPress: () => setResult('shown') } : play.primary;
  const footer = (
    <div ref={bar}>
      {active ? (
        <>
          <CatchUpBar by={catchUp.by} lines={catchUp.lines} step={catchUp.step} total={catchUp.total} onSkip={catchUp.skip} />
          <div className="bg-tone-soft pb-safe"><div className="h-13" /></div>
        </>
      ) : (
        <TurnBar
          session={s} status={play.status} scores={play.scores} primary={primary ?? undefined} secondary={play.secondary ?? undefined}
          primaryLoading={primary?.loading} primaryNote={primary?.note} undoChip={play.undoChip} onReplay={catchUp.canReplay ? catchUp.replay : undefined}
          toMove={overBar || phase === 'loading' ? null : s.toMove} steady intro={s.commitNo === 0 && phase !== 'loading'}
        />
      )}
    </div>
  );

  const View = def.View;
  const loading = phase === 'loading';
  return (
    <TableShell
      session={s} title={title} chips={chips} extraChips={extraChips} menu={items.filter((x): x is MenuItem => x !== false)} onBack={p.onBack} banner={banner}
      caption={strip} hideCaption={active} footer={footer} minViewPx={def.layout?.minViewPx} log={play.logLines} onViewTap={active ? catchUp.skip : undefined}
      viewBusy={loading || (phase === 'waiting' && s.toMove === tideOf(s))}
      floating={postcard && <Postcard by={postcard.by} text={postcard.text} onDismiss={play.putAwayPostcard} />}
    >
      {loading ? (
        <div className="flex size-full items-center justify-center p-4"><Skeleton width="min(100%, var(--table-view-h))" height="auto" style={{ aspectRatio: '1' }} /></div>
      ) : (
        <Boundary onError={catchUp.skip}>
          <div ref={board} className="flex size-full min-h-0 flex-col items-center justify-center">
            <View {...play.viewProps} />
          </div>
        </Boundary>
      )}
      {result === 'shown' && phase === 'over' && (
        <ResultCard
          session={s} lines={report.lines} luck={report.luck} feats={report.feats} record={record} celebrate={party} hideWhoStarts={def.layout?.hideWhoStarts}
          gameTitle={title} onRematch={p.onOpenMatch} onLobby={p.onLobby} onNew={solo || s.calledOff ? p.onNew : undefined}
          onDismiss={() => {
            setParty(false);
            setResult('put-by');
          }}
        />
      )}
      <RulesSheet pages={def.rulesPages} honourLine={entry?.hidden ?? def.game.viewFor !== undefined} tideLine={def.bot !== undefined} open={open === 'rules'} onClose={close} title={`How to play ${title}`} />
      <OurRulesSheet specs={def.ruleSpecs} presets={def.presets} value={rules} onChange={close} mode="view" open={open === 'mine'} onClose={close}>
        {(s.stake || liftLine) && (
          <div className="flex flex-col gap-3 rounded-control bg-accent-soft px-4 py-3">
            {s.stake && (
              <div>
                <p className="font-display text-lg leading-snug break-words">{s.stake}</p>
                <p className="mt-0.5 text-sm text-ink-2">{STAKE_ABOUT}</p>
              </div>
            )}
            {liftLine && <p className="text-sm font-semibold">{liftLine}</p>}
          </div>
        )}
      </OurRulesSheet>
      <ComfortSheet {...def.comfort} open={open === 'comfort'} onClose={close} />
      <MoveLog session={s} describe={s.describe} open={open === 'log'} onClose={close} />
      <SheetOrInline open={open === 'fair'} onClose={close} title="Fair Shake"><FairShakeCard fair={s.fair} /></SheetOrInline>
    </TableShell>
  );
}

const tideOf = (s: TableSession<any, any, any>): 0 | 1 | null => (s.seats[0].who === 'tide' ? 0 : s.seats[1].who === 'tide' ? 1 : null);

function Banner({ text, children }: { text: string; children?: ReactNode }): ReactElement {
  return (
    <div role="status" className="ts-fade flex min-h-12 shrink-0 items-center gap-2 bg-warn-soft px-4 py-1.5 text-sm text-ink" data-banner>
      <p className="min-w-0 flex-1 leading-tight font-semibold">{text}</p>
      {children}
    </div>
  );
}

/** Fewer moves by either partner than the game needs to count. */
async function tooEarly(s: TableSession<any, any, any>, minEach: number): Promise<boolean> {
  const floor = s.mode === 'team' ? Math.ceil(minEach / 2) : minEach;
  const turns = await s.history().catch(() => []);
  const count = new Map<string, number>();
  for (const t of turns) if (t.by !== 'tide' && !t.auto) count.set(t.by, (count.get(t.by) ?? 0) + 1);
  const made = [...count.values()];
  return floor > 0 && (made.length < 2 || Math.min(...made) < floor);
}

interface Report {
  lines?: BreakdownLine[];
  luck?: LuckReport | null;
  feats?: Feat[];
}

/** The game's own words about a finished match, worked out once. A game whose summary throws still gets a result card. */
function useReport<S, M, E extends TableEvent, O>(def: TableGameDef<S, M, E, O>, s: TableSession<S, M, E>, settled: boolean, names: [string, string]): Report {
  const [report, setReport] = useState<Report>({});
  const latest = useRef({ def, s, names });
  latest.current = { def, s, names };
  useEffect(() => {
    if (!settled || latest.current.s.calledOff) {
      setReport({});
      return;
    }
    const { def: d, s: session, names: who } = latest.current;
    const final = (session.fair.finalState ?? session.view) as S;
    const attempt = <T,>(what: string, make: () => T): T | undefined => {
      try {
        return make();
      } catch (err) {
        console.error(`[table] ${d.game.id}: ${what} failed`, err);
        return undefined;
      }
    };
    setReport({ lines: attempt('scoreLines', () => d.scoreLines?.(final, who)) });
    if (!d.luck && !d.feats) return;
    let live = true;
    session.history().then(
      (turns: TurnRecord<M, E>[]) => {
        if (!live) return;
        setReport((r) => ({ ...r, luck: attempt('luck', () => d.luck?.(turns, final, who)), feats: attempt('feats', () => d.feats?.(final, turns)) }));
      },
      () => undefined, // no history on this phone: the card simply has no luck report
    );
    return () => {
      live = false;
    };
  }, [settled, s.matchId, s.fair.finalState]);
  return report;
}

export class Boundary extends Component<{ children: ReactNode; onError?(): void; fallback?: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError(): { broken: boolean } {
    return { broken: true };
  }
  override componentDidCatch(err: unknown): void {
    console.error('[table] a game view crashed', err);
    this.props.onError?.();
  }
  override render(): ReactNode {
    if (!this.state.broken) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return <EmptyState compact title={STATES.crashed} action={<Button variant="secondary" onClick={() => this.setState({ broken: false })}>{STATES.reload}</Button>} />;
  }
}
