// The end of a set: what matched, who called what, one split to talk about, one stamp to give (spec 3.6).
import { useEffect, useState } from 'react';
import { celebrate, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Card, cx, toast } from '@/core/ui';
import { giveStamp, leaveTo, matchLine } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, StampTray, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { MODULE_ID } from '../config';
import { ALL_MATCHED } from '../content/followups';
import { usePair } from '../hooks/usePair';
import type { MyView } from '../hooks/useViews';
import { Because, clip } from '../parts/Answer';
import { isFullTwin, rowFor, summaryLines, summaryTitle } from '../logic/score';
import type { MyRow } from '../logic/score';
import type { DilemmaSession, DilemmaSummary as Summary } from '../logic/types';

const COUNT_STEP_MS = 160;

/** The match line counts up one twin at a time, once, when the summary first appears. */
function useCounted(summary: Summary, fresh: boolean): string {
  const reduced = useReducedMotion();
  const [n, setN] = useState(() => (fresh && !reduced ? Math.min(1, summary.twins) : summary.twins));
  useEffect(() => {
    if (n >= summary.twins) return undefined;
    const id = setTimeout(() => setN((k) => k + 1), COUNT_STEP_MS);
    return () => clearTimeout(id);
  }, [n, summary.twins]);
  return n >= summary.twins ? summaryTitle(summary) : matchLine(n, summary.answered);
}

export function DilemmaSummaryView(p: {
  session: DilemmaSession; summary: Summary; view: MyView; result: FinishResult | undefined; fresh: boolean; canDeal: boolean;
  followUpFor: (step: number) => { text: string; onTellMeLater: () => void; done: boolean };
}) {
  const { session, summary, view } = p;
  const nav = useNav();
  const { me, partner, other, seat } = usePair();
  const reduced = useReducedMotion();
  const [all, setAll] = useState(false);
  const [talking, setTalking] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const title = useCounted(summary, p.fresh);
  const rows = summary.rows.map((r, i) => ({ step: i, card: session.steps[i]!, ...rowFor(r, seat) }));
  const both = rows.filter((r): r is typeof r & { mine: 'a' | 'b'; theirs: 'a' | 'b' } => r.mine !== null && r.theirs !== null);
  const notes = both.filter((r) => r.theirNote);
  const full = isFullTwin(summary);

  useEffect(() => { if (p.fresh && full) celebrate('hearts', { haptic: true }); }, [p.fresh, full]);

  const given = view.doc.stamp;
  const target = given?.step ?? chosen ?? (notes.length === 1 ? notes[0]!.step : null);
  const stamp = async (kind: 'funniest' | 'sweetest' | 'unhinged'): Promise<void> => {
    const row = notes.find((r) => r.step === target);
    if (!row?.theirNote || !partner || given) return;
    try {
      await giveStamp(partner.id, kind, { moduleId: MODULE_ID, label: row.theirNote, roundKey: session.id });
      await view.patch({ stamp: { step: row.step, kind } });
    } catch (err) {
      console.warn('[party-rather] stamp', err);
      toast('The stamp did not land. Try once more.', { tone: 'warn' });
    }
  };

  const back = p.result?.returnTo ?? session.launch?.returnTo;
  const primary = back ? { label: 'Back to Moonpath', onPress: () => leaveTo(back) }
    : p.canDeal ? { label: 'Deal another', onPress: () => nav.go('/new', { replace: true }) }
      : { label: 'Done', onPress: () => nav.go('/', { replace: true }) };
  const sharp = summary.sharpest === undefined ? undefined : p.followUpFor(summary.sharpest);

  return (
    <>
      <SummaryCard title={title} lines={summaryLines(summary, seat, other.name)} people={[me, other]}
        splits={both.filter((r) => r.mine !== r.theirs).map((r) => ({
          label: r.card.lead ? clip(r.card.lead, 28) : `Card ${r.step + 1}`, a: r.card[r.mine], b: r.card[r.theirs],
        }))}
        rewards={p.result && (p.result.shells > 0 || p.result.pearls > 0) ? { shells: p.result.shells, pearls: p.result.pearls } : undefined}
        primary={primary}
        secondary={summary.answered > 0 ? { label: all ? 'Hide the cards' : 'See every card', onPress: () => setAll((v) => !v) } : undefined} />

      {all ? <ul className="flex flex-col gap-3">{both.map((r) => <li key={r.step}><EveryCard a={r.card.a} b={r.card.b} lead={r.card.lead} row={r} me={me.name} other={other.name} /></li>)}</ul> : null}

      {summary.answered === 0 ? null : sharp && summary.sharpest !== undefined ? (
        <div>
          <p className="mb-2 px-1 text-[0.8125rem] font-bold leading-snug text-ink-2">
            On “{clip(session.steps[summary.sharpest]!.a)}” or “{clip(session.steps[summary.sharpest]!.b)}”
          </p>
          <FollowUp text={sharp.text} onTellMeLater={sharp.onTellMeLater} laterDone={sharp.done} onTalking={() => setTalking(true)} />
        </div>
      ) : <FollowUp text={ALL_MATCHED} onTalking={() => setTalking(true)} />}

      {notes.length > 0 ? (
        <Card>
          <h2 className="font-display text-lg font-semibold">Stamp a because?</h2>
          <p className="mt-0.5 text-sm text-ink-2">{given ? 'Stamped. One per set.' : notes.length > 1 ? 'Pick the one that got you, then press a stamp on it.' : 'One stamp, for this one.'}</p>
          <div role="radiogroup" aria-label={`${other.name}'s reasons`} className="mt-1 flex flex-col">
            {notes.map((r) => (
              <button key={r.step} type="button" role="radio" aria-checked={target === r.step} disabled={Boolean(given)} onClick={() => setChosen(r.step)}
                className="min-h-11 text-left">
                <Because text={r.theirNote!} className={cx('border-2', target === r.step ? 'border-primary' : 'border-transparent', given && target !== r.step && 'opacity-60')} />
              </button>
            ))}
          </div>
          <div className={cx('mt-4', reduced ? '' : 'transition-opacity')}>
            <StampTray onStamp={(k) => void stamp(k)} given={given?.kind} disabled={target === null} />
          </div>
        </Card>
      ) : null}
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}

/** One card in the read-only list. */
function EveryCard(p: { a: string; b: string; lead?: string; row: MyRow; me: string; other: string }) {
  const text = { a: p.a, b: p.b };
  const line = (who: string, pick: 'a' | 'b', note: string | undefined, guess: 'a' | 'b' | undefined, right: boolean, about: string) => (
    <div className="mt-2.5 border-t border-line pt-2.5">
      <p className="text-[0.8125rem] font-bold text-ink-2">{who}</p>
      <p className="font-semibold leading-snug">{text[pick]}</p>
      {note ? <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">because {note}</p> : null}
      {guess ? <p className="mt-0.5 text-[0.8125rem] leading-snug text-ink-2">Guessed {about}: {clip(text[guess])} ({right ? 'called it' : 'new discovery'})</p> : null}
    </div>
  );
  const { mine, theirs } = p.row;
  if (mine === null || theirs === null) return null;
  return (
    <Card>
      <p className="font-display font-semibold leading-snug">{p.lead ?? `${p.a}  ·  ${p.b}`}</p>
      {mine === theirs ? <p className="mt-1 text-[0.8125rem] font-extrabold text-accent">Twin Tide</p> : null}
      {line(p.me, mine, p.row.myNote, p.row.myGuess, p.row.myGuess === theirs, p.other)}
      {line(p.other, theirs, p.row.theirNote, p.row.theirGuess, p.row.theirGuess === mine, p.me)}
    </Card>
  );
}
