// The in-match frame: both otters with whose turn it is, the board, gentle messages, the menu (rules, resign)
// and what comes after the last move (result, rematch) or while waiting (a throttled nudge).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { useNav } from '@/core/nav';
import { usePresence } from '@/core/sdk';
import { useInbox, useNudge } from '@/core/services';
import { celebrate, haptics, sfx } from '@/core/fx';
import { Button, Currency, EmptyState, IconButton, ListRow, OtterAvatar, Screen, Sheet, Skeleton, confirmDialog, cx } from '@/core/ui';
import { moveLabel, turnBanner, type TurnBanner } from './board';
import type { Game } from './game';
import type { MatchPlayer, UseMatch } from './hooks';
import { matchPath, nudgeKey, overKey, turnKey } from './logic';
import { engine } from './runtime';

export interface ResignCopy {
  /** Menu entry and confirm button. Default 'Resign' ('Call it off' while the match has barely started). */
  label?: string;
  /** Question of the confirm dialog. */
  title?: string;
  body?: string;
}

export interface MatchShellProps<S, M, C> {
  game: Game<S, M, C>;
  /** What `useMatch(game, id)` returned. */
  match: UseMatch<S, M, C>;
  /** The board. Rendered only once the match is loaded. */
  children: ReactNode;
  /** Header title. Default: the game's name. */
  title?: ReactNode;
  /** Header subtitle. Default: "Move 12". */
  subtitle?: ReactNode;
  /** How to play — shown from the menu in a sheet. */
  rules?: ReactNode;
  /** A small line or element under each otter (score, captured pieces …). */
  playerDetail?: (player: MatchPlayer) => ReactNode;
  /** Replaces the default turn / result banner; return null for the default. */
  banner?: (standard: TurnBanner) => TurnBanner | null;
  /** Extra rows for the menu sheet (ListRows). Call `close` when one is chosen. */
  menu?: (close: () => void) => ReactNode;
  /** Shown under the result banner once the match is over (stats of the game, a recap). */
  result?: ReactNode;
  /** Footer while the match is running and it is my turn (dice, pass, submit …). */
  footer?: ReactNode;
  resign?: ResignCopy;
  /** false hides the kit's Rematch button (when a rematch must not reuse the config). Default true. */
  showRematch?: boolean;
  /** Called with the new match id after Rematch. Default: opens it in place of this one. */
  onRematch?: (matchId: string) => void;
  /** Called by "All games". Default: the game's lobby. */
  onLobby?: () => void;
  /** Header back button. Default: `useNav().back()`. */
  onBack?: () => void;
  /** false runs the board edge to edge. Default true. */
  padded?: boolean;
  /** false leaves turn, win and lose sounds and the celebration to the game. Default true. */
  effects?: boolean;
}

const BANNER_TONE: Record<TurnBanner['tone'], string> = {
  you: 'bg-primary-soft text-ink',
  them: 'bg-surface-2 text-ink',
  good: 'bg-good-soft text-ink',
  bad: 'bg-accent-soft text-ink',
  neutral: 'bg-surface-2 text-ink',
};

function PlayerChip({ player, active, here, online, mood, detail, side }: {
  player: MatchPlayer;
  active: boolean;
  here: boolean;
  online: boolean;
  mood: 'calm' | 'happy' | 'excited' | 'sleepy';
  detail?: ReactNode;
  side: 'left' | 'right';
}) {
  const status = player.kind === 'partner' ? (here ? 'here now' : online ? 'online' : null) : null;
  return (
    <div
      data-player={player.kind}
      data-active={active ? 'true' : 'false'}
      className={cx('flex min-w-0 flex-1 items-center gap-2', side === 'right' && 'flex-row-reverse text-right')}
    >
      <span
        className={cx(
          'relative shrink-0 rounded-full p-0.5 transition-shadow',
          active ? 'bg-primary-soft ring-[3px] ring-primary' : 'bg-surface-2 ring-1 ring-line',
        )}
      >
        <OtterAvatar look={player.look} size={48} mood={mood} />
        {status && (
          <span
            className={cx('absolute bottom-0.5 h-3 w-3 rounded-full bg-good ring-2 ring-surface', side === 'right' ? 'left-0.5' : 'right-0.5')}
            aria-hidden="true"
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 font-display text-base font-semibold leading-tight text-ink">{player.kind === 'me' ? 'You' : player.name}</span>
        {detail != null ? (
          <span className="block truncate text-sm text-ink-2">{detail}</span>
        ) : status ? (
          <span className="block truncate text-sm text-ink-2">{status}</span>
        ) : active ? (
          <span className="block truncate text-sm text-ink-2">to move</span>
        ) : null}
        {detail != null && status && <span className="sr-only">{status}</span>}
      </span>
    </div>
  );
}

/** Marks my inbox items about this match as dealt with while I am looking at it. */
function useClearedInbox(matchId: string, ready: boolean, stillMyTurn: boolean): void {
  const { items, dismiss, markRead } = useInbox();
  useEffect(() => {
    if (!ready) return;
    for (const item of items) {
      if (item.key === overKey(matchId) || item.key === nudgeKey(matchId)) void dismiss(item.id).catch(() => undefined);
      else if (item.key === turnKey(matchId)) {
        if (!stillMyTurn) void dismiss(item.id).catch(() => undefined);
        else if (item.readAt == null) void markRead(item.id).catch(() => undefined);
      }
    }
  }, [items, dismiss, markRead, matchId, ready, stillMyTurn]);
}

/** Sound, haptics and confetti for the opponent's move and for the end of a game I am watching end. */
function useMatchEffects<S, M, C>(match: UseMatch<S, M, C>, coop: boolean, enabled: boolean): void {
  const seen = useRef<{ id: string; n: number; status: string } | null>(null);
  const cheered = useRef<string | null>(null);
  const { id, status, outcome, granted, lastMove } = match;
  const n = match.match?.moveCount ?? -1;
  const mine = lastMove?.mine ?? true;
  useEffect(() => {
    if (!status) return;
    const before = seen.current;
    seen.current = { id, n, status };
    if (!enabled) return;
    const live = before !== null && before.id === id;
    // The result is news when I saw the last move land, or when this is the visit that records it.
    const news = status === 'finished' && ((live && before.status === 'active') || granted !== null);
    if (news && cheered.current !== id) {
      cheered.current = id;
      if (outcome === 'win') {
        sfx.play('win');
        haptics.success();
        celebrate(coop ? 'hearts' : 'confetti');
      } else if (outcome === 'loss') sfx.play('lose');
      else if (outcome === 'draw') sfx.play('success');
      return;
    }
    if (live && status === 'active' && n > before.n && !mine) {
      sfx.play('place');
      haptics.light();
    }
  }, [id, n, status, outcome, granted, mine, coop, enabled]);
}

function NudgeRow<S, M, C>({ game, match }: { game: Game<S, M, C>; match: UseMatch<S, M, C> }) {
  const nudge = useNudge(nudgeKey(match.id));
  const [sent, setSent] = useState(false);
  const { opponent, players, mySeat } = match;
  const me = players && mySeat !== null ? players[mySeat] : null;
  const send = async () => {
    if (!me) return;
    haptics.tap();
    const went = await nudge.send(engine.nudgeNotice(game, match.id, { id: me.id, name: me.name })).catch(() => false);
    if (went) sfx.play('splash');
    setSent(went);
  };
  if (!nudge.can) {
    return (
      <p className="py-3 text-center text-sm text-ink-2" role="status">
        {sent ? 'Wave sent. ' : ''}
        {opponent.name} knows it is their move. No rush.
      </p>
    );
  }
  return (
    <Button block variant="secondary" icon="👋" onClick={() => void send()}>
      Wave at {opponent.name}
    </Button>
  );
}

/** The frame around a board. Give it `useMatch(game, id)` and the board as children. */
export function MatchShell<S, M, C>({
  game,
  match,
  children,
  title,
  subtitle,
  rules,
  playerDetail,
  banner,
  menu,
  result,
  footer,
  resign,
  showRematch = true,
  onRematch,
  onLobby,
  onBack,
  padded = true,
  effects = true,
}: MatchShellProps<S, M, C>) {
  const nav = useNav();
  const presence = usePresence();
  const [sheet, setSheet] = useState<'menu' | 'rules' | null>(null);
  const { match: doc, players, mySeat, opponent, status, turn, myTurn } = match;
  const active = status === 'active';
  const over = status !== undefined && !active;

  useClearedInbox(match.id, doc !== undefined, myTurn);
  useMatchEffects(match, game.coop, effects);

  const lobby = onLobby ?? (() => nav.go(game.basePath || '/', { replace: true }));
  const heading = title ?? game.name;

  if (match.loading) {
    return (
      <Screen title={heading} back={onBack ?? true}>
        <div className="flex flex-col items-center gap-4" aria-busy="true" aria-label="Loading the game">
          <Skeleton className="h-14 w-full rounded-card" />
          <Skeleton className="aspect-square w-full max-w-[22rem] rounded-card" />
        </div>
      </Screen>
    );
  }
  if (!doc || !players) {
    return (
      <Screen title={heading} back={onBack ?? true}>
        <EmptyState
          icon="🌊"
          title="This game has drifted away"
          body={
            match.online
              ? 'It was put away a while ago, or the link is from another tide. Your record is safe.'
              : 'It is not on this phone yet, and you are offline. Try again when you are back.'
          }
          action={<Button onClick={lobby}>See all games</Button>}
        />
      </Screen>
    );
  }

  const here = presence.online && presence.at !== null && presence.at.split('?')[0] === engine.matchLink(game, match.id);
  const left = players[mySeat ?? 0];
  const right = players[mySeat === 1 ? 0 : 1];
  const moves = (p: MatchPlayer): boolean => {
    if (!active) return false;
    if (turn === 'both') return p.seat === mySeat ? myTurn : !match.opponentSealed;
    return turn === p.seat;
  };
  const mood = (p: MatchPlayer): 'calm' | 'happy' | 'excited' | 'sleepy' => {
    if (status === 'finished') {
      const w = match.result?.winner;
      if (w === 'both' || w === p.seat) return 'excited';
      return w === 'draw' ? 'happy' : 'calm';
    }
    if (moves(p)) return 'happy';
    return 'calm';
  };

  const standard = turnBanner({
    status: doc.status,
    turn,
    result: match.result,
    mySeat,
    opponentName: opponent.name,
    opponentIsAi: opponent.kind === 'ai',
    coop: game.coop,
    thinking: match.thinking,
    sealed: match.sealedMove !== undefined,
    opponentSealed: match.opponentSealed,
  });
  const shown = banner?.(standard) ?? standard;

  const barelyStarted = doc.moveCount < game.minMoves;
  const resignLabel = resign?.label ?? (barelyStarted ? 'Call it off' : 'Resign');
  const giveUp = async () => {
    setSheet(null);
    const sure = await confirmDialog({
      title: resign?.title ?? (barelyStarted ? 'Call this game off?' : 'Resign this game?'),
      body:
        resign?.body ??
        (barelyStarted
          ? 'It has barely started, so nobody wins or loses.'
          : game.coop
            ? 'It ends here for both of you.'
            : `This one goes to ${opponent.name}.`),
      confirmLabel: resignLabel,
      cancelLabel: 'Keep playing',
      danger: true,
    });
    if (sure) await match.resign();
  };
  const again = async () => {
    haptics.tap();
    const id = await match.rematch();
    if (!id) return;
    if (onRematch) onRematch(id);
    else nav.go(`${game.basePath}${matchPath(id)}`, { replace: true });
  };

  const waiting = active && mySeat !== null && !myTurn && opponent.kind === 'partner' && !here && !match.opponentSealed;
  let foot: ReactNode = null;
  if (over) {
    foot = (
      <div className="flex w-full gap-2">
        <Button block variant="secondary" onClick={lobby}>
          All games
        </Button>
        {showRematch && mySeat !== null && (
          <Button block loading={match.busy} onClick={() => void again()}>
            {match.rematchId ? 'Join the rematch' : 'Rematch'}
          </Button>
        )}
      </div>
    );
  } else if (myTurn && footer) foot = footer;
  else if (waiting) foot = <NudgeRow game={game} match={match} />;

  const granted = match.granted;
  const earned = over && granted !== null && granted.shells + granted.pearls > 0;

  return (
    <Screen
      title={heading}
      subtitle={subtitle ?? (doc.seriesGame > 1 ? `Game ${doc.seriesGame} · ${moveLabel(doc)}` : moveLabel(doc))}
      back={onBack ?? true}
      padded={padded}
      footer={foot}
      actions={
        <IconButton label="Game menu" onClick={() => setSheet('menu')}>
          <Ellipsis aria-hidden="true" />
        </IconButton>
      }
    >
      <div className="flex min-h-full flex-col gap-3">
        <div className={cx('flex flex-col gap-3', !padded && 'px-4 pt-3')}>
          <div className="flex items-center gap-3" role="group" aria-label="Players">
            <PlayerChip player={left} active={moves(left)} here={here} online={presence.online} mood={mood(left)} detail={playerDetail?.(left)} side="left" />
            <PlayerChip player={right} active={moves(right)} here={here} online={presence.online} mood={mood(right)} detail={playerDetail?.(right)} side="right" />
          </div>
          <div
            role="status"
            aria-live="polite"
            data-testid="match-banner"
            data-banner={shown.tone}
            className={cx('flex min-h-[4.25rem] flex-col items-center justify-center rounded-card px-4 py-2 text-center', BANNER_TONE[shown.tone])}
          >
            <p className="font-display text-lg font-semibold leading-tight">{shown.title}</p>
            {(shown.detail || earned) && (
              <p className="flex flex-wrap items-center justify-center gap-x-3 text-sm text-ink-2">
                {shown.detail && <span>{shown.detail}</span>}
                {earned && granted.shells > 0 && <Currency kind="shells" amount={granted.shells} size="sm" signed />}
                {earned && granted.pearls > 0 && <Currency kind="pearls" amount={granted.pearls} size="sm" signed />}
              </p>
            )}
          </div>
          {match.message && (
            <div role="alert" className="flex items-center gap-2 rounded-card bg-warn-soft py-1.5 pl-4 pr-1.5 text-sm text-ink">
              <span className="flex-1">{match.message}</span>
              <Button size="sm" variant="ghost" onClick={match.clearMessage}>
                Got it
              </Button>
            </div>
          )}
          {active && !match.online && !match.message && (
            <p className="text-center text-sm text-ink-2">You are offline — the board waits here until you are back.</p>
          )}
          {over && result}
        </div>
        {/* Aligned to the top, so the board never moves when the banner or the footer changes. */}
        <div className="flex flex-1 flex-col items-center pt-2">{children}</div>
      </div>

      <Sheet open={sheet === 'menu'} onClose={() => setSheet(null)} title={game.name}>
        <div className="flex flex-col gap-1">
          {rules != null && <ListRow leading="📖" title="How to play" onClick={() => setSheet('rules')} />}
          {menu?.(() => setSheet(null))}
          <ListRow
            leading="🗂️"
            title="All games"
            onClick={() => {
              setSheet(null);
              lobby();
            }}
          />
          {active && mySeat !== null && <ListRow leading="🏳️" title={resignLabel} onClick={() => void giveUp()} chevron={false} />}
        </div>
      </Sheet>
      <Sheet open={sheet === 'rules'} onClose={() => setSheet(null)} title="How to play">
        <div className="text-ink-2">{rules}</div>
      </Sheet>
    </Screen>
  );
}
