// The end of a match (spec 4.12). The same words on both phones; fireworks only where they belong.
import { useContext, useEffect, useRef, useState, type PointerEvent, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Star } from 'lucide-react';
import { celebrate as fireworks, haptics, sfx } from '@/core/fx';
import { Badge, Button, Checkbox, cx } from '@/core/ui';
import type { BreakdownLine, Feat, LuckReport, ResultRecord, Seat, TableSession } from '@/kits/table-core-kit';
import { OverlayContext } from './TableShell';
import { TIDE_LEVELS, clip, stakeLine } from './copy';
import { nextStarter, resultHeadline } from './result';
import { KelpLaurel, SmallShell } from './small/art';
import { FairShakeCard } from './small/FairShakeCard';
import { ScoreSheet } from './small/ScoreSheet';
import { SheetOrInline } from './small/SheetOrInline';
import { SideFace } from './small/SideFace';
import { useStill } from './small/useStill';
import type { ResultTone } from './types';

const FEATS_SHOWN = 3;
const LUCK_SHOWN = 4;
const COUNT_MS = 500;
const DISMISS_PX = 70;

export interface ResultCardProps {
  session: TableSession<any, any, any>;
  lines?: BreakdownLine[];
  luck?: LuckReport | null;
  feats?: Feat[];
  onRematch?(matchId: string): void;
  onLobby?(): void;
  children?: ReactNode;
  record?: ResultRecord;
  celebrate?: boolean;
  onDismiss?(): void;
  /** Practice: "Change level". A game put away early: "New game". */
  onNew?(): void;
  /** `layout.hideWhoStarts`: no "Robin starts this time". */
  hideWhoStarts?: boolean;
  /** Title of the game, for the passport line. */
  gameTitle?: string;
}

/** Who celebrates on this phone. */
function playEffects(s: TableSession<any, any, any>, tone: ResultTone): void {
  const { outcome } = s;
  if (!outcome) return;
  if (outcome.kind === 'together') {
    sfx.play('success');
    if (outcome.tier === 3) fireworks('stars');
    return;
  }
  if (outcome.kind === 'draw') {
    sfx.play('success');
    return;
  }
  if (outcome.winner === s.me) {
    fireworks('confetti');
    sfx.play('win');
    haptics.success();
  } else sfx.play(tone === 'tide' ? 'pop' : 'tap');
}

export function ResultCard(p: ResultCardProps): ReactElement {
  const { session: s, record } = p;
  const layer = useContext(OverlayContext);
  const still = useStill();
  const heading = useRef<HTMLHeadingElement>(null);
  const [fairOpen, setFairOpen] = useState(false);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [drag, setDrag] = useState(0);
  const from = useRef<number | null>(null);
  const names: [string, string] = [s.seats[0].name, s.seats[1].name];
  const tideSeat: Seat | undefined = s.seats[0].who === 'tide' ? 0 : s.seats[1].who === 'tide' ? 1 : undefined;
  const words = resultHeadline({ matchId: s.matchId, mode: s.mode, outcome: s.outcome, calledOff: s.calledOff, names, scores: s.scores, tideSeat, botLevel: s.botLevel });
  const { outcome } = s;
  const scores = useCounting(outcome ? s.scores : undefined, p.celebrate === true && !still);
  const shine = useRef({ on: p.celebrate === true, session: s, tone: words.tone, passport: record?.passport === true });

  useEffect(() => {
    const e = shine.current;
    heading.current?.focus({ preventScroll: true });
    if (e.on) playEffects(e.session, e.tone);
  }, []);
  // the record can arrive a moment after the result: a new stamp still gets its shells
  const stamp = p.celebrate === true && record?.passport === true;
  useEffect(() => {
    if (!stamp) return;
    const timer = setTimeout(() => fireworks('shells'), 900);
    return () => clearTimeout(timer);
  }, [stamp]);

  const solo = s.mode === 'solo' || s.mode === 'tabletop';
  const run = (work: () => Promise<{ matchId: string }>): void => {
    setBusy(true);
    setProblem('');
    work().then(
      ({ matchId }) => {
        setBusy(false);
        p.onRematch?.(matchId);
      },
      (err: Error) => {
        setBusy(false);
        setProblem(err.name === 'TableError' ? err.message : "That didn't go through. Give it another tap.");
      },
    );
  };
  const rematch = (): void => {
    if (s.rematchId) p.onRematch?.(s.rematchId);
    else run(() => s.rematch(s.headStart ? { headStart: again ? s.headStart : undefined } : undefined));
  };
  const starter = record && !p.hideWhoStarts && !s.headStart && !solo ? s.seats[nextStarter(record)].name : null;
  const sub = s.rematchId || busy ? '' : starter ? `${starter} ${starter === 'You two' ? 'start' : 'starts'} this time` : s.mode === 'team' && s.botLevel ? TIDE_LEVELS[s.botLevel].name : '';
  const shown = p.lines ?? [];
  const feats = p.feats ?? [];
  const seeded = s.fair.words.length > 0 && !s.calledOff;
  const other: Seat = s.me === 0 ? 1 : 0;
  /** I am on the left everywhere on the card, as in the turn bar. */
  const mineFirst = <T,>(pair: readonly [T, T]): [T, T] => [pair[s.me], pair[other]];

  const grab = {
    onPointerDown: (e: PointerEvent) => {
      from.current = e.clientY;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => from.current !== null && setDrag(Math.max(0, e.clientY - from.current)),
    onPointerUp: () => {
      from.current = null;
      if (drag > DISMISS_PX) p.onDismiss?.();
      setDrag(0);
    },
    onPointerCancel: () => {
      from.current = null;
      setDrag(0);
    },
  };

  const card = (
    <section
      aria-label="Result" data-result data-tone-of={words.tone} data-slow={outcome?.kind === 'win' && outcome.winner !== s.me ? '' : undefined}
      className={cx(
        'ts-card flex flex-col rounded-t-[1.75rem] border-t border-line bg-surface shadow-pop',
        layer ? 'absolute inset-x-0 bottom-0 z-30 max-h-[72%]' : 'w-full rounded-b-card',
      )}
      style={drag ? { transform: `translateY(${drag}px)` } : undefined}
    >
      {p.onDismiss && (
        <div {...grab} className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center" data-grab>
          <span className="h-1.5 w-10 rounded-pill bg-line-strong" />
        </div>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pt-2 pb-4 *:shrink-0" data-result-body>
        {outcome && (
          <div className="flex items-center justify-center gap-6">
            {outcome.kind === 'together' ? (
              <div className="flex flex-col items-center gap-1">
                <span className="relative flex h-24 w-32 items-center justify-center">
                  <KelpLaurel size={112} />
                  <span className="flex -space-x-2">
                    <SideFace seat={s.seats[s.me]} size={46} mood="excited" />
                    <SideFace seat={s.seats[other]} size={46} mood="excited" />
                  </span>
                </span>
                <span className="flex gap-1" role="img" aria-label={`${outcome.tier} of 3 shells`}>
                  {[1, 2, 3].map((n) => <SmallShell key={n} on={n <= outcome.tier} />)}
                </span>
              </div>
            ) : (
              ([s.me, other] as Seat[]).map((seat) => {
                const won = outcome.kind === 'win' && outcome.winner === seat;
                const mood = outcome.kind === 'draw' ? 'love' : solo ? 'happy' : won ? 'excited' : 'happy';
                return (
                  <div key={seat} className="flex min-w-0 flex-col items-center" data-won={won}>
                    <span className="relative flex h-20 w-24 items-center justify-center">
                      {won && <KelpLaurel size={82} />}
                      <SideFace seat={s.seats[seat]} size={54} mood={mood} level={s.botLevel} />
                    </span>
                    <span className="max-w-28 truncate text-sm font-semibold">{clip(s.seats[seat].name, 14)}{won && <span className="sr-only">, winner</span>}</span>
                    {scores && <span className="nums font-display text-3xl leading-tight font-bold">{scores[seat]}</span>}
                  </div>
                );
              })
            )}
          </div>
        )}
        <div className="text-center">
          <h2 ref={heading} tabIndex={-1} className="font-display text-2xl leading-tight text-balance break-words outline-none" data-headline>{words.headline}</h2>
          <p className="mt-1 text-ink-2 text-balance" data-sub>{words.sub}</p>
          {s.stake && outcome && <p className="mt-2 text-sm font-semibold break-words">{stakeLine(s.stake)}</p>}
        </div>
        {shown.length > 0 && (
          <ScoreSheet
            columns={mineFirst(names)} rows={shown.map((l) => ({ label: l.label, values: mineFirst(l.values) }))}
            totals={s.scores && mineFirst(s.scores)}
          />
        )}
        {p.luck && words.tone !== 'called' && (
          <div className="rounded-control bg-surface-2 p-3">
            <p className="font-display text-lg leading-snug">{p.luck.headline}</p>
            <table className="mt-2 w-full text-sm">
              <thead className="text-xs text-ink-2">
                <tr>
                  <td />
                  <th scope="col" className="px-1 font-semibold">{clip(names[s.me], 10)}</th>
                  <th scope="col" className="px-1 font-semibold">{clip(names[other], 10)}</th>
                  {p.luck.lines.some((l) => l.expected) && <th scope="col" className="px-1 font-semibold">Usual</th>}
                </tr>
              </thead>
              <tbody>
                {p.luck.lines.slice(0, LUCK_SHOWN).map((l) => (
                  <tr key={l.label}>
                    <th scope="row" className="py-0.5 pr-2 text-left font-normal">{l.label}</th>
                    <td className="nums text-center font-semibold">{l.values[s.me]}</td>
                    <td className="nums text-center font-semibold">{l.values[other]}</td>
                    {l.expected && <td className="nums text-center text-ink-2">{l.expected}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {feats.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2" data-feats>
            {feats.slice(0, FEATS_SHOWN).map((f) => <Badge key={f.id} tone="shell" icon={Star}>{f.line}</Badge>)}
            {feats.length > FEATS_SHOWN && <Badge>+{feats.length - FEATS_SHOWN}</Badge>}
          </div>
        )}
        {record?.rewarded && (
          <p className="text-center text-sm text-balance text-ink-2" data-reward>
            Shells for you both, the same whoever took it.
            {record.passport && <span className="block text-balance">New stamp: {p.gameTitle ?? 'this game'} is in your Table Passport.</span>}
          </p>
        )}
        {p.children}
        {seeded && <Button variant="ghost" size="sm" className="self-center" onClick={() => setFairOpen(true)}>Fair Shake</Button>}
      </div>
      {/* outside the part that scrolls: another round is never below the fold */}
      <div className="flex shrink-0 flex-col gap-1.5 border-t border-line px-5 pt-3 pb-2" data-result-actions>
        {problem && <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-sm">{problem}</p>}
        {!s.calledOff && s.headStart && !s.rematchId && !solo && <Checkbox label="Head Start again?" value={again} onChange={setAgain} />}
        {s.calledOff ? (
          p.onNew && <Button block onClick={p.onNew}>New game</Button>
        ) : (
          <div className="flex gap-2">
            {solo && p.onNew && <Button variant="secondary" className="flex-1 px-2 whitespace-nowrap" onClick={p.onNew}>Change level</Button>}
            <Button className="flex-[1.2]" loading={busy} onClick={rematch}>{s.rematchId ? 'Join the rematch' : solo ? 'Play again' : 'Rematch'}</Button>
          </div>
        )}
        {!s.calledOff && sub && <p className="text-center text-xs text-ink-2">{sub}</p>}
        <div className="flex flex-wrap items-center justify-center gap-x-1">
          {p.onLobby && <Button variant="ghost" size="sm" className="px-2.5" onClick={p.onLobby}>Back to the games</Button>}
          {p.onDismiss && <Button variant="ghost" size="sm" className="px-2.5" onClick={p.onDismiss}>Look at the board</Button>}
        </div>
      </div>
      <div className="shrink-0 pb-safe" />
      <SheetOrInline open={fairOpen} onClose={() => setFairOpen(false)} title="Fair Shake"><FairShakeCard fair={s.fair} /></SheetOrInline>
    </section>
  );
  return layer ? createPortal(card, layer) : card;
}

/** Counts up from zero once, for a result that was just reached. */
function useCounting(scores: [number, number] | undefined, on: boolean): [number, number] | undefined {
  const [part, setPart] = useState(on ? 0 : 1);
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      setPart(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setPart(1);
    };
  }, [on]);
  if (!scores || part === 1) return scores;
  return [Math.round(scores[0] * part), Math.round(scores[1] * part)];
}
