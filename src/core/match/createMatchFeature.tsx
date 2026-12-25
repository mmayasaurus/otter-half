// Turns a game and a board into a whole feature: the lobby at '/', a match at '/m/:id'.
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import type { Game, MatchDoc, Seat } from './game';
import { useMatch, type UseMatch } from './hooks';
import { MatchLobby, type ConfigPickerProps, type MatchLobbyProps } from './MatchLobby';
import { MatchShell, type MatchShellProps } from './MatchShell';

/** What a board receives. Draw from it; keep no copy of the game state in React state. */
export interface BoardProps<S, M, C = Record<string, never>>
  extends Pick<
    UseMatch<S, M, C>,
    'id' | 'mySeat' | 'myTurn' | 'turn' | 'opponent' | 'result' | 'outcome' | 'lastMove' | 'busy' | 'thinking' | 'sealedMove' | 'opponentSealed' | 'online' | 'play'
  > {
  state: S;
  /** The whole match document (config, moveCount, history, players …). */
  match: MatchDoc<S, M, C>;
  status: MatchDoc['status'];
  /** Both seats as people, seat 0 first. */
  players: NonNullable<UseMatch<S, M, C>['players']>;
  /** The seat to draw at the bottom: mine, or seat 0 when I am only watching. */
  viewSeat: Seat;
}

export interface MatchFeatureOptions<S, M, C> {
  tagline?: string;
  /** How to play — one node for the lobby and the in-match menu. */
  rules?: ReactNode;
  /** Options of the game in the new-game sheet. */
  configPicker?: (props: ConfigPickerProps<C>) => ReactNode;
  /** More lobby settings (`chooseFirst`, `onNewGame`, `children` …). */
  lobby?: Partial<Omit<MatchLobbyProps<S, M, C>, 'game' | 'tagline' | 'rules' | 'configPicker'>>;
  /** More frame settings (`padded`, `resign`, `showRematch`, `effects`), fixed or computed from the match. */
  shell?: Partial<Omit<MatchShellProps<S, M, C>, 'game' | 'match' | 'children' | 'rules'>> | ((match: UseMatch<S, M, C>) => Partial<Omit<MatchShellProps<S, M, C>, 'game' | 'match' | 'children' | 'rules'>>);
}

/** The board's props from a loaded match; undefined until it is loaded. For features that compose MatchShell themselves. */
export function boardProps<S, M, C>(m: UseMatch<S, M, C>): BoardProps<S, M, C> | undefined {
  if (!m.match || !m.players) return undefined;
  return {
    id: m.id,
    state: m.match.state,
    match: m.match,
    status: m.match.status,
    players: m.players,
    viewSeat: m.mySeat ?? 0,
    mySeat: m.mySeat,
    myTurn: m.myTurn,
    turn: m.turn,
    opponent: m.opponent,
    result: m.result,
    outcome: m.outcome,
    lastMove: m.lastMove,
    busy: m.busy,
    thinking: m.thinking,
    sealedMove: m.sealedMove,
    opponentSealed: m.opponentSealed,
    online: m.online,
    play: m.play,
  };
}

export interface MatchScreenProps<S, M, C> extends MatchFeatureOptions<S, M, C> {
  game: Game<S, M, C>;
  board: ComponentType<BoardProps<S, M, C>>;
  matchId: string;
}

/** One match: `useMatch` + `MatchShell` + the board. Mount it with `key={matchId}`. */
export function MatchScreen<S, M, C>({ game, board: Board, matchId, rules, shell }: MatchScreenProps<S, M, C>) {
  const match = useMatch(game, matchId);
  const props = boardProps(match);
  const extra = typeof shell === 'function' ? shell(match) : shell;
  return (
    <MatchShell {...extra} game={game} match={match} rules={rules}>
      {props && <Board {...props} />}
    </MatchShell>
  );
}

/**
 * The root component of a match feature: `export default createMatchFeature(game, Board, { rules })`.
 * Routes (below the game's base path): '/' the lobby, '/m/:id' a match. Anything else leads to the lobby.
 */
export function createMatchFeature<S, M, C>(
  game: Game<S, M, C>,
  Board: ComponentType<BoardProps<S, M, C>>,
  options: MatchFeatureOptions<S, M, C> = {},
): ComponentType {
  const home = game.basePath || '/';
  function MatchFeature() {
    const nav = useNav();
    const id = nav.match(`${game.basePath}/m/:id`)?.id;
    const lost = !id && nav.path !== home;
    // '/m' is what "back" from a cold deep link leads to.
    useEffect(() => {
      if (lost) nav.go(home, { replace: true });
    }, [lost, nav]);
    if (id) return <MatchScreen key={id} {...options} game={game} board={Board} matchId={id} />;
    return (
      <MatchLobby {...options.lobby} game={game} tagline={options.tagline} rules={options.rules} configPicker={options.configPicker} />
    );
  }
  MatchFeature.displayName = `MatchFeature(${game.id})`;
  return MatchFeature;
}
