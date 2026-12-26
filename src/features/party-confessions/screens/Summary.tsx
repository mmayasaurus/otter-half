// The end of a stack: what matched, who holds what now, one thing to talk about, one stamp to give (spec 3.6).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { celebrate, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, Card, cx, toast } from '@/core/ui';
import { giveStamp, leaveTo, matchLine } from '@/kits/party-play-kit';
import type { FinishResult } from '@/kits/party-play-kit';
import { FollowUp, StampTray, SummaryCard, TalkingOverlay } from '@/kits/party-stage-kit';
import { HAVE_WORD } from '../components/HaveMark';
import { TitleCard, holdersOf } from '../components/TitleCard';
import { MODULE_ID } from '../config';
import type { TitleRow } from '../hooks/useFinish';
import type { Later } from '../hooks/useLater';
import { usePair } from '../hooks/usePair';
import type { SessionNotes } from '../hooks/useViews';
import { isContested, isFullTwin, matchedOf, neverLines, neverRowFor, summaryTitle, whichLines, whichVerdict } from '../logic/score';
import { clip } from '../logic/text';
import { isNewTitle, titleText } from '../logic/titles';
import type { ConfSession, NeverSummary, StampKind, Summary, WhichSummary } from '../logic/types';
import { nameOfPick } from '../logic/who';

const COUNT_STEP_MS = 140;
const STAMP_LABEL_MAX = 60;

/** The match line counts up one twin at a time, once, when the summary first appears. */
function useCounted(summary: Summary, fresh: boolean): string {
  const reduced = useReducedMotion();
  const goal = matchedOf(summary);
  const [n, setN] = useState(() => (fresh && !reduced ? Math.min(1, goal) : goal));
  useEffect(() => {
    if (n >= goal) return undefined;
    const id = setTimeout(() => setN((k) => k + 1), COUNT_STEP_MS);
    return () => clearTimeout(id);
  }, [n, goal]);
  return n >= goal ? summaryTitle(summary) : matchLine(n, summary.answered);
}

export interface SummaryProps {
  session: ConfSession; summary: Summary; notes: SessionNotes; result: FinishResult | undefined;
  /** My first time here: things may celebrate. */
  fresh: boolean;
  titles: ReadonlyMap<string, TitleRow>;
  canDeal: boolean; laterFor: (step: number) => Later;
}

export function SummaryView(p: SummaryProps) {
  const { session, summary } = p;
  const nav = useNav();
  const { me, other, seat } = usePair();
  const [all, setAll] = useState(false);
  const { deck } = session.config;
  const title = useCounted(summary, p.fresh);
  const people = [me, other] as const;
  const stories = new Set([...(p.notes.mine.later ?? []), ...p.notes.theirLater]).size;
  // Decided once: the finish is about to write these very titles.
  const freshTitles = useMemo(() => (summary.kind === 'which' ? new Set(summary.titles.filter((t) => isNewTitle(p.titles.get(t.id), session.id)).map((t) => t.id)) : new Set<string>()), [summary, p.titles, session.id]);
  const full = isFullTwin(summary);
  const shower = freshTitles.size >= 3;
  const { fresh } = p;
  useEffect(() => {
    if (!fresh || !(full || shower)) return undefined;
    if (full) celebrate('hearts', { haptic: true });
    if (!shower) return undefined;
    const id = setTimeout(() => celebrate('stars', { haptic: !full }), full ? 700 : 0);
    return () => clearTimeout(id);
  }, [fresh, full, shower]);

  const back = p.result?.returnTo ?? session.launch?.returnTo;
  const primary = back ? { label: 'Back to Moonpath', onPress: () => leaveTo(back) }
    : p.canDeal ? { label: 'Deal another', onPress: () => nav.go(`/new?deck=${deck}`, { replace: true }) }
      : { label: 'Done', onPress: () => nav.go('/', { replace: true }) };

  const splits = summary.kind === 'which'
    ? summary.contested.map((i) => {
      const r = summary.rows[i]!;
      const [mine, theirs] = seat === 0 ? [r.x, r.y] : [r.y, r.x];
      return { label: session.steps[i]!.text, a: nameOfPick(mine!, people), b: nameOfPick(theirs!, people) };
    })
    : summary.rows.flatMap((r, i) => (r.x === null || r.y === null || r.x === r.y ? [] : [{
      label: session.steps[i]!.text, a: HAVE_WORD[seat === 0 ? r.x : r.y], b: HAVE_WORD[seat === 0 ? r.y : r.x],
    }]));

  return (
    <>
      <SummaryCard title={title} people={[me, other]} splits={splits}
        lines={summary.kind === 'which' ? whichLines(summary, freshTitles.size, stories) : neverLines(summary, seat, other.name, stories)}
        rewards={p.result && (p.result.shells > 0 || p.result.pearls > 0) ? { shells: p.result.shells, pearls: p.result.pearls } : undefined}
        primary={primary}
        secondary={summary.answered > 0 ? { label: all ? 'Hide the cards' : 'See every card', onPress: () => setAll((v) => !v) } : undefined} />
      {all ? <EveryCard session={session} summary={summary} /> : null}
      {summary.kind === 'which' ? <WhichEnd {...p} summary={summary} freshTitles={freshTitles} /> : <NeverEnd {...p} summary={summary} />}
    </>
  );
}

function WhichEnd(p: SummaryProps & { summary: WhichSummary; freshTitles: ReadonlySet<string> }) {
  const { summary, session } = p;
  const nav = useNav();
  const { me, partner, other } = usePair();
  const { online } = useConnection();
  const reduced = useReducedMotion();
  const [talking, setTalking] = useState(false);
  const people = [me, other] as const;
  const live = summary.liveliest;
  const debate = live === undefined ? undefined : p.laterFor(live);
  const stampable = summary.titles.filter((t) => partner && (t.holder === 'both' || t.holder === partner.id)).map((t) => ({ step: t.step, label: t.text }));
  return (
    <>
      {summary.titles.length > 0 ? (
        <Block title={summary.titles.length === 1 ? 'This stack’s title' : 'This stack’s titles'}
          note={online ? undefined : 'On the shelf as soon as this phone is back online.'}>
          <ul className="flex flex-col gap-2">
            {summary.titles.map((t, i) => (
              <motion.li key={t.id} initial={p.fresh && !reduced ? { opacity: 0, y: -18, rotate: 2 } : false} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.12 * Math.min(i, 9), duration: 0.32 }}>
                <TitleCard size="row" holders={holdersOf(t.holder, people)} text={t.text} footnote={p.freshTitles.has(t.id) ? 'New' : 'Still holding it'} onOpen={() => nav.go(`/t/${t.id}`)} />
              </motion.li>
            ))}
          </ul>
        </Block>
      ) : null}
      {debate && live !== undefined ? (
        <FollowUp text={`Still up for debate: ${session.steps[live]!.text}?`} onTellMeLater={debate.onTellMeLater} laterDone={debate.done} onTalking={() => setTalking(true)} />
      ) : null}
      <StampOne {...p} items={stampable} heading="Stamp one?" about={`${other.name}'s titles`} />
      {talking ? <TalkingOverlay onResume={() => setTalking(false)} /> : null}
    </>
  );
}

function NeverEnd(p: SummaryProps & { summary: NeverSummary }) {
  const { summary, session } = p;
  const { other, seat } = usePair();
  const heard = summary.rows.flatMap((r, i) => {
    const m = neverRowFor(r, seat);
    return m.theirs === 'have' && m.mine !== null ? [{ step: i, both: m.mine === 'have', text: session.steps[i]!.text }] : [];
  });
  return (
    <>
      {heard.length > 0 ? (
        <Block title="Stories to hear">
          <Card padded={false}>
            <ul>
              {heard.map((h) => {
                const later = p.laterFor(h.step);
                return (
                  <li key={h.step} className="flex items-center gap-2 border-t border-line py-2 pl-4 pr-2 first:border-t-0">
                    <span className="min-w-0 flex-1 leading-snug">
                      <span className="block font-semibold [overflow-wrap:anywhere]">“{h.text}”</span>
                      <span className="block text-[0.8125rem] text-ink-2">{h.both ? 'Both of you' : other.name}</span>
                    </span>
                    {later.done ? <span className="flex-none px-3 text-[0.8125rem] font-bold text-ink-2">On the list</span>
                      : <Button size="sm" variant="ghost" className="flex-none" onClick={later.onTellMeLater} aria-label={`Tell me later: ${h.text}`}>Tell me later</Button>}
                  </li>
                );
              })}
            </ul>
          </Card>
        </Block>
      ) : null}
      <StampOne {...p} items={heard.map((h) => ({ step: h.step, label: `“${h.text}”` }))} heading="Stamp one?" about={`What ${other.name} has done`} />
    </>
  );
}

function Block(p: { title: string; note?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 font-display text-lg font-semibold">{p.title}</h2>
      {p.children}
      {p.note ? <p className="mt-2 px-1 text-sm text-ink-2">{p.note}</p> : null}
    </section>
  );
}

function StampOne(p: { session: ConfSession; notes: SessionNotes; items: readonly { step: number; label: string }[]; heading: string; about: string }) {
  const { partner } = usePair();
  const [chosen, setChosen] = useState<number | null>(null);
  const given = p.notes.mine.stamp;
  const target = given?.step ?? chosen ?? (p.items.length === 1 ? p.items[0]!.step : null);
  if (p.items.length === 0 || !partner) return null;
  const stamp = async (kind: StampKind): Promise<void> => {
    const item = p.items.find((x) => x.step === target);
    if (!item || given) return;
    try {
      await giveStamp(partner.id, kind, { moduleId: MODULE_ID, label: clip(item.label, STAMP_LABEL_MAX), roundKey: p.session.id });
      await p.notes.patch({ stamp: { step: item.step, kind } });
    } catch (err) {
      console.warn('[party-confessions] stamp', err);
      toast('The stamp did not land. Try once more.', { tone: 'warn' });
    }
  };
  return (
    <Card>
      <h2 className="font-display text-lg font-semibold">{p.heading}</h2>
      <p className="mt-0.5 text-sm text-ink-2">{given ? 'Stamped. One per stack.' : p.items.length > 1 ? 'Pick the one that got you, then press a stamp on it.' : 'One stamp, for this one.'}</p>
      <div role="radiogroup" aria-label={p.about} className="mt-3 flex flex-col gap-2">
        {p.items.map((x) => (
          <button key={x.step} type="button" role="radio" aria-checked={target === x.step} disabled={Boolean(given)} onClick={() => setChosen(x.step)}
            className={cx('min-h-11 rounded-[1rem] border-2 bg-surface-2 px-3 py-2 text-left font-semibold leading-snug [overflow-wrap:anywhere]',
              target === x.step ? 'border-primary' : 'border-transparent', given && target !== x.step && 'opacity-60')}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="mt-4"><StampTray onStamp={(k) => void stamp(k)} given={given?.kind} disabled={target === null} /></div>
    </Card>
  );
}

/** The read-only list behind "See every card". Cards that somebody skipped are in it nowhere. */
function EveryCard({ session, summary }: { session: ConfSession; summary: Summary }) {
  const { me, other, seat } = usePair();
  const people = [me, other] as const;
  const row = (who: string, what: string, extra?: string) => (
    <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 leading-snug">
      <span className="text-[0.8125rem] font-bold text-ink-2">{who}</span><b>{what}</b>{extra ? <span className="text-[0.8125rem] text-ink-2">{extra}</span> : null}
    </p>
  );
  const guessed = (about: string, said: 'have' | 'havent' | undefined, truth: 'have' | 'havent') => (said ? `guessed ${about} ${HAVE_WORD[said].toLowerCase()}: ${said === truth ? 'called it' : 'new discovery'}` : undefined);
  const cards = summary.kind === 'which'
    ? summary.rows.flatMap((r, i) => {
      if (r.x === null || r.y === null || !r.out) return [];
      const [x, y] = seat === 0 ? [r.x, r.y] : [r.y, r.x];
      const step = session.steps[i]!;
      const caption = r.out === 'one' || r.out === 'both' ? `Title: ${titleText(step)}` : isContested(r.out) ? whichVerdict(r.out, x, me.id, other.name).caption : 'Neither of you.';
      return [{ i, text: `Which of us would ${step.text}?`, caption, lines: <>{row(me.name, nameOfPick(x, people))}{row(other.name, nameOfPick(y, people))}</> }];
    })
    : summary.rows.flatMap((r, i) => {
      const m = neverRowFor(r, seat);
      if (m.mine === null || m.theirs === null) return [];
      return [{
        i, text: `Never have I otter ${session.steps[i]!.text}`, caption: m.mine === m.theirs ? 'Twin Tide' : '',
        lines: <>{row(me.name, HAVE_WORD[m.mine], guessed(other.name, m.myGuess, m.theirs))}{row(other.name, HAVE_WORD[m.theirs], guessed(me.name, m.theirGuess, m.mine))}</>,
      }];
    });
  return (
    <ul className="flex flex-col gap-3">
      {cards.map((c) => (
        <li key={c.i}>
          <Card>
            <p className="font-display font-semibold leading-snug [overflow-wrap:anywhere]">{c.text}</p>
            {c.lines}
            {c.caption ? <p className="mt-2 text-[0.8125rem] font-extrabold text-accent">{c.caption}</p> : null}
          </Card>
        </li>
      ))}
    </ul>
  );
}
