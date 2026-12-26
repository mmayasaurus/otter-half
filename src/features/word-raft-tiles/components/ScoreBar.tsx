import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { prefersReducedMotion } from '@/core/fx';
import { OtterAvatar } from '@/core/ui';
import type { Seat } from '@/kits/word-tiles-kit';
import { copy } from '../data/copy';
import { other } from '../game/view';
import type { GameView } from '../game/view';
import type { Player } from '../hooks/useGame';
import { SackGlyph } from './art';

/** A number that runs to its new value, written past React so nothing else renders meanwhile. */
export function CountUp({ value, from, delay = 0 }: { value: number; from?: number; delay?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const last = useRef(from ?? value);
  useLayoutEffect(() => {
    const [start, node] = [last.current, el.current];
    last.current = value;
    if (!node || start === value || prefersReducedMotion()) return;
    const begin = performance.now() + delay;
    let frame = 0;
    const tick = (t: number): void => {
      const f = Math.min(1, Math.max(0, (t - begin) / 450));
      node.textContent = String(Math.round(start + (value - start) * (1 - (1 - f) ** 3)));
      if (f < 1) frame = requestAnimationFrame(tick);
    };
    node.textContent = String(start);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.textContent = String(value);
    };
  }, [value, delay]);
  return <span ref={el}>{value}</span>;
}

export interface ScoreBarProps {
  view: GameView;
  players: readonly [Player, Player];
  thinking: boolean;
  /** My partner has this very game open. */
  hereNow: boolean;
  onBag(): void;
  bagRef: RefObject<HTMLButtonElement | null>;
}

function captionOf({ view, players, thinking }: ScoreBarProps, seat: Seat): string | null {
  const { state, finished } = view;
  if (finished || state.turn !== seat || state.phase === 'over') return null;
  if (state.phase === 'final-turns') return copy.turn.final;
  if (players[seat].me) return copy.turn.mine;
  return thinking ? copy.turn.thinking(players[seat].name) : copy.turn.theirs(players[seat].name);
}

function Otter({ player, moving, here }: { player: Player; moving: boolean; here: boolean }) {
  return (
    <span className="rt-otter relative flex-none">
      <OtterAvatar look={player.look} size={30} mood={moving ? 'happy' : 'calm'} />
      {here && !player.me && (
        <span role="img" aria-label={`${player.name} is here now`} title="Here now" className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-good" data-testid="here-now" />
      )}
    </span>
  );
}

/** `bare` leaves out the caption, where another line runs right below. */
function Bag({ count, bare = false, onBag, bagRef }: { count: number; bare?: boolean } & Pick<ScoreBarProps, 'onBag' | 'bagRef'>) {
  return (
    <button
      ref={bagRef} type="button" onClick={onBag} data-testid="bag"
      className="flex h-11 flex-none flex-col items-center justify-center rounded-xl px-2 leading-none text-ink active:bg-surface-2"
      aria-label={`${count === 0 ? copy.turn.bagEmpty : copy.lobby.bag(count)}. ${copy.left.title}`}
    >
      <span className="flex items-center gap-1 font-display text-base font-semibold"><SackGlyph size={18} /><CountUp value={count} /></span>
      {!bare && <span className="mt-0.5 text-[0.6875rem] font-bold text-ink-2">{count === 0 ? copy.turn.bagEmpty : 'in the bag'}</span>}
    </button>
  );
}

export function ScoreBar(props: ScoreBarProps) {
  const { view, players, hereNow } = props;
  const { state, mySeat } = view;
  const caption = (seat: Seat) => captionOf(props, seat);
  if (view.kind === 'coop') return <BuildBar {...props} caption={caption} />;
  const side = (seat: Seat, mirrored: boolean) => {
    const text = caption(seat);
    const player = players[seat];
    return (
      <div className={`flex min-w-0 flex-1 items-center gap-1.5 ${mirrored ? 'flex-row-reverse text-right' : ''} ${text ? 'rt-turn' : ''}`} data-testid={player.me ? 'side-me' : 'side-them'}>
        <Otter player={player} moving={text !== null} here={hereNow} />
        <div className="min-w-0 leading-tight">
          <div className={`flex items-baseline gap-1.5 ${mirrored ? 'flex-row-reverse' : ''}`}>
            <span className="truncate text-sm font-bold text-ink">{player.me ? 'You' : player.name}</span>
            <span className="font-display text-xl font-semibold text-ink tabular-nums" data-score={player.me ? 'me' : 'them'}><CountUp value={state.scores[seat]} /></span>
          </div>
          <div className="truncate text-[0.6875rem] font-bold text-ink-2">{text ?? (view.finished ? copy.turn.over : '\u00a0')}</div>
        </div>
      </div>
    );
  };
  return (
    <div className="flex h-11 items-center gap-1 px-3">
      {side(mySeat, false)}
      <Bag {...props} count={state.bagCount} />
      {side(other(mySeat), true)}
    </div>
  );
}

const TICKS = [0.7, 1, 1.25];
function BuildBar({ caption, ...props }: ScoreBarProps & { caption(seat: Seat): string | null }) {
  const { view, players, hereNow } = props;
  const { state, stored } = view;
  const shared = state.scores[0] + state.scores[1];
  const { par } = stored;
  const full = (par ?? 1) * TICKS[2]!;
  const text = caption(state.turn) ?? (view.finished ? copy.turn.over : '');
  return (
    <div className="px-3">
      <div className="flex h-9 items-center gap-1">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          {([0, 1] as const).map((seat) => (
            <span key={seat} className={caption(seat) ? 'rt-turn' : ''}><Otter player={players[seat]} moving={caption(seat) !== null} here={hereNow} /></span>
          ))}
          <span className="ml-1 min-w-0 truncate text-xs font-bold text-ink-2">{text}</span>
        </div>
        <span className="flex-none text-center leading-none">
          <span className="font-display text-2xl font-semibold text-ink tabular-nums" data-score="me" data-testid="shared-score"><CountUp value={shared} /></span>
          <span className="sr-only"> {copy.build.together}</span>
        </span>
        <div className="flex flex-1 justify-end"><Bag {...props} count={state.bagCount} bare /></div>
      </div>
      <div className="flex h-3.5 items-center gap-2">
        <div
          className="relative h-1 flex-1 rounded-full bg-line" role="progressbar" aria-label={par === undefined ? copy.build.measuring : `${shared} of par ${par}`}
          aria-valuemin={0} aria-valuemax={Math.round(full)} aria-valuenow={par === undefined ? 0 : Math.min(shared, Math.round(full))}
        >
          <div className="h-full origin-left rounded-full bg-primary transition-transform duration-500" style={{ transform: `scaleX(${par === undefined ? 0 : Math.min(1, shared / full)})` }} />
          {par !== undefined && TICKS.map((t) => <span key={t} className="rt-tick" style={{ left: `calc(${(100 * t) / TICKS[2]!}% - ${t === TICKS[2] ? 2 : 1}px)` }} />)}
        </div>
        <span className="flex-none text-[0.6875rem] font-bold text-ink-2" data-testid="par">{par === undefined ? copy.build.measuring : copy.build.par(par)}</span>
      </div>
    </div>
  );
}
