// What a finished round shows until I have read it, and the sheet with all of them (spec 3.5).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button, Sheet } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { RaceTrack } from '@/kits/table-shell-kit';
import { CARD, HEADLINES, ROUNDS, headline, points, type HeadlineCase } from './content';
import { CARD_HEIGHT } from './layout';
import type { DominoState, RoundRecord } from './rules';
import { TileUp } from './Tile';
import { TILES, isDouble, numberWord, tileName } from './tiles';

const COUNT_MS = 600;
const SEATS = [0, 1] as const;

/** What happened, in one line. `tile` is the last one down, when this phone knows it. */
export function headlineFor(r: RoundRecord, round: number, names: [string, string], tile: number | null): string {
  if (r.w === null) return headline('level', round, { W: '', tile: '', n: '', pts: 0 });
  const which: HeadlineCase = r.pts >= 40 ? 'big'
    : r.how !== 'out' ? (Math.abs(r.pips[0] - r.pips[1]) === 1 ? 'onePip' : 'jam')
      : r.dbl && tile !== null && isDouble(tile) ? 'double' : 'out';
  const words = { W: names[r.w], pts: r.pts, tile: tile === null ? '' : tileName(tile), n: tile === null ? '' : numberWord(TILES[tile]!.hi) };
  // a phone that came late may not know the last tile: take the next line that does not name it
  const list = HEADLINES[which];
  let at = round;
  while (tile === null && /\{(tile|n)\}/.test(list[at % list.length]!)) at += 1;
  return headline(which, at, words);
}

/** 0 → 1 while the points are added. */
function useCount(still: boolean): number {
  const [t, setT] = useState(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    const began = performance.now();
    let ticks = 0;
    const timer = setInterval(() => {
      const now = Math.min(1, (performance.now() - began) / COUNT_MS);
      setT(now);
      if ((ticks += 1) % 3 === 0) sfx.play('tick', { volume: 0.4 });
      if (now === 1) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [still]);
  return t;
}

function Left({ ids, name, pips, room, still }: { ids: readonly number[]; name: string; pips: number; room: number; still: boolean }): ReactElement {
  const step = Math.min(16, ids.length > 1 ? (room - 14) / (ids.length - 1) : 16);
  return (
    <div className="min-w-0 flex-1">
      <p className="flex items-baseline justify-between gap-2 text-sm leading-4"><span className="truncate font-semibold">{name}</span><span className="nums shrink-0 text-ink-2">{CARD.pips(pips)}</span></p>
      <div className="relative mt-1 h-7">
        {ids.length === 0 && <span className="text-sm leading-7 text-ink-2 italic">{CARD.empty}</span>}
        {ids.map((id, i) => (
          <motion.span
            key={id} className="absolute top-0" style={{ left: i * step }} data-left={id}
            initial={still ? false : { rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.1 + i * 0.03, duration: 0.2 }}
          >
            <TileUp id={id} w={14} />
          </motion.span>
        ))}
        {ids.length > 0 && <span className="sr-only">{ids.map(tileName).join(', ')}</span>}
      </div>
    </div>
  );
}

export function RoundCard({ s, me, names, W, tile, mayDeal, onDeal, onOn }: {
  s: DominoState; me: Seat; names: [string, string]; W: number; tile: number | null;
  /** It is on me, and the shell takes moves. */
  mayDeal: boolean;
  onDeal(): void; onOn(): void;
}): ReactElement {
  const still = useReducedMotion();
  const t = useCount(still);
  const round = s.rounds.length;
  const r = s.rounds[round - 1]!;
  const add = (seat: Seat): number => (r.w === seat ? r.pts : 0);
  // later rounds may have been played meanwhile: the score is the one after this round
  const before = SEATS.map((seat) => s.scores[seat] - add(seat)) as [number, number];
  const now = SEATS.map((seat) => before[seat] + Math.round(add(seat) * t)) as [number, number];
  const small = r.w === null ? 0 : r.pips[r.w];
  const big = r.w === null ? 0 : r.pips[otherSeat(r.w)];
  const dealt = s.phase === 'play';
  const button = useRef<HTMLButtonElement>(null);
  const usable = dealt || mayDeal;
  useEffect(() => {
    const active = document.activeElement;
    if (usable && (!active || active === document.body || active.closest('[data-dominoes]'))) button.current?.focus({ preventScroll: true });
  }, [usable]);
  return (
    <motion.section
      aria-label={CARD.aria(round)} data-testid="round-card" className="flex shrink-0 flex-col justify-between rounded-card border border-line bg-surface p-2.5 text-ink shadow-pop" style={{ width: W, height: CARD_HEIGHT }}
      initial={still ? { opacity: 0 } : { opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: still ? 0.15 : 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      <h2 className="line-clamp-2 font-display text-[15px] leading-[18px]" data-round-headline>{headlineFor(r, round, names, tile)}</h2>
      <div className="flex gap-4">
        {SEATS.map((i) => (i === 0 ? me : otherSeat(me))).map((seat) => <Left key={seat} ids={r.left[seat]} name={names[seat]} pips={r.pips[seat]} room={(W - 40) / 2} still={still} />)}
      </div>
      {s.rules.target > 1 && <RaceTrack target={s.rules.target} scores={now} previous={before} names={names} />}
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p className="nums text-sm leading-4 font-semibold" data-sum>
          {r.w === null ? CARD.level : CARD.sum({ big, small, pts: r.pts, total: s.rules.blocked === 'total', out: r.how === 'out' }, names[r.w])}
        </p>
        {dealt ? <Button ref={button} size="sm" onClick={onOn}>{CARD.on(s.round)}</Button>
          : s.turn === me ? <Button ref={button} size="sm" disabled={!mayDeal} onClick={onDeal}>{CARD.deal(round + 1)}</Button>
            : <p className="text-right text-sm leading-4 text-ink-2">{CARD.theyDeal(names[s.turn])}</p>}
      </div>
    </motion.section>
  );
}

export function RoundsSheet({ s, names, open, onClose }: { s: DominoState; names: [string, string]; open: boolean; onClose(): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={ROUNDS.title}>
      {s.rounds.length === 0 ? <p className="py-6 text-center text-ink-2">{ROUNDS.none}</p> : (
        <ol className="flex flex-col divide-y divide-line" data-rounds>
          {s.rounds.map((r, i) => (
            <li key={i} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{ROUNDS.row(i + 1, r.w === null ? null : names[r.w])}</p>
                <p className="text-sm text-ink-2">{r.dbl ? ROUNDS.outDouble : ROUNDS.how[r.how]}</p>
                <p className="text-sm text-ink-2">{ROUNDS.left(names, r.pips)}</p>
                {s.rules.variant === 'draw' && <p className="text-sm text-ink-2">{ROUNDS.drew(names, r.drew)}</p>}
              </div>
              <span className="nums shrink-0 font-semibold">{points(r.pts)}</span>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
