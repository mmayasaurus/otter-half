// The board of one match (spec 3.2 to 3.4): the kit's grid, an overlay for residents and plans, and the Scoop row.
// It draws `view`, plays one commit at a time and proposes moves. Turns, scores and buttons belong to the shell.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { EdgeGrid, useBoardLook } from '@/kits/table-board-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { COACH, RESIDENTS, TEXT } from './content';
import { Resident } from './Residents';
import { applyEvent, closes, isRare, openLines, scoopPlan, scoopStep, shownOf, topology } from './rules';
import type { DotsEvent, DotsMove, DotsState, LineId, Shown } from './rules';
import { useRuns } from './useRuns';
import './pools.css';

/** The Scoop row and the gap above it. */
const RESERVE = 60;
const LINE_LIMIT_MS = 600;
const LAST_STEP_MS = 340;
const COMBO_POOLS = 6;

/** The time between two lines of a Scoop, so that a run of any length is over in about a second. */
export const stepMs = (lines: number): number => Math.min(140, Math.max(48, Math.floor(1200 / lines)));

interface Playback { events: DotsEvent[]; shown: Shown; ring: LineId | null }

export function View(p: ViewProps<DotsState, DotsMove, DotsEvent>): ReactElement {
  const { view, playing, me } = p;
  const { n } = view;
  const { ids } = topology(n);
  const reduced = useReducedMotion();
  const { speed } = p.comfort;
  const still = reduced || speed === 'off';
  const pace = speed === 'off' ? 0 : 1 / speed;

  // ---- what is on the sand: the view, or the commit being played on top of it ----
  const rest = useMemo(() => shownOf(view), [view]);
  const [play, setPlay] = useState<Playback | null>(null);
  const now = play !== null && play.events === playing ? play : null;
  const shown = now?.shown ?? rest;

  const runs = useRuns(playing);
  const line = useRef<string>('');
  const said = useRef('');

  usePlayEvents(playing, p.onPlayed, async (events) => {
    const run = runs.begin();
    let on = rest;
    const show = (next: Shown, ring: LineId | null = null): void => {
      on = next;
      setPlay({ events, shown: next, ring });
    };
    if (still) {
      show(events.reduce(applyEvent, on));
      if (pace) await run.wait(LINE_LIMIT_MS * pace, true);
    } else {
      for (const e of events) {
        if (e.t === 'line') {
          show(applyEvent(on, e), e.pools.length === 2 ? e.line : null);
          await run.wait(LINE_LIMIT_MS * pace, true);
        } else if (e.t === 'scoop') {
          const step = stepMs(e.lines.length) * pace;
          for (let i = 0; i < e.lines.length && !run.stopped; i++) {
            show(scoopStep(on, e, i));
            await run.wait(i < e.lines.length - 1 ? step : LAST_STEP_MS * pace);
          }
          if (e.pools.flat().length >= COMBO_POOLS && !run.stopped) sfx.play('combo');
        }
        if (run.stopped) return;
      }
    }
    if (!run.stopped) line.current = lineFor(events);
  });

  /** Why it is still my go, once per match, and hello to a rare resident. */
  function lineFor(events: DotsEvent[]): string {
    const words: string[] = [];
    const over = events.some((e) => e.t === 'end');
    for (const e of events) {
      if (e.t === 'end') continue;
      const claimed = e.t === 'line' ? e.pools : e.pools.flat();
      if (e.seat === me && claimed.length > 0 && !over && said.current !== p.session.matchId) {
        said.current = p.session.matchId;
        words.push(COACH.again);
      }
      const rare = claimed.map((pool) => view.life[pool]!).find(isRare);
      if (rare !== undefined) {
        words.push(TEXT.rare(RESIDENTS[rare]!));
        haptics.light();
      }
    }
    return words.join(' ');
  }
  // the shell clears such lines when the board moves on, so they wait until it has
  const { say } = p;
  useEffect(() => {
    if (playing || !line.current) return;
    say(line.current);
    line.current = '';
  }, [playing, say]);

  // ---- what somebody is thinking about ----
  const closed = p.phase === 'over' || p.phase === 'shelved';
  const quiet = playing !== null || closed;
  const idea = quiet ? null : (p.proposed ?? p.ghost);
  const thinker: Seat = p.proposed ? me : otherSeat(me);
  const plan = useMemo(() => (idea?.t === 'scoop' ? scoopPlan(view).lines.map((i) => ids[i]!) : []), [idea, view, ids]);
  const hint = quiet || idea ? null : p.hint;
  const offers = useMemo(() => (p.interactive && p.hints && !idea ? openLines(view).filter((i) => closes(view, i).length > 0).map((i) => ids[i]!) : []), [p.interactive, p.hints, idea, view, ids]);

  const scoop = p.legal.some((m) => m.t === 'scoop');
  const pools = useMemo(() => (scoop ? scoopPlan(view).pools.flat().length : 0), [scoop, view]);
  const left = ids.length - Object.keys(shown.edges).length;

  return (
    <div className="flex w-full flex-col items-center" data-still={still || undefined} style={{ ['--db-pace' as string]: pace }}>
      <div className="relative" style={{ width: `min(calc(100% - 32px), calc(var(--table-view-h, 100dvh) - ${RESERVE}px))` }} data-go={p.interactive} data-dots={shown.boxes.map((b) => b ?? '-').join('')}>
        <EdgeGrid
          rows={n} cols={n} edges={shown.edges} boxes={shown.boxes} last={shown.last} names={p.names} label={TEXT.grid(n)} reserve={RESERVE}
          ghost={idea?.t === 'line' ? idea.line : null} ghostSide={thinker} onSettled={runs.settled} speed={speed}
          {...(closed ? {} : { onEdge: (id: LineId) => p.propose({ t: 'line', line: id }) })}
        />
        <Overlay
          n={n} boxes={shown.boxes} life={view.life} pop={playing !== null} plan={plan} planSide={thinker} offers={offers}
          hint={hint?.t === 'line' ? hint.line : null} ring={now?.ring ?? null}
        />
      </div>
      <div className={cx('mt-2 flex min-h-[52px] w-full flex-wrap items-center justify-between gap-x-3 px-4', p.comfort.leftHanded && 'flex-row-reverse')}>
        <p className="nums text-sm text-ink-2" data-lines-left={left}>{TEXT.left(left)}</p>
        {scoop && (
          <Button variant="secondary" className="min-w-[120px]" data-scoop aria-pressed={p.proposed?.t === 'scoop'} onClick={() => p.propose({ t: 'scoop' })}>
            {TEXT.scoop(pools)}
            {hint?.t === 'scoop' && <svg viewBox="-12 -12 24 24" className="ml-1.5 size-5 text-shell" aria-hidden="true" data-hint-star><path d={STAR} fill="currentColor" /></svg>}
          </Button>
        )}
      </div>
    </div>
  );
}

// ---- the layer over the grid ---------------------------------------------------------------------------------

const PAD = 20;
const STAR = 'M0 -11L3.2 -3.8L11 -3.2L5 2L7 10L0 5.8L-7 10L-5 2L-11 -3.2L-3.2 -3.8Z';

/** [x1, y1, x2, y2] of a line, in the units of the grid. */
function endsOf(line: LineId): [number, number, number, number] {
  const [dir, r, c] = line.split(':');
  const x = PAD + 100 * Number(c);
  const y = PAD + 100 * Number(r);
  return dir === 'h' ? [x, y, x + 100, y] : [x, y, x, y + 100];
}
/** The same line, short enough to leave the pebbles at its ends alone. */
function betweenDots(line: LineId): [number, number, number, number] {
  const [x1, y1, x2, y2] = endsOf(line);
  const [x, y] = [(x2 - x1) / 5, (y2 - y1) / 5];
  return [x1 + x, y1 + y, x2 - x, y2 - y];
}
const middle = (line: LineId): [number, number] => {
  const [x1, y1, x2, y2] = endsOf(line);
  return [(x1 + x2) / 2, (y1 + y2) / 2];
};

interface OverlayProps {
  n: number;
  boxes: Shown['boxes'];
  life: number[];
  /** Residents that show up now are part of a move being played. */
  pop: boolean;
  plan: LineId[];
  planSide: Seat;
  offers: LineId[];
  hint: LineId | null;
  ring: LineId | null;
}

function Overlay(p: OverlayProps): ReactElement {
  const { theme, style } = useBoardLook();
  const size = 100 * p.n + 2 * PAD;
  const ink = style[p.planSide === 0 ? 'dark' : 'light'];
  const inks = { body: style.light.body, edge: style.light.edge };
  const ring = p.ring === null ? null : middle(p.ring);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden="true" data-pools-overlay>
      {p.boxes.map((owner, pool) => (owner === null || !p.life[pool] ? null : (
        <g key={pool} transform={`translate(${PAD + 100 * (pool % p.n) + 72} ${PAD + 100 * Math.floor(pool / p.n) + 72})`} data-resident={p.life[pool]}>
          <Arrival pop={p.pop}><Resident who={p.life[pool]!} inks={inks} /></Arrival>
        </g>
      )))}
      {p.offers.map((line) => {
        const [x, y] = middle(line);
        return <circle key={line} cx={x} cy={y} r={7} fill={theme.mark} stroke={theme.ground} strokeWidth={3} data-offer={line} />;
      })}
      {p.plan.map((line) => {
        const [x1, y1, x2, y2] = betweenDots(line);
        return (
          <g key={line} strokeLinecap="round" data-plan={line}>
            <g opacity={0.45}>
              <line {...{ x1, y1, x2, y2 }} stroke={ink.edge} strokeWidth={18} />
              <line {...{ x1, y1, x2, y2 }} stroke={ink.body} strokeWidth={13} />
            </g>
            <line {...{ x1, y1, x2, y2 }} stroke={theme.mark} strokeWidth={5} strokeDasharray="9 11" />
          </g>
        );
      })}
      {p.hint !== null && <Suggestion line={p.hint} mark={theme.mark} ground={theme.ground} />}
      {ring && (
        <g transform={`translate(${ring[0]} ${ring[1]})`}>
          <circle key={p.ring} className="db-ring" r={92} fill="none" stroke={theme.mark} strokeWidth={7} data-ring />
        </g>
      )}
    </svg>
  );
}

/** Decides once, when a resident first shows up, whether it pops. */
function Arrival({ pop, children }: { pop: boolean; children: ReactElement }): ReactElement {
  const [first] = useState(pop);
  return <g className={first ? 'db-pop' : undefined}>{children}</g>;
}

function Suggestion({ line, mark, ground }: { line: LineId; mark: string; ground: string }): ReactElement {
  const [x1, y1, x2, y2] = betweenDots(line);
  const [x, y] = middle(line);
  return (
    <g data-hint={line}>
      <line {...{ x1, y1, x2, y2 }} stroke={mark} strokeWidth={8} strokeLinecap="round" strokeDasharray="12 14" />
      <path d={STAR} transform={`translate(${x} ${y}) scale(1.7)`} fill={mark} stroke={ground} strokeWidth={2} strokeLinejoin="round" />
    </g>
  );
}
