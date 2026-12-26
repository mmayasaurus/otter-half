// The sixty-second door (spec 3.1): what waits for me, what came back, and one big button.
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Brush, Images, MessageCircleMore, Settings } from 'lucide-react';
import { useNav } from '@/core/nav';
import { OfflineError, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, ListRow, Menu, PartnerGate, Screen, SegmentedControl, Sheet, Skeleton, toast } from '@/core/ui';
import { DrawingThumb, useStoredDrawingState } from '@/kits/party-canvas-kit';
import { useCustomCards } from '@/kits/party-deck-kit';
import { barnacle, notifyPartner } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import { COLL, DECK_ID, ID, MAX_FLOATING, SET_DEFAULT, SET_SIZES, TITLE } from '../config';
import { usePartnerNearby, usePartnerWho } from '../hooks/people';
import { useResting } from '../hooks/useResting';
import { wordOf } from '../logic/secret';
import { isOpen } from '../logic/set';
import type { RoundView, Tallies } from '../logic/types';
import { lobbyBuckets, monthBefore, utcMonth } from '../logic/views';
import { useDraft } from '../store/draft';
import { useMonths } from '../store/gallery';
import { useRounds } from '../store/rounds';
import { createSet, openSetOf, useSets } from '../store/sets';
import { RAFT, seenHere } from '../store/settle';
import { RunStrip } from '../ui/RunStrip';
import { SettingsSheet } from './SettingsSheet';

const doodles = (n: number): string => (n === 1 ? '1 doodle' : `${n} doodles`);

export function Lobby({ openLive = false }: { openLive?: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const who = usePartnerWho();
  const nearby = usePartnerNearby();
  const { online } = useConnection();
  const { rounds, loading } = useRounds();
  const { sets } = useSets();
  const { draft } = useDraft('easel');
  const { data: tallies } = useDoc<Tallies>(COLL.tallies, RAFT);
  const bottles = useCustomCards(DECK_ID);
  const months = useMemo(() => {
    const m = utcMonth(now());
    return [m, monthBefore(m)];
  }, []);
  const { rows } = useMonths(months);
  const ids = useMemo(() => [...rounds.map((r) => r.config.cardId), ...rows.map((r) => r.cardId)], [rounds, rows]);
  const { resting, loading: checking } = useResting(ids);
  const [settings, setSettings] = useState(false);
  const [live, setLive] = useState(openLive && nearby);

  const { forMe, cameBack, floating } = useMemo(() => lobbyBuckets(rounds, {
    resting,
    seen: new Set([...seenHere, ...rows.filter((r) => r.seen?.[me.id]).map((r) => r.id)]),
    openSets: new Set(sets.filter((s) => isOpen(s.set, now())).map((s) => s.id)),
  }), [rounds, rows, sets, resting, me.id]);
  // a round whose match has been tidied away can still be waiting to be seen in the gallery
  const back = useMemo(() => {
    const list = cameBack.map((r) => ({ id: r.id, at: r.finishedAt ?? 0 }));
    const known = new Set(rounds.map((r) => r.id));
    for (const r of rows) {
      if (r.drawer === me.id && !r.seen?.[me.id] && !seenHere.has(r.id) && !known.has(r.id) && !(r.cardId && resting.has(r.cardId))) list.push({ id: r.id, at: r.at });
    }
    return list.sort((a, b) => a.at - b.at);
  }, [cameBack, rows, rounds, resting, me.id]);
  const recent = useMemo(() => rows.slice(0, 10).map((r) => ({ id: r.id, solved: r.outcome === 'solved' })), [rows]);
  const openSet = openSetOf(sets);
  const full = floating.length >= MAX_FLOATING;
  const adrift = bottles.mine.filter((b) => b.dealtAt === undefined).length;
  const waiting = loading || checking;

  const bottleLine = [adrift ? `${adrift} of yours drifting` : '', bottles.partnerWaiting > 0 && partner ? `some from ${partner.name}` : ''].filter(Boolean).join(', ');

  return (
    <Screen title={TITLE} actions={<Menu label="More" items={[
      { label: 'Settings', icon: Settings, onSelect: () => setSettings(true) },
      { label: 'Gallery', icon: Images, onSelect: () => nav.go('/gallery') },
      { label: 'Bottles', icon: MessageCircleMore, onSelect: () => nav.go('/bottles') },
    ]} />}>
      <div className="flex flex-col gap-4">
        <HostLine text={barnacle.line('welcome', day.today())} />
        <RunStrip tallies={tallies} recent={recent} />
        {!online && <p className="text-center text-sm font-bold text-ink-2" role="status">Offline. You can draw; sending and guessing wait for a connection.</p>}
        {draft?.ready && (
          <Card variant="outline" padded="sm" onClick={() => nav.go('/draw')} data-testid="packed-note">
            <p className="font-bold text-ink">1 doodle packed and ready.</p>
            <p className="text-sm font-semibold text-ink-2">{online ? 'It is waiting on your easel.' : "It sends itself when you're back."}</p>
          </Card>
        )}
        {waiting && rounds.length > 0 && <Skeleton variant="card" height={104} />}
        {!waiting && forMe.length > 0 && (
          <Card tone="play" onClick={() => nav.go(`/m/${forMe[0]!.id}`)} data-testid="for-me" aria-label={`${doodles(forMe.length)} waiting for you. Open the first one.`}>
            <div className="flex items-center gap-4">
              <SealedBubble state="theirs" who={who} count={forMe.length} size="md" />
              <div className="min-w-0">
                <p className="font-display text-xl leading-tight text-ink">{doodles(forMe.length)} waiting for you</p>
                <p className="text-sm font-semibold text-ink-2">Three guesses. No rush.</p>
              </div>
            </div>
          </Card>
        )}
        {!waiting && back.length > 0 && (
          <Card onClick={() => nav.go(`/m/${back[0]!.id}`)} data-testid="came-back">
            <div className="flex items-center gap-4">
              <PartnerOtter who={who} mood="curious" size={48} silent />
              <div className="min-w-0">
                <p className="font-display text-xl leading-tight text-ink">{back.length} of yours came back</p>
                <p className="text-sm font-semibold text-ink-2">See what {who.name} made of it.</p>
              </div>
            </div>
          </Card>
        )}
        {openSet && (
          <Card tone="accent" onClick={() => nav.go(`/set/${openSet.id}`)} data-testid="live-row">
            <p className="font-display text-lg text-ink">Live doodles are on. Join in.</p>
          </Card>
        )}
        {full && !draft ? (
          <WaitingPanel headline="Five doodles are floating. That's a full tide." actions={[
            { label: 'Write a bottle', onPress: () => nav.go('/bottles') }, { label: 'Open the gallery', onPress: () => nav.go('/gallery') },
          ]} />
        ) : (
          <div className="flex flex-col gap-1.5">
            <Button block size="lg" icon={Brush} onClick={() => nav.go('/draw')}>{draft && (draft.pick !== undefined) ? 'Keep drawing' : 'Draw a doodle'}</Button>
            <p className="text-center text-sm font-semibold text-ink-2">{floating.length} of {MAX_FLOATING} floating</p>
          </div>
        )}
        {partner ? nearby && !openSet && (
          <Button block variant="secondary" icon="⚡" onClick={() => setLive(true)}>Play live with {partner.name}</Button>
        ) : <PartnerGate compact title="Guessing takes two" body="Draw, write bottles and look around meanwhile." />}
        {!waiting && floating.length > 0 && (
          <section aria-label="My floating doodles">
            <h2 className="mb-2 font-display text-lg text-ink">Still floating</h2>
            <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
              {floating.map((r) => <li key={r.id}><Floating round={r} onOpen={() => nav.go(`/m/${r.id}`)} /></li>)}
            </ul>
          </section>
        )}
        <Card padded={false}>
          <ListRow leading="🖼️" title="Gallery" subtitle={tallies?.rounds ? doodles(tallies.rounds) : 'Nothing on the wall yet'} chevron onClick={() => nav.go('/gallery')} />
          <ListRow leading="🍾" title="Bottles" subtitle={bottleLine || 'Write a word for the jar'} chevron onClick={() => nav.go('/bottles')} />
          <ListRow leading="⚙️" title="Settings" subtitle="Timer, replay, words" chevron onClick={() => setSettings(true)} />
        </Card>
      </div>
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
      {partner && <LiveSheet open={live} onClose={() => setLive(false)} partnerId={partner.id} />}
    </Screen>
  );
}

function Floating({ round, onOpen }: { round: RoundView; onOpen(): void }): ReactNode {
  const { ink, clue } = round.config;
  const { drawing } = useStoredDrawingState(ink?.coll ?? '', ink?.id);
  const word = wordOf(round) ?? '';
  return (
    <button type="button" onClick={onOpen} aria-label={`Open ${word}`} className="flex w-[4.75rem] flex-col items-center gap-1">
      {drawing ? <DrawingThumb drawing={drawing} size={72} alt="" />
        : <span className="grid size-[4.5rem] place-items-center overflow-hidden rounded-xl bg-surface-2 p-1 text-center text-xs font-bold text-ink-2">{clue?.[0] ?? '…'}</span>}
      <span className="w-full text-xs font-bold break-words text-ink-2">{word}</span>
    </button>
  );
}

function LiveSheet({ open, onClose, partnerId }: { open: boolean; onClose(): void; partnerId: string }) {
  const nav = useNav();
  const me = useMe();
  const { online } = useConnection();
  const [size, setSize] = useState<number>(SET_DEFAULT);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setBusy(false); }, [open]);
  const start = async (): Promise<void> => {
    setBusy(true);
    try {
      const made = await createSet({ me: me.id, partner: partnerId, first: me.id, rounds: size });
      if (made.created) void notifyPartner({ id: made.id, moduleId: ID }, 'invite', 'Live doodles are starting. Come and draw.').catch((e: unknown) => console.warn('[party-doodle] the invite did not go out', e));
      onClose();
      nav.go(`/set/${made.id}`);
    } catch (e) {
      if (!(e instanceof OfflineError)) console.warn('[party-doodle] live set', e);
      toast('Live doodles need a connection.', { tone: 'warn' });
      setBusy(false);
    }
  };
  return (
    <Sheet open={open} onClose={onClose} title="Play live" description="One draws, the other guesses while the ink is wet. Then you swap."
      footer={<Button block size="lg" loading={busy} disabled={!online} onClick={() => void start()}>Start</Button>}>
      <SegmentedControl label="How many doodles" value={size} onChange={setSize} options={SET_SIZES.map((n) => ({ value: n as number, label: String(n), ariaLabel: `${n} doodles` }))} />
      <p className="mt-3 text-center text-sm font-semibold text-ink-2">{size} doodles, {size / 2} each</p>
    </Sheet>
  );
}
