// The two-phone bench: the kit's fixture games over the real SDK, plain controls, everything a shell would read
// printed as data attributes. Development only; the app never loads it.
//   ?new=pebbles&rules={"pile":10}   what the Start button starts     ?solo=1   practice against a tiny bot
import { StrictMode, useEffect, useMemo, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { useSession } from '@/core/sdk';
import { useInbox, useWallet } from '@/core/services';
import { Badge, Button, Card, Screen, UiRoot } from '@/core/ui';
import {
  REACTIONS, createTableMatch, headToHead, keepMatch, nextInt, useComfort, useOurRules, useResults, useSoloSession, useTableMatches,
  useTableSession,
} from '..';
import type { BotChooser, RuleSpec, TableGame, TableSession, TurnRecord } from '..';
import { peekDraw } from '../fixtures/peekDraw';
import { both, pebbles } from '../fixtures/pebbles';

const query = new URLSearchParams(location.search);
const GAMES: Record<string, TableGame<any, any, any, any>> = { pebbles, both, draw: peekDraw };
const LABEL: Record<string, string> = { 'table-four-in-a-row': 'pebbles', 'table-mancala': 'both', 'table-liars-dice': 'draw' };
const chosen = query.get('new') ?? 'pebbles';
const rules = JSON.parse(query.get('rules') ?? '{"pile":20}') as Record<string, unknown>;

const bot: BotChooser<{ pile: number }, any> = (view, seat, _level, seed) => {
  const legal = pebbles.legalMoves(view as Parameters<typeof pebbles.legalMoves>[0], seat);
  return Promise.resolve(legal[nextInt({ seed, n: 0 }, legal.length)[0]]!);
};
// a stable list, as every game's own rule specs are
const SPECS: RuleSpec<{ pile: number }>[] = [
  { key: 'pile', label: 'Pebbles in the pile', help: 'How many there are at the start.', kind: 'choice', options: [{ value: 10, label: '10' }, { value: 20, label: '20' }], default: 20 },
];

function App(): ReactElement {
  const { status } = useSession();
  if (status !== 'ready') return <p className="p-6 text-ink-2">{status === 'loading' ? 'Opening the bench…' : 'Open this page signed in.'}</p>;
  return query.get('solo') ? <Solo /> : <Lobby />;
}

function Lobby(): ReactElement {
  const [open, setOpen] = useState<{ game: string; id: string } | null>(null);
  const { matches, loading } = useTableMatches();
  const results = useResults();
  const wallet = useWallet();
  const { items } = useInbox();
  const [comfort, setComfort] = useComfort();
  const ours = useOurRules('table-four-in-a-row', SPECS);
  const score = headToHead(results);
  if (open) return <Match key={open.id} game={GAMES[open.game]!} id={open.id} onOpen={(id) => setOpen({ ...open, id })} onClose={() => setOpen(null)} />;
  return (
    <Screen title="Table bench" back={false} tone="play">
      <div
        className="flex flex-col gap-3 pb-8" data-lobby data-loading={loading} data-shells={wallet.shells} data-inbox={JSON.stringify(items.map((n) => [n.kind, n.title]))}
        data-results={JSON.stringify(results.map((r) => [r.matchId, r.outcome.kind, Object.keys(r.settled ?? {}).length, r.passport === true]))} data-played={score.played}
        data-comfort={JSON.stringify(comfort)} data-ours={JSON.stringify([ours.saved, ours.name ?? null, ours.rules])}
      >
        <Button
          block
          onClick={() => void createTableMatch(GAMES[chosen]!, { mode: 'partner', rules, first: 0, stake: 'the last biscuit' }).then((m) => setOpen({ game: chosen, id: m.matchId }))}
        >
          Start
        </Button>
        <Button variant="secondary" block onClick={() => setComfort({ autoForced: !comfort.autoForced })}>Play forced moves for me</Button>
        <Button variant="secondary" block onClick={() => ours.save({ pile: 10 }, 'Tide pool rules')}>Save these rules</Button>
        {matches.map((m) => (
          <Card key={m.matchId} data-match={m.matchId} data-status={m.status} data-my-turn={m.myTurn}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-ink-2">{m.status === 'active' ? (m.myTurn ? 'Your turn' : 'Their turn') : m.status} · move {m.commitNo}</span>
              <span className="flex gap-2">
                <Button variant="ghost" onClick={() => void keepMatch(m.matchId)}>Keep it</Button>
                <Button onClick={() => setOpen({ game: LABEL[m.game]!, id: m.matchId })}>Open {LABEL[m.game]}</Button>
              </span>
            </div>
          </Card>
        ))}
        {!loading && matches.length === 0 && <p className="py-6 text-center text-ink-2">No matches yet. Start one and it shows up on both phones.</p>}
      </div>
    </Screen>
  );
}

function Match({ game, id, onOpen, onClose }: { game: TableGame<any, any, any, any>; id: string; onOpen(id: string): void; onClose(): void }): ReactElement {
  const s = useTableSession(game, id);
  return (
    <Table s={s}>
      <Button variant="secondary" onClick={() => void s.rematch().then((m) => onOpen(m.matchId))}>Rematch</Button>
      <Button variant="ghost" onClick={onClose}>Back to the list</Button>
    </Table>
  );
}

function Solo(): ReactElement {
  const s = useSoloSession(pebbles, 'main', useMemo(() => ({ bot }), []));
  return (
    <Table s={s}>
      <Button onClick={() => s.restart({ mode: 'solo', rules: { pile: 8 }, first: 0, botLevel: 'ripple' })}>New practice game</Button>
    </Table>
  );
}

const words = (x: unknown): string => JSON.stringify(x).replace(/[{}"]/g, '');

const turnLine = (s: TableSession<any, any, any>): string =>
  s.phase !== 'active' ? s.phase : s.busy ? 'Sending' : s.myTurn ? 'Your turn' : s.toMove === null ? 'Done' : `${s.seats[s.toMove === 1 ? 1 : 0].name}'s turn`;

/** The position: a pile as pebbles, hands as cards, anything else in words. */
function Look({ view }: { view: any }): ReactElement | null {
  if (!view) return null;
  if (typeof view.pile === 'number') {
    return (
      <Card>
        <p className="mb-2 text-ink-2">{view.pile} in the pile, {view.taken[0]} and {view.taken[1]} taken</p>
        <div className="flex min-h-6 flex-wrap gap-1.5">{Array.from({ length: view.pile }, (_, i) => <span key={i} className="size-5 rounded-full bg-ink-2" />)}</div>
      </Card>
    );
  }
  if (Array.isArray(view.hands)) {
    return (
      <Card>
        {(view.hands as number[][]).map((hand, seat) => (
          <p key={seat} className="tabular-nums">Seat {seat + 1}: {hand.length ? hand.map((c) => (c < 0 ? 'face down' : c)).join(', ') : 'no cards'}</p>
        ))}
      </Card>
    );
  }
  return <Card><p>{words(view)}</p></Card>;
}

function Table({ s, children }: { s: TableSession<any, any, any>; children: React.ReactNode }): ReactElement {
  const [said, setSaid] = useState('');
  const [log, setLog] = useState<TurnRecord<any, any>[]>([]);
  const [proof, setProof] = useState('');
  const { items } = useInbox();
  const tell = (p: Promise<unknown>): void => {
    p.then((r) => setSaid(JSON.stringify(r) ?? ''), (e: Error) => setSaid(`rejected: ${e.message}`));
  };
  useEffect(() => {
    document.title = s.phase;
  }, [s.phase]);
  return (
    <Screen title={s.phase} subtitle={`${s.seats[0].name} and ${s.seats[1].name}`} back={false} tone="play">
      <div
        className="flex flex-col gap-3 pb-8" data-session data-match-id={s.matchId} data-phase={s.phase} data-commit={s.commitNo} data-my-turn={s.myTurn} data-busy={s.busy}
        data-online={s.online} data-undo={s.canUndo} data-here={s.partnerHere} data-view={JSON.stringify(s.view)} data-notice={s.notice?.kind ?? ''}
        data-catch-up={s.catchUp?.key ?? ''} data-live={s.catchUp?.live ?? ''} data-asking={s.asking ? `${s.asking.kind}:${s.asking.mine ? 'mine' : 'theirs'}` : ''}
        data-ghost={JSON.stringify(s.ghost)} data-outcome={JSON.stringify(s.outcome)} data-played={s.justPlayed?.key ?? ''} data-played-by={s.justPlayed?.by ?? ''}
        data-said={said} data-log={JSON.stringify(log.map((t) => [t.n, t.move, t.note ?? null, Object.values(t.reactions ?? {})]))} data-proof={proof}
        data-inbox={JSON.stringify(items.map((n) => [n.kind, n.title]))} data-just={JSON.stringify(s.justPlayed?.events ?? [])} data-log-size={log.length}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge>{turnLine(s)}</Badge>
          {!s.online && <Badge>Offline</Badge>}
          {s.partnerHere && <Badge>Both here</Badge>}
          {s.ghost !== null && <Badge>Lining up {words(s.ghost)}</Badge>}
        </div>
        <Look view={s.view} />
        {s.asking && (
          <Card>
            <p>{s.asking.mine ? 'You asked' : 'They ask'} {s.asking.kind === 'draw' ? 'to call it a draw.' : 'for the last move back.'}</p>
            {!s.asking.mine && (
              <div className="mt-2 flex gap-2">
                <Button onClick={() => tell(s.asking?.kind === 'draw' ? s.answerDraw(true) : s.answerTakeback(true))}>Say yes</Button>
                <Button variant="secondary" onClick={() => tell(s.asking?.kind === 'draw' ? s.answerDraw(false) : s.answerTakeback(false))}>Play on</Button>
              </div>
            )}
          </Card>
        )}
        {s.notice && <Card><p>{s.notice.text}</p><Button variant="ghost" onClick={s.dismissNotice}>Dismiss</Button></Card>}
        {s.catchUp && (
          <Card>
            {s.catchUp.lines.map((line, i) => <p key={i}>{line}</p>)}
            {s.catchUp.note && <p>“{s.catchUp.note}”</p>}
            <Button className="mt-2" onClick={s.markSeen}>Seen</Button>
          </Card>
        )}
        <div className="flex flex-wrap gap-2">
          {s.legal.map((m) => (
            <Button key={JSON.stringify(m)} onPointerDown={() => s.sendGhost(m)} onClick={() => tell(s.play(m, { note: s.commitNo === 0 ? 'Good luck' : undefined }))}>
              Play {words(m)}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled={s.canUndo === 'no'} onClick={() => tell(s.undo())}>Undo</Button>
          <Button variant="secondary" disabled={!s.canOfferDraw} onClick={() => tell(s.offerDraw())}>Suggest a draw</Button>
          <Button variant="secondary" onClick={() => tell(s.phase === 'shelved' ? s.unshelve() : s.shelve())}>{s.phase === 'shelved' ? 'Bring back' : 'Shelve'}</Button>
          <Button variant="secondary" onClick={() => tell(s.resign())}>Call it</Button>
          <Button variant="secondary" onClick={() => tell(s.react(1, REACTIONS[0]!.id))}>React to move 1</Button>
          <Button variant="secondary" onClick={() => void s.history().then(setLog)}>History</Button>
          <Button variant="secondary" onClick={() => void s.fair.verify().then((r) => setProof(JSON.stringify(r)))}>Check the deal</Button>
          {children}
        </div>
        <p className="text-ink-2">{s.fair.words.join(' · ')}</p>
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <UiRoot />
  </StrictMode>,
);
