// /set/:id: the same number of glyphs from each side, made at the same time (spec 3.6, 4.10). The view follows the
// documents; the set only frames ordinary glyphs.
import { useEffect, useMemo, useRef, useState } from 'react';
import { haptics, prefersReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { Button, Menu, PartnerGate, confirmDialog, toast } from '@/core/ui';
import { leaveTo } from '@/kits/party-play-kit';
import { PartnerOtter, SessionShell, SummaryCard, WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import type { PartnerState } from '@/kits/party-stage-kit';
import { COLL, RAFT, TITLE, TRADE_PATIENCE_MS } from '../config';
import { useDesk } from '../hooks/useDesk';
import { useResting } from '../hooks/useResting';
import { labelOf } from '../content/keyboard';
import { newestFirst, titleOf, utcMonth } from '../logic/shelf';
import { partnerTask, tradeSlots, tradeSummary, tradeView } from '../logic/trade';
import type { TradeSlot } from '../logic/trade';
import type { GlyphRound, ShelfRow, Tallies, TradeSet } from '../logic/types';
import { cardOf, isResting } from '../store/desk';
import { playGlyph, useRounds } from '../store/rounds';
import { finishForMe, useMonths } from '../store/shelf';
import { callOffTwins, closeTrade, endTrade, useTrade } from '../store/trades';
import { Desk } from '../ui/Desk';
import { GuessPanel } from '../ui/GuessPanel';
import { DriftedAway, GlyphSkeleton, plainFrame } from '../ui/Page';
import type { Frame } from '../ui/Page';
import { ResultCard, provisional } from '../ui/ResultCard';

const oops = (e: unknown): void => {
  if (!(e instanceof OfflineError)) console.warn('[party-emoji] trade', e);
  toast('That needs a connection. Try again in a moment.', { tone: 'warn', key: 'glyph-trade' });
};
const DOING = { making: 'is making one', guessing: 'is guessing yours', done: 'is done' } as const;

export function TradeScreen({ id }: { id: string }) {
  const { status, set } = useTrade(id);
  const partner = usePartner();
  if (!partner) return plainFrame({ children: <PartnerGate title="A trade takes two" /> });
  if (status === 'loading') return plainFrame({ children: <GlyphSkeleton /> });
  if (!set) return plainFrame({ children: <DriftedAway title="This trade has drifted off." body="Its glyphs are on the shelf, or still floating." /> });
  return <Trade key={id} id={id} set={set} />;
}

function Trade({ id, set }: { id: string; set: TradeSet }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner()!;
  const { rounds, loading } = useRounds();
  const months = useMemo(() => [...new Set([utcMonth(set.createdAt), utcMonth(now())])], [set.createdAt]);
  const { rows, loading: shelving } = useMonths(months);
  const people = useMemo(() => [me.id, partner.id].sort(), [me.id, partner.id]);
  const { slots, extra } = useMemo(() => tradeSlots(id, set, rounds, rows, people), [id, set, rounds, rows, people]);
  const { resting } = useResting(useMemo(() => rounds.filter((r) => r.config.set === id).map(cardOf), [rounds, id]));
  const view = tradeView(set, slots, me.id);

  const twins = extra.filter((r) => r.iMade && r.status === 'active').map((r) => r.id).join(' ');
  const twinRounds = useRef(extra);
  useEffect(() => { twinRounds.current = extra; });
  useEffect(() => { if (twins) void callOffTwins(twinRounds.current).catch(oops); }, [twins]);

  // the glyph in my hands stays until I move on, also after its last guess
  const [held, setHeld] = useState<string | null>(null);
  const next = view.view === 'guess' ? view.id : null;
  const heldRound = rounds.find((r) => r.id === held);
  const over = held !== null && (!heldRound || heldRound.status === 'abandoned' || heldRound.state.outcome === 'dropped');
  if (over) setHeld(null);
  else if (held === null && next !== null) setHeld(next);
  // a card that was put to rest slips away without a word
  const rests = heldRound && heldRound.status === 'active' && isResting(heldRound, resting) ? heldRound.id : null;
  useEffect(() => { if (rests) void playGlyph(rests, { k: 'drop' }); }, [rests]);

  const task = partnerTask(slots, me.id);
  const made = slots.filter((s) => s.maker === me.id && s.id).length;
  const guessed = slots.filter((s) => s.maker !== me.id && s.outcome !== null).length;
  const showing = heldRound && heldRound.state.outcome !== null;
  const step = Math.min(2 * set.each - 1, made + guessed - (showing ? 1 : 0));
  const summary = view.view === 'summary' && !heldRound;

  const finish = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Finish the trade here?', body: 'Glyphs that are still floating wait in the lobby.', confirmLabel: 'Finish here' })) await endTrade(id).catch(oops);
  };
  const state: PartnerState = task === 'done' ? 'sealed' : 'thinking';
  const frame: Frame = ({ fills, children, title, menu, footer }) => (
    <SessionShell title={title ?? TITLE} me={me} partner={partner} partnerState={summary ? undefined : state} step={summary ? undefined : step} steps={summary ? undefined : 2 * set.each}
      menu={menu ?? (summary ? undefined : <Menu label="More" items={[{ label: 'Finish here', onSelect: () => void finish() }]} />)} footer={footer} onExit={() => (set.launch ? leaveTo(set.launch.returnTo) : nav.back())}>
      {!fills && !summary && <p className="text-center text-sm font-semibold text-ink-2" data-testid="partner-task"><span className="font-extrabold text-ink">{partner.name}</span> {DOING[task]}</p>}
      {children}
    </SessionShell>
  );

  if (loading || shelving) return frame({ children: <GlyphSkeleton /> });
  if (heldRound) {
    const n = guessed + (showing ? 0 : 1);
    if (!showing) return <GuessPanel key={heldRound.id} round={heldRound} play={(m) => playGlyph(heldRound.id, m)} frame={frame} label={`${n} of ${set.each}`} />;
    return frame({
      footer: <Button block size="lg" onClick={() => setHeld(null)}>Next</Button>,
      children: <ResultCard key={heldRound.id} compact round={heldRound} row={rows.find((r) => r.id === heldRound.id)} />,
    });
  }
  if (view.view === 'summary') return <Summary id={id} set={set} slots={slots} rounds={rounds} rows={rows} people={people} frame={frame} />;
  if (view.view === 'make') return <MakeSlot key={view.slot} id={id} set={set} slot={view.slot} frame={frame} />;
  return <Wait id={id} name={partner.name} task={task} frame={frame} />;
}

function MakeSlot({ id, set, slot, frame }: { id: string; set: TradeSet; slot: number; frame: Frame }) {
  const [sending, setSending] = useState(false);
  const ref = useMemo(() => ({ set: id, slot }), [id, slot]);
  const desk = useDesk('trade', { trade: ref, categories: set.cats, enabled: !sending });
  const send = async (): Promise<void> => {
    setSending(true);
    haptics.medium();
    partySfx.seal();
    if (!prefersReducedMotion()) await new Promise((done) => setTimeout(done, 380));
    const r = await desk.send();
    if (r.status === 'sent') return; // the glyph takes its slot and this view makes way
    if (r.status === 'packed') desk.unpack();
    toast(r.status === 'packed' ? 'A trade needs a connection. Your glyph is kept.' : 'That did not go out. Give it another go.', { tone: 'warn', key: 'glyph-trade' });
    setSending(false);
  };
  return <Desk desk={desk} sending={sending} onSend={() => void send()} frame={(parts) => frame({ ...parts, title: `Glyph ${slot} of ${set.each}`, menu: undefined })} />;
}

function Wait({ id, name, task, frame }: { id: string; name: string; task: ReturnType<typeof partnerTask>; frame: Frame }) {
  const nav = useNav();
  const [patient, setPatient] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setPatient(false), TRADE_PATIENCE_MS);
    return () => clearTimeout(t);
  }, []);
  const partner = usePartner();
  return frame({
    children: (
      <div className="flex flex-col items-center gap-5 pt-4" data-testid="trade-wait">
        {partner && <PartnerOtter who={partner} mood="curious" size={96} />}
        <div className="w-full">
          <WaitingPanel headline={task === 'making' ? `${name} is still picking emoji` : `${name} has yours in both paws`} actions={[
            { label: 'Write a phrase for later', onPress: () => nav.go('/bottles') }, { label: 'Look at the shelf', onPress: () => nav.go('/shelf') },
            ...(patient ? [] : [{ label: 'Finish here', onPress: () => void endTrade(id).catch(oops) }]),
          ]} />
        </div>
      </div>
    ),
  });
}

function Summary({ id, set, slots, rounds, rows, people, frame }: {
  id: string; set: TradeSet; slots: TradeSlot[]; rounds: GlyphRound[]; rows: ShelfRow[]; people: string[]; frame: Frame;
}) {
  const nav = useNav();
  const me = useMe();
  const { online, syncing } = useConnection();
  const { data: tallies } = useDoc<Tallies>(COLL.tallies, RAFT);
  const { solved, of, points } = tradeSummary(slots);
  const played = useMemo(() => slots.flatMap((s): ShelfRow[] => {
    const round = rounds.find((r) => r.id === s.id);
    const row = rows.find((r) => r.id === s.id) ?? (round ? provisional(round) : null);
    return row && s.outcome !== null && s.outcome !== 'dropped' ? [row] : [];
  }).sort((a, b) => -newestFirst(a, b)), [slots, rounds, rows]);

  // both phones close the trade; the glyphs have paid, or pay now that I see them here
  const latest = useRef({ set, slots, people });
  useEffect(() => { latest.current = { set, slots, people }; });
  const told = useRef(false);
  const ready = online && !syncing;
  useEffect(() => {
    if (!ready || told.current) return;
    told.current = true;
    closeTrade(id, latest.current.set, latest.current.slots, latest.current.people).catch((e: unknown) => {
      told.current = false;
      if (!(e instanceof OfflineError)) console.warn('[party-emoji] the trade could not be closed yet', e);
    });
  }, [ready, id]);
  useEffect(() => { for (const r of played) if (!r.pending && !r.seen?.[me.id]) void finishForMe(r, me.id); }, [played, me.id]);

  const { launch } = set;
  const settled = played.every((r) => !r.pending);
  return frame({
    children: (
      <div data-testid="trade-summary">
        <SummaryCard title={of ? `${solved} of ${of} solved` : 'Nothing solved this time'}
          lines={[...(points ? [`+${points} ${points === 1 ? 'point' : 'points'}`] : []), ...(settled && tallies ? [tallies.run ? `Run of ${tallies.run}` : `Fresh run · Longest ${tallies.best}`] : [])]}
          primary={launch ? { label: 'Back to Moonpath', onPress: () => leaveTo(launch.returnTo) } : { label: `Back to ${TITLE}`, onPress: () => nav.go('/', { replace: true }) }}>
          <ul className="flex flex-col gap-2" aria-label="The glyphs of this trade">
            {played.map((r) => (
              <li key={r.id}>
                <button type="button" disabled={r.pending} onClick={() => nav.go(`/g/${r.month}/${r.id}`)} className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-left">
                  <span className="flex-none text-xl" role="img" aria-label={r.glyph.map(labelOf).join(', ')}>{r.glyph.join('')}</span>
                  <span className="min-w-0 flex-1 text-sm leading-tight font-bold text-ink">{titleOf(r)}</span>
                  <span className="flex-none text-xs font-extrabold text-ink-2">{r.outcome === 'solved' ? `+${r.points}` : 'got away'}</span>
                </button>
              </li>
            ))}
          </ul>
        </SummaryCard>
      </div>
    ),
  });
}
