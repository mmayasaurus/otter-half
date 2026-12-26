// The whole route of a table game: lobby, new match, play, result (spec 3.2, 4.1, 4.2).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useMySetting } from '@/core/services';
import { TABLE_CAPS, createTableMatch, defaultRules, useSoloSession, useTableSession, useTabletopSession } from '@/kits/table-core-kit';
import type { BotChooser, NewMatchOptions, Seat, TableError, TableEvent } from '@/kits/table-core-kit';
import { confirmDialog } from '@/core/ui';
import { NewMatchSheet } from './NewMatchSheet';
import { PlaySurface } from './PlaySurface';
import { IDLE, TableLobby, useStillGame } from './TableLobby';
import { LAST, NO_CHOICES, rememberChoice } from './newMatch';
import { Curtain } from './small/Curtain';
import { SHELL_MODES } from './types';
import type { ShellBotHandle, TableGameDef, TableLink } from './types';
import { useTableRoute } from './useTableRoute';
import type { TableRoute } from './useTableRoute';

const FAILED = "That didn't go through. Give it another tap.";
/** Core's errors are finished sentences; anything else is not for reading. */
const sentence = (err: unknown): string => ((err as Error).name === 'TableError' ? (err as TableError).message : FAILED);

export interface TableGameScreenProps<S, M, E extends TableEvent, O> {
  def: TableGameDef<S, M, E, O>;
}

export function TableGameScreen<S, M, E extends TableEvent, O>({ def }: TableGameScreenProps<S, M, E, O>): ReactElement {
  const route = useTableRoute();
  const { link } = route;
  const [tideOut, setTideOut] = useState(false);
  const noTide = useCallback(() => setTideOut(true), []);
  const tabletop = TABLE_CAPS.tabletop && SHELL_MODES.includes('tabletop');
  if (link.kind === 'match' && link.matchId) return <MatchRoute key={link.matchId} def={def} matchId={link.matchId} route={route} onTideOut={noTide} />;
  if (link.kind === 'practice') return <PracticeRoute def={def} route={route} onTideOut={noTide} />;
  if (link.kind === 'tabletop' && tabletop) return <TabletopRoute def={def} route={route} />;
  return <LobbyRoute def={def} route={route} tideOut={tideOut} />;
}

/** Practice again: the sheet starts on practice. */
const SOLO: Partial<TableLink> = { kind: 'new', mode: 'solo', tags: {} };

type RouteProps<S, M, E extends TableEvent, O> = { def: TableGameDef<S, M, E, O>; route: TableRoute };

/** Creates a match or starts practice from the sheet's options, and remembers the choice. */
function useCreate<S, M, E extends TableEvent, O>(
  def: TableGameDef<S, M, E, O>, restart: (o: NewMatchOptions<unknown>) => void, done: (link: Partial<TableLink>) => void,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [last, setLast] = useMySetting(LAST, NO_CHOICES);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const create = (o: NewMatchOptions<unknown>): void => {
    setError('');
    const remember = (): void => void setLast(rememberChoice(last, def.game.id, o));
    if (o.mode === 'solo') {
      try {
        restart(o);
      } catch (err) {
        setError(sentence(err));
        return;
      }
      remember();
      done({ kind: 'practice' });
      return;
    }
    setBusy(true);
    createTableMatch(def.game, o as NewMatchOptions<O>).then(
      ({ matchId }) => {
        remember();
        if (!alive.current) return;
        setBusy(false);
        done({ kind: 'match', matchId });
      },
      (err: unknown) => {
        if (!alive.current) return;
        setBusy(false);
        setError(sentence(err));
      },
    );
  };
  return { create, busy, error, clear: () => setError('') };
}

function LobbyRoute<S, M, E extends TableEvent, O>({ def, route, tideOut }: RouteProps<S, M, E, O> & { tideOut: boolean }): ReactElement {
  const { link, go } = route;
  const solo = useSoloSession(useStillGame(def.game), 'main', IDLE as never);
  // An open sheet has its own step in the history. `?new=1` therefore becomes state here and leaves the address, or Back
  // from the match would land on the sheet again. It opens once the address has settled: going to the lobby may be a step
  // back, and a step the sheet adds meanwhile would be the one taken.
  const [sheet, setSheet] = useState<{ open: boolean; link?: TableLink }>({ open: false });
  const close = (): void => setSheet((x) => ({ ...x, open: false }));
  const { create, busy, error, clear } = useCreate(def, solo.restart, (to) => {
    close();
    go(to);
  });
  useEffect(() => {
    if (link.kind !== 'new') return;
    setSheet({ open: true, link });
    go({ kind: 'lobby' }, { replace: true });
  }, [link, go]);
  const onCreate = async (o: NewMatchOptions<unknown>): Promise<void> => {
    if (o.mode === 'solo' && solo.phase === 'active' && solo.commitNo > 0) {
      if (!(await confirmDialog({ title: 'Start fresh?', body: 'Your current practice game will be cleared.', confirmLabel: 'Start fresh' }))) return;
    }
    create(o);
  };
  return (
    <>
      <TableLobby
        def={def} tideOut={tideOut} rulesOpen={link.rulesOpen} onNew={() => setSheet({ open: true })}
        onOpenMatch={(matchId) => go(matchId === 'practice' ? { kind: 'practice' } : { kind: 'match', matchId })}
      />
      <NewMatchSheet
        def={def} open={sheet.open && link.kind === 'lobby'} initial={sheet.link} busy={busy} error={error} tideOut={tideOut} onCreate={(o) => void onCreate(o)}
        onClose={() => {
          clear();
          close();
        }}
      />
    </>
  );
}

function MatchRoute<S, M, E extends TableEvent, O>({ def, matchId, route, onTideOut }: RouteProps<S, M, E, O> & { matchId: string; onTideOut(): void }): ReactElement {
  const { chooser, handle } = useBot(def, onTideOut, false);
  // always pass feats: the phone that finishes the match records them
  const session = useTableSession(def.game, matchId, useMemo(() => ({ feats: def.feats, ...(def.bot ? { bot: chooser } : {}) }), [def.feats, def.bot, chooser]));
  const lobby = (): void => route.go({ kind: 'lobby' }, { replace: true });
  return (
    <PlaySurface
      def={def} session={session} bot={handle ?? undefined} rulesOpen={route.link.rulesOpen} onBack={route.back} onLobby={lobby}
      onOpenMatch={(id) => route.go({ kind: 'match', matchId: id }, { replace: true })} onNew={() => route.go({ kind: 'new' }, { replace: true })}
    />
  );
}

function PracticeRoute<S, M, E extends TableEvent, O>({ def, route, onTideOut }: RouteProps<S, M, E, O> & { onTideOut(): void }): ReactElement {
  const { go } = route;
  const { chooser, handle } = useBot(def, onTideOut, true);
  const session = useSoloSession(def.game, 'main', useMemo(() => ({ bot: chooser, feats: def.feats }), [chooser, def.feats]));
  const [setup, setSetup] = useState(false);
  const { create, busy, error, clear } = useCreate(def, session.restart, (to) => {
    setSetup(false);
    if (to.kind !== 'practice') go(to);
  });
  const none = session.empty || session.phase === 'missing';
  const leaving = useRef(false);
  // leaving a finished game means its result has been looked at, which empties the slot
  const leave = (then: () => void) => (): void => {
    leaving.current = true;
    then();
    if (session.phase === 'over') session.markSeen();
  };
  useEffect(() => {
    if (none && !leaving.current) go({ kind: 'new', mode: 'solo' }, { replace: true });
  }, [none, go]);
  if (none) return <TableLobby def={def} />;
  return (
    <>
      <PlaySurface
        def={def} session={session} bot={handle ?? undefined} rulesOpen={route.link.rulesOpen} onBack={leave(route.back)}
        onLobby={leave(() => go({ kind: 'lobby' }, { replace: true }))} onOpenMatch={() => undefined} onNew={() => setSetup(true)}
      />
      <NewMatchSheet
        def={def} open={setup} initial={SOLO} busy={busy} error={error} onCreate={create}
        onClose={() => {
          clear();
          setSetup(false);
        }}
      />
    </>
  );
}

/** One phone, two people. Core and the shell both keep this mode switched off in v1; the route is ready for the switch. */
function TabletopRoute<S, M, E extends TableEvent, O>({ def, route }: RouteProps<S, M, E, O>): ReactElement {
  const session = useTabletopSession(def.game, useMemo(() => ({ mode: 'tabletop' as const, rules: defaultRules(def.ruleSpecs) }), [def.ruleSpecs]));
  const [ready, setReady] = useState<Seat | null>(null);
  const lobby = (): void => route.go({ kind: 'lobby' }, { replace: true });
  const seat = session.seats[session.me];
  const covered = def.game.viewFor !== undefined && session.phase === 'active' && ready !== session.me;
  if (covered) return <Curtain key={session.me} toName={seat.name} look={seat.otter ?? undefined} onReady={() => setReady(session.me)} />;
  return (
    <PlaySurface def={def} session={session} rulesOpen={route.link.rulesOpen} onBack={route.back} onLobby={lobby} onOpenMatch={() => undefined} onNew={() => route.go({ kind: 'new' }, { replace: true })} />
  );
}

/**
 * One worker per play route, started at once for practice (hints need it) and otherwise by the first question: a match
 * between two people never starts one. Questions asked before it is up wait for it.
 */
function useBot<S, M, E extends TableEvent, O>(def: TableGameDef<S, M, E, O>, onOut: () => void, atOnce: boolean): { chooser: BotChooser<S, M>; handle: ShellBotHandle<S, M> | null } {
  const [handle, setHandle] = useState<ShellBotHandle<S, M> | null>(null);
  const [wanted, setWanted] = useState(atOnce);
  const now = useRef<{ handle: ShellBotHandle<S, M> | null; out: boolean; waiting: (() => void)[] }>({ handle: null, out: false, waiting: [] });
  const latest = useRef({ connect: def.bot?.connect, onOut });
  latest.current = { connect: def.bot?.connect, onOut };
  useEffect(() => {
    if (!wanted) return;
    const cell = now.current;
    const { connect } = latest.current;
    let made: ShellBotHandle<S, M> | null = null;
    try {
      made = connect ? connect() : null;
    } catch (err) {
      console.error(`[table] ${def.game.id}: the Tide could not start`, err);
    }
    cell.handle = made;
    cell.out = !made;
    if (!made && connect) latest.current.onOut();
    setHandle(made);
    const queued = cell.waiting;
    cell.waiting = [];
    for (const ask of queued) ask();
    return () => {
      cell.handle = null;
      cell.out = false;
      made?.dispose();
    };
  }, [def.game, wanted]);
  const chooser = useCallback<BotChooser<S, M>>(
    (view, seat, level, seed) =>
      new Promise((resolve, reject) => {
        const ask = (): void => {
          const cell = now.current;
          if (cell.handle) cell.handle.choose(view, seat, level, seed).then(resolve, reject);
          else if (cell.out) reject(new Error('the Tide is out')); // core then plays a simple move
          else {
            cell.waiting.push(ask);
            setWanted(true);
          }
        };
        ask();
      }),
    [],
  );
  return { chooser, handle };
}
