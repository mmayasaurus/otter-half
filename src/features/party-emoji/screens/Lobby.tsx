// The lobby: into a glyph in one tap (spec 3.1).
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, ListRow, Menu, PartnerGate, Screen, Skeleton, formatDate, toast } from '@/core/ui';
import { useCustomCards } from '@/kits/party-deck-kit';
import { barnacle, notifyPartner } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter } from '@/kits/party-stage-kit';
import { COLL, DECK_ID, ID, MAX_FLOATING, RAFT, TITLE } from '../config';
import { categoryLabel } from '../content/deck';
import { labelOf } from '../content/keyboard';
import { MUTTERS } from '../content/lines';
import { usePartnerHere, useWho } from '../hooks/people';
import { useRecentMonths } from '../hooks/useBackground';
import { useResting } from '../hooks/useResting';
import { triesLeft, triesText, worthNow } from '../logic/game';
import { homecoming, titleOf } from '../logic/shelf';
import { throwback, throwbackMonths } from '../logic/throwback';
import type { GlyphRound, ShelfRow, Tallies } from '../logic/types';
import { cardOf, floatingOf, isResting, useDraft } from '../store/desk';
import { closeThrowback, throwbackClosed } from '../store/device';
import { useRounds } from '../store/rounds';
import { seenHere, useMonths } from '../store/shelf';
import { openTrade, startTrade, useTrades } from '../store/trades';
import { RunCard } from '../ui/RunCard';
import { InfoSheets } from './SettingsSheet';
import type { SheetId } from './SettingsSheet';

const glyphs = (n: number): string => `${n} ${n === 1 ? 'glyph' : 'glyphs'}`;

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const who = useWho();
  const inApp = usePartnerHere();
  const { online } = useConnection();
  const { rounds, loading } = useRounds();
  const { trades } = useTrades();
  const { draft } = useDraft('desk');
  const { data: tallies, loading: counting } = useDoc<Tallies>(COLL.tallies, RAFT);
  const { mine: bottles, partnerWaiting } = useCustomCards(DECK_ID);
  const { rows } = useMonths(useRecentMonths());
  const active = useMemo(() => rounds.filter((r) => r.status === 'active'), [rounds]);
  const { resting, loading: checking } = useResting(useMemo(() => [...active.map(cardOf), ...rows.map((r) => r.card)], [active, rows]));
  const [sheet, setSheet] = useState<SheetId | null>(null);
  const [starting, setStarting] = useState(false);

  const waiting = loading || (checking && active.length > 0);
  const forMe = useMemo(() => (waiting ? [] : active.filter((r) => !r.iMade && !isResting(r, resting)).sort((a, b) => a.startedAt - b.startedAt)), [waiting, active, resting]);
  const mine = useMemo(() => (waiting ? [] : active.filter((r) => r.iMade && !isResting(r, resting)).sort((a, b) => b.startedAt - a.startedAt)), [waiting, active, resting]);
  const floating = floatingOf(rounds, resting).length;
  const home = useMemo(() => homecoming(rows, me.id, now()).fresh.filter((r) => !seenHere.has(r.id) && !(r.card && resting.has(r.card))), [rows, me.id, resting]);
  const trade = openTrade(trades, now());
  const adrift = bottles.filter((b) => b.dealtAt === undefined).length;
  const first = !counting && !tallies?.rounds && rounds.length === 0;
  const primary = forMe.length === 0 ? 'primary' : 'secondary';

  const begin = async (): Promise<void> => {
    setStarting(true);
    try {
      const t = await startTrade({ me: me.id });
      if (t.created) void notifyPartner({ id: t.id, moduleId: ID }, 'invite', 'Emoji for emoji? A trade is open.').catch((e: unknown) => console.warn('[party-emoji] the invite did not go out', e));
      nav.go(`/set/${t.id}`);
    } catch (e) {
      if (!(e instanceof OfflineError)) console.warn('[party-emoji] trade', e);
      toast('A trade needs a connection to start.', { tone: 'warn' });
      setStarting(false);
    }
  };

  return (
    <Screen title={TITLE} actions={<Menu label="More" items={[
      { label: 'How it works', onSelect: () => setSheet('how') }, { label: 'Comfort', onSelect: () => setSheet('comfort') }, { label: 'Settings', onSelect: () => setSheet('settings') },
    ]} />}>
      <div className="flex flex-col gap-4">
        {counting ? <Skeleton variant="card" height={92} /> : <RunCard tallies={tallies} />}
        {first && <HostLine text="Pick a phrase, spell it in emoji, see what your otter half makes of it." />}
        {!online && <p className="text-center text-sm font-bold text-ink-2" role="status">Offline. You can make a glyph; sending and guessing wait for a connection.</p>}
        {loading && <><Skeleton variant="card" height={72} /><Skeleton variant="card" height={72} /></>}

        {home.length > 0 && (
          <Card tone="accent" onClick={() => nav.go(`/m/${home[0]!.id}`)} data-testid="came-home">
            <span className="flex items-center gap-3">
              <PartnerOtter who={who(partner?.id)} mood="curious" size={44} silent />
              <span className="min-w-0">
                <span className="block font-display text-lg leading-tight text-ink">{glyphs(home.length)} came home</span>
                <span className="block text-sm font-semibold text-ink-2">See what became of {home.length === 1 ? 'it' : 'them'}.</span>
              </span>
            </span>
          </Card>
        )}
        {forMe.length > 0 && (
          <Rows title="For you" testId="for-you">
            {forMe.map((r) => <Row key={r.id} round={r} onOpen={() => nav.go(`/m/${r.id}`)}
              line={[`Worth ${worthNow(r.state)}`, categoryLabel(r.state.cat), r.state.guesses.length ? triesText(triesLeft(r.state)) : ''].filter(Boolean).join(' · ')} />)}
          </Rows>
        )}

        {draft?.ready ? (
          <Card variant="outline" onClick={() => nav.go('/make')} data-testid="packed-note">
            <p className="font-bold text-ink">{online && floating >= MAX_FLOATING ? 'Packed and ready. It goes out as soon as there is a free place.' : 'Packed and ready. It goes out when you are back online.'}</p>
          </Card>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Button block size="lg" variant={primary} onClick={() => nav.go('/make')}>{draft?.pick ? 'Back to your glyph' : 'Make a glyph'}</Button>
            {forMe.length === 0 && !first && !waiting && <Mutter seed={`${day.today()}:${me.id}`} />}
          </div>
        )}

        {!partner ? <PartnerGate compact title="Reading takes a second otter" body="Make a glyph and write bottles meanwhile. They will keep." />
          : trade ? (
            <Card tone="play" data-testid="trade-open">
              <div className="flex items-center justify-between gap-3">
                <p className="font-display text-lg leading-tight text-ink">A trade is under way</p>
                <Button size="sm" onClick={() => nav.go(`/set/${trade.id}`)}>Join</Button>
              </div>
            </Card>
          ) : inApp && (
            <Card tone="play" data-testid="trade-offer">
              <div className="flex items-center gap-3">
                <PartnerOtter who={partner} mood="delighted" size={44} silent />
                <p className="min-w-0 flex-1 font-semibold text-ink"><span className="font-extrabold">{partner.name}</span> is here. Trade two each?</p>
              </div>
              <Button block className="mt-3" variant="secondary" loading={starting} disabled={!online} onClick={() => void begin()}>Start a trade</Button>
            </Card>
          )}

        {mine.length > 0 && (
          <Rows title="Out there" testId="out-there">
            {mine.map((r) => <Row key={r.id} round={r} onOpen={() => nav.go(`/m/${r.id}`)} line={r.state.guesses.length ? triesText(triesLeft(r.state)) : 'Floating'} />)}
          </Rows>
        )}
        <Throwback months={tallies?.months} />
        <Card padded={false}>
          <ListRow leading="🐚" title="Shelf" subtitle={tallies?.rounds ? glyphs(tallies.rounds) : 'Solved glyphs wash up here'} onClick={() => nav.go('/shelf')} />
          <ListRow leading="🍾" title="Phrases in bottles" clamp={false} onClick={() => nav.go('/bottles')}
            subtitle={[adrift ? `${adrift} of yours waiting` : '', partnerWaiting > 0 && partner ? `some from ${partner.name}` : ''].filter(Boolean).join(', ') || 'Something only the two of you would get'} />
        </Card>
      </div>
      <InfoSheets open={sheet} onClose={() => setSheet(null)} />
    </Screen>
  );
}

function Rows({ title, testId, children }: { title: string; testId: string; children: ReactNode }) {
  return (
    <section aria-label={title} data-testid={testId}>
      <h2 className="mb-2 font-display text-lg text-ink">{title}</h2>
      <Card padded={false}>{children}</Card>
    </section>
  );
}

function Row({ round, line, onOpen }: { round: GlyphRound; line: string; onOpen(): void }) {
  const { glyph, spares } = round.state;
  return (
    <ListRow onClick={onOpen} title={<span className="text-2xl leading-normal tracking-wide" role="img" aria-label={[...glyph, ...spares].map(labelOf).join(', ')}>{[...glyph, ...spares].join('')}</span>} subtitle={line} />
  );
}

/** Barnacle fills the quiet with three emoji of his own. */
function Mutter({ seed }: { seed: string }) {
  const three = barnacle.pick(seed, MUTTERS);
  return <p className="text-sm font-semibold text-ink-2">Barnacle mutters <span role="img" aria-label={three.map(labelOf).join(', ')} className="text-lg">{three.join('')}</span></p>;
}

/** One old glyph a day: do you still know it? (spec 4.9) */
function Throwback({ months }: { months?: readonly string[] }) {
  const me = useMe();
  const today = day.today();
  const list = useMemo(() => throwbackMonths(months ?? [], today, me.id), [months, today, me.id]);
  const { rows, loading } = useMonths(list);
  const [closed, setClosed] = useState(() => throwbackClosed(today));
  const { resting, loading: checking } = useResting(useMemo(() => rows.map((r) => r.card), [rows]));
  // picked once, so that a late change on the shelf does not swap it under the thumb
  const [picked, setPicked] = useState<ShelfRow | null>(null);
  const pick = useMemo(() => (loading || checking ? null : throwback(rows.filter((r) => !(r.card && resting.has(r.card))), today, me.id, now())), [loading, checking, rows, resting, today, me.id]);
  if (pick && !picked) setPicked(pick);
  return closed || !picked ? null : <OldGlyph row={picked} onClose={() => { closeThrowback(today); setClosed(true); }} />;
}

function OldGlyph({ row, onClose }: { row: ShelfRow; onClose(): void }) {
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const answer = (line: string) => (): void => {
    toast(line, { icon: '🐚' });
    onClose();
  };
  return (
    <section aria-label="From the shelf" data-testid="throwback">
      <h2 className="mb-2 font-display text-lg text-ink">From the shelf</h2>
      {open ? (
        <Card>
          <motion.div initial={still ? { opacity: 0 } : { rotateX: 80, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: still ? 0.12 : 0.35 }} className="flex flex-col items-center gap-3 text-center">
            <span className="text-3xl" role="img" aria-label={row.glyph.map(labelOf).join(', ')}>{row.glyph.join('')}</span>
            <p className="font-display text-xl text-ink">{titleOf(row)}</p>
            <p className="text-sm font-semibold text-ink-2">{formatDate(row.at)}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={answer('Of course you did.')}>Knew it</Button>
              <Button size="sm" variant="secondary" onClick={answer('Good as new, then.')}>No idea</Button>
            </div>
          </motion.div>
        </Card>
      ) : (
        <Card onClick={() => { sfx.play('flip'); setOpen(true); }}>
          <span className="flex flex-col items-center gap-1 text-center">
            <span className="text-3xl" role="img" aria-label={row.glyph.map(labelOf).join(', ')}>{row.glyph.join('')}</span>
            <span className="font-semibold text-ink-2">Do you still know it?</span>
          </span>
        </Card>
      )}
    </section>
  );
}
