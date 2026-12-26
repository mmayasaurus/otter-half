// After a shared rack: sealed until both have combed it, then the reel and everything that washed up.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { celebrate, useReducedMotion } from '@/core/fx';
import { useMe, usePartner } from '@/core/sdk';
import { Avatar, Badge, formatClock, PartnerGate, Screen, type BadgeProps } from '@/core/ui';
import { TRACE_SCORE, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, usePuzzle } from '@/kits/word-duo-kit';
import { Haul } from '../components/Haul';
import { Letters, Vanished, Words } from '../components/Gate';
import { NextSteps, Scoreboard, SealedView } from '../components/ResultParts';
import { AskedWords, CatchCard, CountUp, DeepFinds, GotAway, MissedCatch } from '../components/WordViews';
import { ID, RACK_SECONDS } from '../config';
import { fill, many, pickLine, SEALED_LINE, STYLE_LABEL, VERDICT, type Situation } from '../data/copy';
import { extra, puzzleOpts, reportRack, shareFinds, type RoundRef } from '../hooks/rounds';
import { useRecords } from '../hooks/useRounds';
import { useResult } from '../hooks/useResult';
import { useReveal } from '../hooks/useReveal';
import { makeRackPayload, namedCatch, solve } from '../logic/rack';
import { catchRows, compareLists, ECHO_TIERS, echoTier, longestOf, missedWords, sortWords, type Comparison } from '../logic/score';
import { caughtWord } from '../logic/solo';
import type { FlotsamEntry, RackPayload, RoundDoc, Style } from '../logic/types';
import { rackKey } from '../logic/views';

export function RackResult({ roundId }: { roundId: string }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { round, loading, sealed, markSeen } = useResult<FlotsamEntry>(roundId);
  const ref = useMemo<RoundRef | null>(() => round ? { roundId, round, me, partner } : null, [roundId, round, me, partner]);
  return (
    <Screen title={round?.name ?? 'Flotsam'} subtitle={round?.style ? STYLE_LABEL[round.style] : undefined} back={() => nav.go('/')}>
      <PartnerGate>
        {!ref ? (loading ? <PuzzleShimmer /> : <Vanished />) : !sealed.mine ? <PuzzleShimmer /> : (
          <Words>{(dict) => <Page dict={dict} roundRef={ref} sealed={sealed} markSeen={markSeen} />}</Words>
        )}
      </PartnerGate>
    </Screen>
  );
}

interface PageProps {
  dict: Dictionary;
  roundRef: RoundRef;
  sealed: ReturnType<typeof useResult<FlotsamEntry>>['sealed'];
  markSeen(): void;
}
function Page({ dict, roundRef, sealed, markSeen }: PageProps) {
  const { roundId, round, partner } = roundRef;
  const handle = usePuzzle<RackPayload>(ID, rackKey(roundId), (seed) => makeRackPayload(dict, seed), puzzleOpts(dict));
  const mine = sealed.mine;
  if (!mine) return null;
  if (sealed.theirs) {
    const theirs = sealed.theirs;
    return <Letters handle={handle}>{(rack) => <Revealed dict={dict} rack={rack} roundRef={roundRef} mine={mine} theirs={theirs} markSeen={markSeen} />}</Letters>;
  }
  if (round.status === 'banked') return <Letters handle={handle}>{(rack) => <Banked dict={dict} rack={rack} roundRef={roundRef} mine={mine} />}</Letters>;
  return (
    <SealedView
      roundRef={roundRef} sealed={sealed} entry={mine} dict={dict} seconds={handle.puzzle?.payload.seconds ?? null}
      mine={<MyHaul entry={mine} dict={dict} />} note={fill(SEALED_LINE, { partner: partner?.name ?? 'your partner' })}
    >
      <AskedWords from={mine.startedAt} to={mine.endedAt} />
    </SealedView>
  );
}

function MyHaul({ entry, dict }: { entry: FlotsamEntry; dict: Dictionary }) {
  const words = sortWords(entry.words);
  const whole = caughtWord(entry);
  return (
    <div data-testid="my-haul">
      <p><span className="nums font-display text-3xl font-bold" data-testid="sealed-raw">{entry.raw}</span> <span className="text-ink-2">{entry.raw === 1 ? 'point' : 'points'} · {many(words.length, 'word')}</span></p>
      <p className="mb-3 font-bold">{whole ? `You hauled in ${whole.toUpperCase()}${entry.catchAt === null ? '' : ` at ${formatClock(entry.catchAt)}`}.` : 'The catch stayed out there.'}</p>
      {words.length === 0 ? <p className="text-ink-2">{pickLine(VERDICT.zero, String(entry.startedAt))}</p> : (
        <ul className="columns-2 gap-4">
          {words.map((w) => (
            <li key={w} className="flex min-h-7 break-inside-avoid items-baseline justify-between gap-2 border-b border-line">
              <span className="min-w-0"><b>{w}</b>{dict.isDeepFind(w) && <span className="text-xs text-ink-2"> deep find</span>}</span>
              <span className="nums text-sm text-ink-2">{TRACE_SCORE(w.length)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Banked({ dict, rack, roundRef, mine }: { dict: Dictionary; rack: RackPayload; roundRef: RoundRef; mine: FlotsamEntry }) {
  const solution = solve(dict, rack.letters);
  const missed = missedWords(solution, mine.words, (w) => dict.isDenied(w));
  const whole = namedCatch(solution);
  return (
    <div className="flex flex-col gap-6" data-testid="banked">
      <p className="text-center font-bold">Banked as a solo run</p>
      <MyHaul entry={mine} dict={dict} />
      {mine.catchAt === null && whole && <MissedCatch word={whole} seed={roundRef.roundId} />}
      <GotAway {...missed} />
      <DeepFinds dict={dict} mine={mine.words} />
      <NextSteps roundRef={roundRef} dict={dict} />
    </div>
  );
}

interface RevealedProps {
  dict: Dictionary;
  rack: RackPayload;
  roundRef: RoundRef;
  mine: FlotsamEntry;
  theirs: FlotsamEntry;
  markSeen(): void;
}

function Revealed({ dict, rack, roundRef, mine, theirs, markSeen }: RevealedProps) {
  const still = useReducedMotion();
  const style = roundRef.round.style ?? 'clash';
  const cmp = useMemo(() => compareLists(mine.words, theirs.words, style), [mine.words, theirs.words, style]);
  const { stage, watched, replay } = useReveal({
    ref: roundRef, mine, theirs, markSeen,
    async report() {
      const pearls = await reportRack(roundRef, dict, rack, mine, theirs);
      await extra('sharing deep finds', () => shareFinds(dict, mine.words));
      return pearls;
    },
  });
  if (stage === 'loading') return <PuzzleShimmer />;
  if (stage === 'reel') {
    return (
      <Haul
        shared={cmp.shared} style={style}
        onDone={() => {
          watched();
          if (cmp.scoreA === cmp.scoreB && !still) celebrate('hearts', { count: 22 });
        }}
      />
    );
  }
  return <Results dict={dict} rack={rack} roundRef={roundRef} mine={mine} theirs={theirs} cmp={cmp} style={style} onReplay={replay} />;
}

function verdictOf(style: Style, cmp: Comparison, mine: readonly string[], theirs: readonly string[], seed: string, partner: string): string {
  const margin = cmp.scoreA - cmp.scoreB;
  const what: Situation = mine.length + theirs.length === 0 ? 'zero'
    : style === 'echo' ? `echo${echoTier(cmp.shared.length)}`
      : margin === 0 ? 'draw' : margin > 0 ? 'clashWin' : 'clashLoss';
  // A line that praises a word needs one that still counts.
  const word = longestOf(mine.filter((w) => !cmp.shared.includes(w)));
  const lines = word ? VERDICT[what] : VERDICT[what].filter((l) => !l.includes('{word}'));
  const n = style === 'echo' ? cmp.shared.length : Math.abs(margin);
  return pickLine(lines, seed, { partner, n, word: word.toUpperCase() });
}

export function Results({ dict, rack, roundRef, mine, theirs, cmp, style, onReplay }: Omit<RevealedProps, 'markSeen'> & { cmp: Comparison; style: Style; onReplay?(): void }) {
  const { roundId, partner, me } = roundRef;
  const records = useRecords(me.id);
  const solution = useMemo(() => solve(dict, rack.letters), [dict, rack.letters]);
  if (!partner) return null;
  const echo = style === 'echo';
  const margin = cmp.scoreA - cmp.scoreB;
  const missed = missedWords(solution, [...mine.words, ...theirs.words], (w) => dict.isDenied(w));
  const both = mine.catchAt !== null && theirs.catchAt !== null;
  const caught = both ? 'Both found the catch.' : mine.catchAt !== null ? 'You found the catch.' : theirs.catchAt !== null ? `${partner.name} found the catch.` : 'Nobody found the catch.';
  const best = rack.seconds === RACK_SECONDS && mine.raw > 0 && records?.bestRaw === mine.raw;
  return (
    <div className="flex flex-col gap-6" data-testid="result">
      <Scoreboard
        margin={margin} mine={<CountUp value={cmp.scoreA} />} theirs={<CountUp value={cmp.scoreB} />} seed={roundId} onReplay={onReplay}
        spoken={`${many(cmp.shared.length, 'word')} ${echo ? 'echoed' : 'clashed'}. You ${cmp.scoreA}, ${partner.name} ${cmp.scoreB}. ${caught}`}
        crown={margin === 0 ? 'In sync' : echo ? `Top comber: ${margin > 0 ? 'you' : partner.name}` : margin > 0 ? 'Your tide' : `${partner.name}'s tide`}
        verdict={verdictOf(style, cmp, mine.words, theirs.words, roundId, partner.name)}
        badges={best && <Badge tone="good">Your best rack yet</Badge>}
        headline={echo && <><h2 className="font-display text-3xl font-bold">{ECHO_TIERS[echoTier(cmp.shared.length)]}</h2><p className="text-ink-2">{cmp.scoreA + cmp.scoreB} together</p></>}
      />
      <NextSteps roundRef={roundRef} dict={dict} />
      <section aria-label="Both hauls" className="grid grid-cols-2 gap-3" data-testid="columns">
        <Column side="me" words={mine.words} shared={cmp.shared} style={style} dict={dict} total={mine.raw} />
        <Column side="partner" words={theirs.words} shared={cmp.shared} style={style} dict={dict} total={theirs.raw} />
      </section>
      <CatchCard rows={catchRows(solution.fullLength, mine, theirs)} name={namedCatch(solution) ?? ''} seed={roundId} />
      <GotAway {...missed} />
      <DeepFinds dict={dict} mine={mine.words} theirs={theirs.words} />
      <AskedWords from={mine.startedAt} to={mine.endedAt} />
    </div>
  );
}

function Column({ side, words, shared, style, dict, total }: { side: 'me' | 'partner'; words: readonly string[]; shared: readonly string[]; style: Style; dict: Dictionary; total: number }) {
  const me = useMe();
  const partner = usePartner();
  const member = side === 'me' ? me : partner;
  if (!member) return null;
  const tag: BadgeProps['tone'] = style === 'echo' ? 'accent' : 'neutral';
  return (
    <div className="min-w-0 rounded-card border-2 border-line bg-surface p-3" data-testid={`column-${side}`}>
      <h3 className="mb-2 flex items-center gap-2 font-bold"><Avatar member={member} size={28} decorative /><span className="min-w-0 truncate">{side === 'me' ? 'You' : member.name}</span></h3>
      <ul>
        {sortWords(words).map((w) => {
          const both = shared.includes(w);
          const worth = TRACE_SCORE(w.length);
          return (
            <li key={w} className={`-mx-1.5 flex min-h-8 items-center justify-between gap-1 rounded-control px-1.5 ${both ? (style === 'echo' ? 'bg-accent-soft' : 'bg-surface-2') : ''}`} data-shared={both}>
              <span className="min-w-0 break-words"><b className={both && style === 'clash' ? 'text-ink-2' : ''}>{w}</b>{dict.isDeepFind(w) && <span title="Deep find" aria-label="deep find" role="img"> 🫧</span>}</span>
              <span className="nums shrink-0 text-sm text-ink-2">
                {!both ? worth : style === 'clash' ? <><s>{worth}</s> <b>±0</b><span className="sr-only"> shared</span></> : <><span className="sr-only">shared, </span>{worth} <b className="text-ink">×2</b></>}
              </span>
            </li>
          );
        })}
      </ul>
      {words.length === 0 && <p className="text-sm text-ink-2">An empty bucket.</p>}
      <p className="mt-2 border-t border-line pt-2 text-sm text-ink-2">{many(words.length, 'word')} · <span className="nums">{total}</span> raw</p>
      {shared.length > 0 && side === 'me' && <p className="mt-1"><Badge tone={tag}>{shared.length} {style === 'echo' ? (shared.length === 1 ? 'echo' : 'echoes') : 'clashed'}</Badge></p>}
    </div>
  );
}
