// The little racks on the rules pages. They play the real rules, so they can never show something the game would not do.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { OtterAvatar } from '@/core/ui';
import { Board, Disc, useBoardAnimator, type Mark, type Token } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import { DEMO_LABELS, DEMO_SCRIPTS, FIRST_DEMO, type DemoId } from './content';
import { RackFace, TIDE, renderDisc } from './rack';
import { CLASSIC, game, rackGeometry, type FourState } from './rules';

const GEOMETRY = rackGeometry(7, 6);
const BEAT_MS = 450;
const REST_MS = 1200;

/** One token per disc. The Tide's are a kind of their own. */
export const discsOf = (s: FourState, tideSeat?: Seat): Token[] =>
  s.cells.flatMap((disc, cell) => {
    if (!disc) return [];
    const side: Seat = disc === 1 ? 0 : 1;
    return [{ id: `${Math.floor(cell / s.rows)}.${cell % s.rows}`, cell, side, ...(side === tideSeat ? { kind: TIDE } : {}) }];
  });

/** Every position of a script, the empty rack first. */
function positions(script: string): FourState[] {
  const all = [game.setup(CLASSIC, { seed: 'demo', n: 0 }, { firstSeat: 0 })];
  for (const code of script) {
    const s = all[all.length - 1]!;
    all.push(game.apply(s, game.decode!(code), s.turn).state);
  }
  return all;
}

/** Plays the last `live` moves of each script in turn, for ever. Under reduced motion it is one finished picture. */
function MiniRack({ scripts, label, live }: { scripts: readonly string[]; label: string; live: number }): ReactElement {
  const still = useReducedMotion() || live === 0;
  const games = useMemo(() => scripts.map(positions), [scripts]);
  const first = (n: number): number => Math.max(0, games[n]!.length - 1 - live);
  const [at, setAt] = useState(() => ({ game: 0, ply: first(0) }));
  const anim = useBoardAnimator(1);
  const game_ = games[at.game]!;
  const ply = still ? game_.length - 1 : at.ply;
  const s = game_[ply]!;

  useEffect(() => {
    if (still) return;
    let gone = false;
    const last = at.ply >= game_.length - 1;
    const timer = setTimeout(async () => {
      if (last) {
        const next = (at.game + 1) % games.length;
        setAt({ game: next, ply: first(next) });
        return;
      }
      const { col, row, seat } = game_[at.ply + 1]!.last!;
      await anim.run([{ t: 'drop', token: `${col}.${row}`, to: col * s.rows + row, side: seat, sfx: false }]);
      if (!gone) setAt({ game: at.game, ply: at.ply + 1 });
    }, last ? REST_MS * 1.5 : at.ply === first(at.game) ? REST_MS : BEAT_MS);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
    // `at` says everything about where the demo is
  }, [at, still]);

  const over = s.over?.kind === 'win' ? s.over : null;
  const marks: Mark[] = over ? over.lines.flat().map((cell) => ({ cell, kind: 'win' })) : [];
  return (
    <div className="relative w-[200px]" data-demo-rack="">
      <Board geometry={GEOMETRY} tokens={discsOf(s)} marks={marks} anim={anim} renderToken={renderDisc} label={label} />
      <RackFace key={at.game} cols={s.cols} rows={s.rows} lines={over && { cells: over.lines, side: over.winner }} drawMs={still ? 0 : 300} />
    </div>
  );
}

/** Whoever lost last time holds the first disc. */
function FirstDemo(): ReactElement {
  const me = useMe();
  const partner = usePartner();
  return (
    <div role="img" aria-label={DEMO_LABELS.first} className="flex items-end justify-center gap-10">
      {([[partner?.otter, 'worried', 0], [me.otter, 'happy', 1]] as const).map(([look, mood, side]) => (
        <div key={side} className="flex flex-col items-center gap-2">
          {side === 0 && (
            <span className="flex flex-col items-center text-sm font-bold text-ink-2">
              {FIRST_DEMO.tag}
              <svg viewBox="0 0 20 14" className="four-bob mt-1 h-3.5 w-5 text-accent"><path d="M2 2H18L10 13Z" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" /></svg>
            </span>
          )}
          <div className="relative">
            <OtterAvatar look={look} size={84} mood={mood} />
            <span className="absolute -bottom-1 -right-3"><Disc side={side} size={38} /></span>
          </div>
        </div>
      ))}
    </div>
  );
}

export const demos: Record<DemoId, () => ReactElement> = {
  drop: () => <MiniRack scripts={DEMO_SCRIPTS.drop} label={DEMO_LABELS.drop} live={4} />,
  lines: () => <MiniRack scripts={DEMO_SCRIPTS.lines} label={DEMO_LABELS.lines} live={3} />,
  full: () => <MiniRack scripts={DEMO_SCRIPTS.full} label={DEMO_LABELS.full} live={0} />,
  first: FirstDemo,
};
