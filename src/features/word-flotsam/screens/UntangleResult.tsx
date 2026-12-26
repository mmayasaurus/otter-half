// Ten knots, side by side once both of us have had a go.
import { useEffect, useMemo, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { Badge, Card, cx, PartnerGate, Screen, Section } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, usePuzzle } from '@/kits/word-duo-kit';
import { Letters, Vanished, Words } from '../components/Gate';
import { NextSteps, Scoreboard, SealedView } from '../components/ResultParts';
import { ID, UNTANGLE_CEILING_MS } from '../config';
import { fill, pickLine, SEALED_KNOTS, VERDICT } from '../data/copy';
import { puzzleOpts, reportUntangle, type RoundRef } from '../hooks/rounds';
import { useRecords } from '../hooks/useRounds';
import { useResult } from '../hooks/useResult';
import { useReveal } from '../hooks/useReveal';
import type { UntangleEntry, UntanglePayload } from '../logic/types';
import { compareUntangle, makeUntangle, stopwatch } from '../logic/untangle';
import { knotsKey } from '../logic/views';

export function UntangleResult({ roundId }: { roundId: string }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { round, loading, sealed, markSeen } = useResult<UntangleEntry>(roundId);
  const ref = useMemo<RoundRef | null>(() => round ? { roundId, round, me, partner } : null, [roundId, round, me, partner]);
  return (
    <Screen title="Untangle" subtitle={round?.name} back={() => nav.go('/')}>
      <PartnerGate>
        {!ref ? (loading ? <PuzzleShimmer /> : <Vanished />) : !sealed.mine ? <PuzzleShimmer /> : (
          <Words>{(dict) => <Page dict={dict} roundRef={ref} sealed={sealed} markSeen={markSeen} />}</Words>
        )}
      </PartnerGate>
    </Screen>
  );
}

function Page({ dict, roundRef, sealed, markSeen }: { dict: Dictionary; roundRef: RoundRef; sealed: ReturnType<typeof useResult<UntangleEntry>>['sealed']; markSeen(): void }) {
  const { roundId, round, partner } = roundRef;
  const handle = usePuzzle<UntanglePayload>(ID, knotsKey(roundId), (seed) => makeUntangle(dict, seed), puzzleOpts(dict));
  const { mine, theirs } = sealed;
  if (!mine) return null;
  return (
    <Letters handle={handle}>
      {({ scrambles }) => {
        if (theirs) return <Revealed dict={dict} scrambles={scrambles} roundRef={roundRef} mine={mine} theirs={theirs} markSeen={markSeen} />;
        if (round.status === 'banked') {
          return (
            <div className="flex flex-col gap-6" data-testid="banked">
              <p className="text-center font-bold">Banked as a solo run</p>
              <MyTen entry={mine} scrambles={scrambles} />
              <NextSteps roundRef={roundRef} dict={dict} />
            </div>
          );
        }
        return (
          <SealedView
            roundRef={roundRef} sealed={sealed} entry={mine} dict={dict} seconds={UNTANGLE_CEILING_MS / 1000}
            mine={<MyTen entry={mine} scrambles={scrambles} />} note={fill(SEALED_KNOTS, { partner: partner?.name ?? 'your partner' })}
          />
        );
      }}
    </Letters>
  );
}

const timeOf = (ms: number | null): string => (ms === null ? 'skipped' : stopwatch(ms));

function MyTen({ entry, scrambles }: { entry: UntangleEntry; scrambles: readonly string[] }) {
  return (
    <div data-testid="my-ten">
      <p className="mb-2"><span className="nums font-display text-3xl font-bold" data-testid="sealed-total">{stopwatch(entry.totalMs)}</span> <span className="text-ink-2">{entry.skips > 0 ? `with ${entry.skips * 20} s for skips` : 'no skips'}</span></p>
      <ol>
        {scrambles.map((s, i) => (
          <li key={i} className="flex min-h-9 items-center justify-between gap-2 border-b border-line last:border-0">
            <span className="min-w-0"><span className="text-sm tracking-wider text-ink-2">{s.toUpperCase()}</span> <b>{entry.answers[i] ?? ''}</b></span>
            <span className="nums shrink-0 text-sm text-ink-2">{timeOf(entry.times[i] ?? null)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Revealed({ dict, scrambles, roundRef, mine, theirs, markSeen }: { dict: Dictionary; scrambles: readonly string[]; roundRef: RoundRef; mine: UntangleEntry; theirs: UntangleEntry; markSeen(): void }) {
  const { roundId, partner, me } = roundRef;
  const records = useRecords(me.id);
  // Nothing to slide together here: the table is the reveal.
  const { stage, watched } = useReveal({ ref: roundRef, mine, theirs, markSeen, report: () => reportUntangle(roundRef, mine, theirs) });
  if (stage === 'loading' || !partner) return <PuzzleShimmer />;
  if (stage === 'reel') return <Straightaway onSeen={watched} />;
  const outcome = compareUntangle(mine.totalMs, theirs.totalMs);
  const gap = (Math.abs(Math.round(mine.totalMs / 100) - Math.round(theirs.totalMs / 100)) / 10).toFixed(1);
  const cell = (own: number | null, other: number | null, whose: string): ReactNode => {
    const faster = own !== null && (other === null || Math.round(own / 100) < Math.round(other / 100));
    return (
      <td className={cx('nums py-1.5 text-right text-sm', faster ? 'font-bold' : 'text-ink-2')}>
        {faster && <span role="img" aria-label={`${whose} faster`}>⚡</span>}{own === null ? '–' : stopwatch(own)}
      </td>
    );
  };
  return (
    <div className="flex flex-col gap-6" data-testid="result">
      <Scoreboard
        margin={outcome === 'draw' ? 0 : outcome === 'win' ? 1 : -1} mine={stopwatch(mine.totalMs)} theirs={stopwatch(theirs.totalMs)} seed={roundId}
        crown={outcome === 'draw' ? 'In sync' : outcome === 'win' ? 'Quicker paws' : `${partner.name}'s paws were quicker`}
        verdict={pickLine(VERDICT[outcome === 'draw' ? 'draw' : outcome === 'win' ? 'untangleWin' : 'untangleLoss'], roundId, { partner: partner.name, n: gap })}
        spoken={`You ${stopwatch(mine.totalMs)}, ${partner.name} ${stopwatch(theirs.totalMs)}.`}
        badges={records?.bestUntangleMs === mine.totalMs && <Badge tone="good">Your fastest yet</Badge>}
      />
      <NextSteps roundRef={roundRef} dict={dict} />
      <Section title="Knot by knot">
        <Card padded="sm">
          <table className="w-full" data-testid="knots">
            <thead><tr className="text-sm text-ink-2"><th className="text-left font-bold">Word</th><th className="text-right font-bold">You</th><th className="max-w-24 truncate text-right font-bold">{partner.name}</th></tr></thead>
            <tbody>
              {scrambles.map((s, i) => {
                const a = mine.times[i] ?? null;
                const b = theirs.times[i] ?? null;
                return (
                  <tr key={i} className="border-t border-line">
                    <th scope="row" className="py-1.5 text-left font-bold">{dict.anagrams(s, 'common')[0] ?? mine.answers[i] ?? theirs.answers[i] ?? s}</th>
                    {cell(a, b, 'You were')}{cell(b, a, `${partner.name} was`)}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line text-sm"><th scope="row" className="py-1.5 text-left text-ink-2">Skips</th><td className="nums text-right">+{mine.skips * 20} s</td><td className="nums text-right">+{theirs.skips * 20} s</td></tr>
            </tfoot>
          </table>
        </Card>
      </Section>
    </div>
  );
}

function Straightaway({ onSeen }: { onSeen(): void }) {
  // The first look counts as seen at once.
  useEffect(() => onSeen(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <PuzzleShimmer />;
}
