// The end of a round: truths found together, points side by side, one thing to talk about (spec 3.7).
import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { rng } from '@/core/gamekit';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, toast } from '@/core/ui';
import { leaveTo } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, PartnerOtter, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { FACTS_PER_ROUND } from '../config';
import { FOLLOW_UPS } from '../content/tips';
import { useFactsSessions } from '../hooks/useFactsSessions';
import { useStoryLine } from '../hooks/useLater';
import { usePair } from '../hooks/usePair';
import type { MyView } from '../hooks/useViews';
import { summaryLines, summaryTitle } from '../logic/score';
import type { FactsSession, FactsSummary as Summary } from '../logic/types';
import { FactList, pickText, shown } from '../parts/FactList';
import { FakeStamp } from '../parts/FakeStamp';
import { ShellGlyph } from '../parts/glyphs';
import { useCountUp } from '../parts/motion';

/** Both totals counting up side by side, and one shell for every truth we both found. */
function ScoreBoard({ summary, seat, fresh }: { summary: Summary; seat: 0 | 1; fresh: boolean }): JSX.Element {
  const { me, other } = usePair();
  const reduced = useReducedMotion();
  const { together, played, pts } = summary;
  const [mine, theirs] = [pts[seat], pts[seat === 0 ? 1 : 0]];
  const a = useCountUp(mine, fresh);
  const b = useCountUp(theirs, fresh);
  const lit = useCountUp(together, fresh, 220);
  useEffect(() => { if (fresh && lit > 0) sfx.play('pop', { pitch: 1 + lit * 0.08, volume: 0.5 }); }, [fresh, lit]);
  useEffect(() => {
    if (fresh && together === FACTS_PER_ROUND && lit === together) { celebrate('shells'); haptics.success(); }
  }, [fresh, together, lit]);
  const side = (who: typeof me | typeof other, name: string, n: number, total: number) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <PartnerOtter who={who} size={64} mood={total > (total === mine ? theirs : mine) && !reduced ? 'delighted' : 'idle'} silent />
      <p className="nums font-display text-[2.25rem] font-semibold leading-none" aria-hidden="true">{n}</p>
      <p className="max-w-full text-sm font-bold text-ink-2 [overflow-wrap:anywhere]" aria-hidden="true">{name}</p>
    </div>
  );
  return (
    <Card padded="lg" aria-hidden="true">
      <div className="flex items-start justify-center gap-4">{side(me, 'You', a, mine)}{side(other, other.name, b, theirs)}</div>
      <div className="mt-4 flex flex-wrap justify-center gap-2 border-t border-line pt-4">
        {Array.from({ length: played }, (_, i) => <ShellGlyph key={i} full={i < lit} size={32} />)}
      </div>
    </Card>
  );
}

export function FactsSummaryView(p: { session: FactsSession; summary: Summary; view: MyView; result: FinishResult | undefined; fresh: boolean }): JSX.Element {
  const { session, summary, view } = p;
  const nav = useNav();
  const { me, partner, other, seat } = usePair();
  const { canBank, resume } = useFactsSessions();
  const addLine = useStoryLine();
  const [every, setEvery] = useState(false);
  const [talking, setTalking] = useState(false);
  const facts = session.config.facts;
  const rows = summary.rows.filter((r) => r.counted);
  const flip = seat === 1;
  const names: [string, string] = flip ? [other.name, me.name] : [me.name, other.name];
  const followUp = rng(session.seed).pick([...FOLLOW_UPS]);
  const later = async (): Promise<void> => {
    if (view.doc.later || !await addLine(followUp, partner?.id)) return;
    await view.patch({ later: true });
    toast('On the list for later.');
  };
  const back = p.result?.returnTo ?? session.launch?.returnTo;
  const primary = back ? { label: 'Back to Moonpath', onPress: () => leaveTo(back) }
    : canBank && resume.length === 0 ? { label: 'Deal another', onPress: () => nav.go('/new', { replace: true }) }
      : { label: 'Done', onPress: () => nav.go('/', { replace: true }) };

  return (
    <>
      {summary.played > 0 ? <ScoreBoard summary={summary} seat={seat} fresh={p.fresh} /> : null}
      <SummaryCard title={summaryTitle(summary)} lines={summaryLines(summary, names, seat)} people={[me, other]}
        splits={rows.map((r) => {
          const fact = facts[r.f]!;
          const [my, their] = flip ? [r.yPick!, r.xPick!] : [r.xPick!, r.yPick!];
          const [mineF, theirF] = flip ? [r.yFake, r.xFake] : [r.xFake, r.yFake];
          return { label: shown(fact.answer, fact), a: my === 'T' ? '✓ the truth' : pickText(my, fact, theirF), b: their === 'T' ? '✓ the truth' : pickText(their, fact, mineF) };
        })}
        rewards={p.result && (p.result.shells > 0 || p.result.pearls > 0) ? { shells: p.result.shells, pearls: p.result.pearls } : undefined}
        primary={primary} secondary={rows.length > 0 ? { label: every ? 'Hide the facts' : 'See every fact', onPress: () => setEvery((v) => !v) } : undefined}>
        {rows.length > 0 ? <FollowUp text={followUp} onTellMeLater={() => void later()} laterDone={Boolean(view.doc.later)} onTalking={() => setTalking(true)} /> : null}
      </SummaryCard>
      {every ? <FactList rows={summary.rows} facts={facts} seat={seat} names={{ me: me.name, other: other.name }} /> : null}
      <FakeStamp session={session} view={view} fakes={rows.flatMap((r) => {
        const fake = flip ? r.xFake : r.yFake;
        return fake === null || r.twin ? [] : [{ f: r.f, text: shown(fake, facts[r.f]!) }];
      })} />
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
