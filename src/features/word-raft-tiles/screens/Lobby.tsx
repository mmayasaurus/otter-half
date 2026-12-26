// Whose turn is it, everywhere; and always something to do.
import { CircleHelp, CloudOff, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useNav } from '@/core/nav';
import { useStats } from '@/core/services';
import { db, useCollection, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, Chip, EmptyState, IconButton, ListRow, PartnerGate, Screen, Section, Skeleton, TimeAgo } from '@/core/ui';
import { VouchInbox, useHowTo } from '@/kits/word-play-kit';
import { BOT_LEVELS, finalScores } from '@/kits/word-tiles-kit';
import type { BotLevel } from '@/kits/word-tiles-kit';
import { HowTo } from '../components/HowTo';
import { MiniBoard } from '../components/MiniBoard';
import { RaftScene } from '../components/art';
import { COLL, FINISHED_ROWS, MODULE, RAFT_ROW } from '../config';
import { copy, plural } from '../data/copy';
import { deedOf, ratingOf } from '../game/defs';
import type { RecapDoc } from '../game/recap';
import type { SoloDoc, SoloLogDoc } from '../game/solo';
import { BOT, other, outcomeWord, sortForLobby } from '../game/view';
import type { GameView } from '../game/view';
import { device } from '../hooks/device';
import { usePlayers, useSoloDoc, viewOfPartnerGame, viewOfSolo } from '../hooks/useGame';
import type { Player } from '../hooks/useGame';
import { gamePath, knownMatchIds, usePartnerGames } from '../platform/match';
import type { PartnerGame } from '../platform/match';
import type { RaftRecordsDoc, RecordsDoc } from '../platform/report';

const botName = (level: BotLevel): string => BOT_LEVELS.find((b) => b.level === level)!.name;

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { active, finished, loading } = usePartnerGames();
  const { doc: solo } = useSoloDoc();
  const { docs: log } = useCollection<SoloLogDoc>(COLL.soloLog);
  const howTo = useHowTo(MODULE);
  const seatsOf = usePlayers();
  const { mine, waiting } = useMemo(() => sortForLobby(active), [active]);
  const soloActive = solo?.status === 'active' ? solo : null;
  useTidyUp({ active, finished, solo, log: log.map((d) => d.id), ready: !loading });

  const text = copy.lobby;
  const past = useMemo(
    () => [
      ...finished.map((game) => ({ at: game.finishedAt ?? game.updatedAt, game })),
      ...log.map((d) => ({ at: d.data.finishedAt, solo: d.data, id: d.id })),
    ].sort((a, b) => b.at - a.at).slice(0, FINISHED_ROWS),
    [finished, log],
  );
  const empty = active.length === 0 && !soloActive && past.length === 0;
  const card = (game: PartnerGame) => <GameCard key={game.id} game={game} meId={me.id} players={seatsOf(game.players)} onOpen={() => nav.go(gamePath(game.kind, game.id))} />;

  return (
    <Screen title={copy.title} actions={<IconButton label={copy.menu.howTo} icon={CircleHelp} onClick={howTo.show} />}>
      <div className="flex flex-col gap-6">
        {!online && <Chip icon={CloudOff}>{text.offline}</Chip>}
        {loading && empty ? <Skeleton variant="card" height={110} /> : empty ? (
          <div className="pt-4">
            <RaftScene players={seatsOf([me.id, partner?.id ?? BOT], 1)} winner="draw" word={null} />
            <EmptyState
              compact title={text.empty} body={text.emptyBody}
              action={<div className="flex flex-col gap-2"><Button onClick={() => nav.go('/new')}>{text.newGame}</Button><Button variant="secondary" onClick={() => nav.go('/new/solo')}>{text.playOtter}</Button></div>}
            />
          </div>
        ) : null}
        {partner ? (
          <>
            {mine.length > 0 && <Section title={text.yourTurn} data-testid="your-turn"><div className="flex flex-col gap-3">{mine.map(card)}</div></Section>}
            {waiting.length > 0 && <Section title={text.waiting(partner.name)} data-testid="waiting-on"><div className="flex flex-col gap-3">{waiting.map(card)}</div></Section>}
          </>
        ) : <PartnerGate compact title={text.gateTitle} body={text.gateBody} />}
        {soloActive && <Section title={text.solo}><SoloCard doc={soloActive} meId={me.id} onOpen={() => nav.go('/solo')} /></Section>}
        {!empty && <Button block size="lg" icon={Plus} onClick={() => nav.go('/new')}>{text.newGame}</Button>}
        <VouchInbox />
        <Records />
        {past.length > 0 && (
          <Section title={text.finished} data-testid="finished">
            <Card padded={false}>
              {past.map((row) => ('game' in row
                ? <FinishedRow key={row.game.id} game={row.game} meId={me.id} players={seatsOf(row.game.players)} at={row.at} onOpen={() => nav.go(gamePath(row.game.kind, row.game.id))} />
                : <SoloRow key={row.id} row={row.solo} onOpen={solo?.gameId === row.id ? () => nav.go('/solo') : undefined} />))}
            </Card>
          </Section>
        )}
      </div>
      <HowTo open={howTo.open} onClose={howTo.hide} />
    </Screen>
  );
}

/** Drafts of games that are over, and stories of games that no longer exist. */
function useTidyUp(o: { active: PartnerGame[]; finished: PartnerGame[]; solo: SoloDoc | undefined; log: string[]; ready: boolean }): void {
  const done = useRef(false);
  useEffect(() => {
    if (!o.ready || done.current) return;
    const timer = setTimeout(() => {
      done.current = true;
      const soloId = o.solo?.gameId;
      const active = new Set([...o.active.map((g) => g.id), ...(o.solo?.status === 'active' && soloId ? [soloId] : [])]);
      const shown = new Set([...active, ...o.finished.map((g) => g.id), ...(soloId ? [soloId] : [])]);
      void device.tidy(active, shown);
      void (async () => {
        const [known] = await Promise.all([knownMatchIds(), db.load(COLL.recaps), db.load(COLL.soloLog)]);
        if (!known) return;
        for (const d of db.list<RecapDoc>(COLL.recaps)) {
          const gone = d.data.kind === 'solo' ? d.id !== soloId && !o.log.includes(d.id) : !known.has(d.id);
          if (gone) await db.del(COLL.recaps, d.id);
        }
      })().catch((error: unknown) => console.warn(`${MODULE}: tidying up has to wait`, error));
    }, 2500);
    return () => clearTimeout(timer);
  });
}

function scoreLine(view: GameView, players: readonly [Player, Player], final = false): string {
  const { state, mySeat, kind, stored } = view;
  const scores = final && view.resignedBy === null ? finalScores(state).scores : state.scores;
  if (kind === 'coop') {
    const shared = final ? (finalScores(state).shared ?? 0) : scores[0] + scores[1];
    return `${copy.build.together} ${shared}${stored.par === undefined ? '' : ` · par ${stored.par}`}`;
  }
  return `You ${scores[mySeat]} · ${players[other(mySeat)].name} ${scores[other(mySeat)]}`;
}

function GameCard({ game, meId, players, onOpen }: { game: PartnerGame; meId: string; players: readonly [Player, Player]; onOpen(): void }) {
  const view = useMemo(() => viewOfPartnerGame(game, meId), [game, meId]);
  const readable = typeof view === 'object';
  const last = readable ? view.state.history.at(-1) : undefined;
  const mover = last && players[last.seat];
  return (
    <Card padded onClick={onOpen} className={game.myTurn ? '' : 'opacity-85'} data-testid="game-card">
      <div className="flex items-center gap-3">
        {readable ? <MiniBoard state={view.state} size={58} /> : <span className="text-3xl" aria-hidden="true">🪵</span>}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-display text-lg font-semibold text-ink">{game.name}</span>
            <Badge tone={game.kind === 'coop' ? 'together' : 'play'}>{copy.mode[game.kind]}</Badge>
          </div>
          {readable ? (
            <>
              <p className="truncate text-sm text-ink-2">
                {last && mover ? <>{copy.lobby.played(mover.me ? 'You' : mover.name, deedOf(last))}{game.lastMoveAt !== null && <> · <TimeAgo ts={game.lastMoveAt} /></>}</> : copy.lobby.fresh(players[view.state.turn])}
              </p>
              <p className="flex justify-between gap-2 text-sm font-bold text-ink"><span className="truncate">{scoreLine(view, players)}</span><span className="flex-none font-semibold text-ink-2">{copy.lobby.bag(view.state.bagCount)}</span></p>
            </>
          ) : <p className="text-sm font-bold text-ink-2">{view === 'unsupported' ? copy.trouble.unsupportedShort : copy.trouble.tangled}</p>}
        </div>
      </div>
    </Card>
  );
}

function SoloCard({ doc, meId, onOpen }: { doc: SoloDoc; meId: string; onOpen(): void }) {
  const view = useMemo(() => viewOfSolo(doc, meId), [doc, meId]);
  const readable = typeof view === 'object';
  const bot = botName(doc.level);
  const line = readable ? copy.lobby.soloLine(bot, view.state.scores[view.mySeat], view.state.scores[other(view.mySeat)]) : copy.trouble.unsupportedShort;
  return (
    <Card padded onClick={onOpen} data-testid="solo-card">
      <div className="flex items-center gap-3">
        {readable && <MiniBoard state={view.state} size={58} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold text-ink">{doc.name}</p>
          <p className="truncate text-sm font-bold text-ink">{line}</p>
          {readable && <p className="text-sm text-ink-2">{view.myTurn ? copy.turn.mine : copy.turn.theirs(bot)}</p>}
        </div>
      </div>
    </Card>
  );
}

function FinishedRow({ game, meId, players, at, onOpen }: { game: PartnerGame; meId: string; players: readonly [Player, Player]; at: number; onOpen(): void }) {
  const view = viewOfPartnerGame(game, meId);
  if (typeof view === 'string') return <ListRow title={game.name} subtitle={copy.trouble.unsupportedShort} onClick={onOpen} />;
  const { state, mySeat, resignedBy, kind, stored } = view;
  const final = finalScores(state);
  const rating = kind === 'coop' ? ratingOf(final, stored.par) : null;
  const outcome = resignedBy !== null ? (resignedBy === mySeat ? 'loss' : 'win') : final.winner === 'draw' || final.winner === null ? 'draw' : final.winner === mySeat ? 'win' : 'loss';
  const word = kind === 'coop' ? (resignedBy !== null ? copy.trouble.away : rating ? copy.result.rating[rating] : copy.turn.over)
    : outcomeWord(outcome, Math.abs(final.scores[0] - final.scores[1]), players[other(mySeat)].name, resignedBy !== null);
  return <ListRow title={game.name} subtitle={<>{copy.mode[kind]} · {scoreLine(view, players, true)} · <TimeAgo ts={at} /></>} trailing={<span className="text-sm font-bold text-ink-2">{word}</span>} onClick={onOpen} />;
}

function SoloRow({ row, onOpen }: { row: SoloLogDoc; onOpen: (() => void) | undefined }) {
  const [mine, theirs] = row.humanSeat === 0 ? row.scores : [row.scores[1], row.scores[0]];
  const bot = botName(row.level);
  return <ListRow title={row.name} subtitle={<>{copy.lobby.soloLine(bot, mine, theirs)} · <TimeAgo ts={row.finishedAt} /></>} trailing={<span className="text-sm font-bold text-ink-2">{outcomeWord(row.outcome, Math.abs(mine - theirs), bot, false)}</span>} onClick={onOpen} />;
}

function Records() {
  const me = useMe();
  const partner = usePartner();
  const { h2h } = useStats(MODULE);
  const { data: mine } = useDoc<RecordsDoc>(COLL.records, me.id);
  const { data: theirs } = useDoc<RecordsDoc>(COLL.records, partner?.id ?? null);
  const { data: raft } = useDoc<RaftRecordsDoc>(COLL.records, RAFT_ROW);
  const { labels } = copy.lobby;
  const both = [{ name: 'You', r: mine }, ...(partner ? [{ name: partner.name, r: theirs }] : [])];
  const each = (read: (r: RecordsDoc) => string | null) => both.flatMap(({ name, r }) => {
    const value = r && read(r);
    return value ? [`${name}: ${value}`] : [];
  }).join(' · ');
  const rows = [
    [labels.h2h, partner && h2h.plays > 0 ? `You ${h2h.me} · ${partner.name} ${h2h.partner}${h2h.draws > 0 ? ` · ${plural(h2h.draws, 'draw')}` : ''}` : ''],
    [labels.turn, each((r) => (r.bestTurn ? `${r.bestTurn.word.toUpperCase()} ${r.bestTurn.score}` : null))],
    [labels.longest, each((r) => r.longest?.word.toUpperCase() ?? null)],
    [labels.build, raft?.bestBuild ? `${raft.bestBuild.shared} · ${copy.result.rating[raft.bestBuild.rating]}` : ''],
    [labels.haul, each((r) => (r.fullHauls ? String(r.fullHauls) : null))],
  ].filter(([, value]) => value);
  if (rows.length === 0) return null;
  return (
    <Section title={copy.lobby.records} data-testid="records">
      <Card padded>
        <dl className="flex flex-col gap-2">
          {rows.map(([label, value]) => <div key={label} className="flex items-baseline justify-between gap-3"><dt className="flex-none text-sm text-ink-2">{label}</dt><dd className="min-w-0 text-right font-bold text-ink">{value}</dd></div>)}
        </dl>
      </Card>
    </Section>
  );
}
