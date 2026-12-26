// The end of a round: how many words came back, and the seeds where none did (spec 3.10).
import { useState } from 'react';
import { Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Card } from '@/core/ui';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { startedId } from '../components/Away';
import { ECHO_WORDS } from '../config';
import { useCreate } from '../hooks/useCreate';
import type { Later } from '../hooks/useLater';
import { usePair } from '../hooks/usePair';
import { isAnswered, loudestSeed, showsStars } from '../logic/score';
import { summaryLines, summaryTitle } from '../logic/tallies';
import type { EchoSession, EchoSummary, Seat } from '../logic/types';
import { CountingMeter, rewardsOf, useWayOn } from './SummaryParts';

const SEP = ' · ';

export function EchoSummaryView(p: {
  session: EchoSession; summary: EchoSummary; mySeat: Seat; result: FinishResult | undefined; fresh: boolean; canStart: boolean;
  followUp: ({ text: string; step: number } & Later) | undefined;
}) {
  const { summary, mySeat } = p;
  const nav = useNav();
  const { me, other } = usePair();
  const create = useCreate();
  const [all, setAll] = useState(false);
  const [talking, setTalking] = useState(false);
  const rows = summary.rows.filter(isAnswered).map((r) => ({
    word: r.word, mine: mySeat === 0 ? r.x : r.y, theirs: mySeat === 0 ? r.y : r.x, mineIn: new Set(r.pairs.map((q) => q[mySeat])), theirsIn: new Set(r.pairs.map((q) => q[mySeat === 0 ? 1 : 0])),
    near: r.pairs.some((q) => q[2]), n: r.pairs.length,
  }));
  const again = async (): Promise<void> => {
    const id = startedId(await create.startEcho());
    if (id) nav.go(`/s/${id}`, { replace: true });
  };
  const primary = useWayOn(p.session, p.result, p.canStart ? { label: 'Another five', onPress: () => void again() } : null);
  const words = (list: string[], joined: ReadonlySet<number>) => list.map((w, i) => (
    <span key={i} className="mr-2 inline-flex items-center gap-1 leading-relaxed [overflow-wrap:anywhere]">
      {w}{joined.has(i) ? <Waves size={15} className="text-accent" aria-label="echo" /> : null}
    </span>
  ));

  return (
    <>
      <SummaryCard title={summaryTitle(summary)} lines={summaryLines(summary, loudestSeed(summary))} rewards={rewardsOf(p.result)} primary={primary} people={[me, other]}
        splits={rows.filter((r) => r.n === 0).map((r) => ({ label: r.word, a: r.mine.join(SEP), b: r.theirs.join(SEP) }))}
        secondary={summary.answered > 0 ? { label: all ? 'Hide the seeds' : 'See every seed', onPress: () => setAll((v) => !v) } : undefined}>
        {summary.answered > 0 ? (
          <CountingMeter gains={rows.map((r) => r.n)} of={summary.of} label="echoes" fresh={p.fresh} celebrate={summary.full && summary.stars === 3} {...(showsStars(summary) ? { stars: summary.stars } : {})} />
        ) : null}
      </SummaryCard>
      {all ? (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.word}>
              <Card>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-lg font-semibold leading-tight">{r.word}</p>
                  <p className="nums shrink-0 text-sm font-bold text-ink-2">{r.n} of {ECHO_WORDS}</p>
                </div>
                <p className="mt-2 text-[0.9375rem]"><b className="mr-2 text-sm text-ink-2">You</b>{words(r.mine, r.mineIn)}</p>
                <p className="mt-1 text-[0.9375rem]"><b className="mr-2 text-sm text-ink-2">{other.name}</b>{words(r.theirs, r.theirsIn)}</p>
                {r.near ? <p className="mt-1.5 text-sm text-ink-2">One of these is an echo by near spelling.</p> : null}
              </Card>
            </li>
          ))}
        </ul>
      ) : null}
      {p.followUp ? (
        <div>
          <p className="mb-2 px-1 text-sm font-bold leading-snug text-ink-2">On “{summary.rows[p.followUp.step]!.word}”</p>
          <FollowUp text={p.followUp.text} onTellMeLater={p.followUp.onTellMeLater} laterDone={p.followUp.done} onTalking={() => setTalking(true)} />
        </div>
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
