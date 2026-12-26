// The end of a run: what landed, one line to talk about, one clue to stamp (spec 3.9).
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { Card, cx, toast } from '@/core/ui';
import { giveStamp } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, StampTray, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { BuoyLine } from '../components/BuoyLine';
import { MODULE_ID } from '../config';
import type { Later } from '../hooks/useLater';
import { usePair } from '../hooks/usePair';
import type { MyView } from '../hooks/useViews';
import { BAND_NAMES, isScored, scoreLine, showsStars } from '../logic/score';
import { summaryLines, summaryTitle } from '../logic/tallies';
import { apartText, pointsText } from '../logic/text';
import type { BuoySession, BuoySummary, Seat, StampKind } from '../logic/types';
import { CountingMeter, Sweep, rewardsOf, useWayOn } from './SummaryParts';

export function BuoySummaryView(p: {
  session: BuoySession; summary: BuoySummary; mySeat: Seat; view: MyView; result: FinishResult | undefined; fresh: boolean; canStart: boolean;
  followUp: ({ text: string; line: number } & Later) | undefined;
}) {
  const { summary, view, mySeat, session } = p;
  const nav = useNav();
  const { me, partner, other } = usePair();
  const [all, setAll] = useState(false);
  const [talking, setTalking] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const rows = summary.rows.map((row, line) => ({ row, line })).filter((r): r is typeof r & { row: { clue: string; mark: number; d: number; points: 0 | 2 | 3 | 4 } } => isScored(r.row));
  const theirs = rows.filter((r) => r.row.giver !== mySeat);
  const given = view.doc.stamp;
  const target = given?.line ?? chosen ?? (theirs.length === 1 ? theirs[0]!.line : null);
  const primary = useWayOn(session, p.result, p.canStart ? { label: 'Another run', onPress: () => nav.go('/new', { replace: true }) } : null);

  const stamp = async (kind: StampKind): Promise<void> => {
    const hit = theirs.find((r) => r.line === target);
    if (!hit || !partner || given) return;
    try {
      await giveStamp(partner.id, kind, { moduleId: MODULE_ID, label: hit.row.clue, roundKey: session.id });
      await view.patch({ stamp: { line: hit.line, kind } });
    } catch (err) {
      console.warn('[party-same-wave] stamp', err);
      toast('The stamp did not land. Try once more.', { tone: 'warn' });
    }
  };

  return (
    <>
      <div className="relative">
      <Sweep on={p.fresh && summary.scored > 0 && summary.openWater === 0} />
      <SummaryCard title={summaryTitle(summary)} lines={summaryLines(summary)} rewards={rewardsOf(p.result)} primary={primary}
        secondary={summary.scored > 0 ? { label: all ? 'Hide the lines' : 'See every line', onPress: () => setAll((v) => !v) } : undefined}>
        {summary.scored > 0 ? (
          <CountingMeter gains={rows.map((r) => r.row.points)} of={summary.of} label="on the same wave" fresh={p.fresh} celebrate={summary.full && summary.stars === 3}
            {...(showsStars(summary) ? { stars: summary.stars } : {})} />
        ) : null}
      </SummaryCard>
      </div>

      {all ? (
        <ul className="flex flex-col gap-3">
          {rows.map(({ row, line }) => {
            const { band } = scoreLine(row.target, row.mark);
            const giver = row.giver === mySeat ? me : other;
            return (
              <li key={line}>
                <Card>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0 font-display text-lg font-semibold leading-tight [overflow-wrap:anywhere]">“{row.clue}”</p>
                    <p className="shrink-0 text-sm font-bold text-ink-2">{giver.id === me.id ? 'You' : giver.name}</p>
                  </div>
                  <p className="mb-2 mt-1 text-sm leading-snug text-ink-2">{row.left} <span aria-hidden="true">↔</span><span className="sr-only">to</span> {row.right}</p>
                  <BuoyLine compact left={row.left} right={row.right} target={row.target} showRings marker={row.mark} who={row.giver === mySeat ? other : me} />
                  <p className="nums mt-2 text-sm font-bold leading-snug">{BAND_NAMES[band]} · {pointsText(row.points)} · {apartText(row.d)}</p>
                </Card>
              </li>
            );
          })}
        </ul>
      ) : null}

      {p.followUp ? (
        <div>
          <p className="mb-2 px-1 text-sm font-bold leading-snug text-ink-2">Your widest line: “{summary.rows[p.followUp.line]!.clue}”</p>
          <FollowUp text={p.followUp.text} onTellMeLater={p.followUp.onTellMeLater} laterDone={p.followUp.done} onTalking={() => setTalking(true)} />
        </div>
      ) : null}

      {theirs.length > 0 && partner ? (
        <Card>
          <h2 className="font-display text-lg font-semibold">Stamp a clue?</h2>
          <p className="mt-0.5 text-sm text-ink-2">{given ? 'Stamped. One per run.' : theirs.length > 1 ? 'Pick the one that got you, then press a stamp on it.' : 'One stamp, for this one.'}</p>
          <div role="radiogroup" aria-label={`${other.name}'s clues`} className="mt-3 flex flex-col gap-2">
            {theirs.map(({ row, line }) => (
              <button key={line} type="button" role="radio" aria-checked={target === line} disabled={Boolean(given)} onClick={() => setChosen(line)}
                className={cx('min-h-11 rounded-control border-2 bg-surface-2 px-3.5 py-2 text-left font-semibold leading-snug text-ink [overflow-wrap:anywhere]',
                  target === line ? 'border-primary' : 'border-transparent', given && target !== line && 'opacity-60')}>“{row.clue}”</button>
            ))}
          </div>
          <div className="mt-4"><StampTray onStamp={(k) => void stamp(k)} given={given?.kind} disabled={target === null} /></div>
        </Card>
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}
