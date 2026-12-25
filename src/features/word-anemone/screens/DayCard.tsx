// The keepsake of a closed day: who found what, and the words that got away from both of you.
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useCollection, useDoc } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, Screen, Section, Skeleton } from '@/core/ui';
import { RING_SCORE, matchesSealed } from '@/kits/word-kit';
import { useHintGifts } from '@/kits/word-duo-kit';
import { LetterTile, OwnerBadge, useOwnerStyle } from '@/kits/word-play-kit';
import { DAYS_COLL, ME_COLL, MODULE, dailyKey, foundColl } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import { MiniRing } from '../components/AnemoneRing';
import { DeepShelf, FinderColumns } from '../components/Lists';
import { PlumbMark } from '../components/Sheets';
import { RingFrame, RingSkeleton, longDate } from '../components/parts';
import { usePeople } from '../hooks/usePeople';
import type { People } from '../hooks/usePeople';
import { useSolved, useWords } from '../hooks/useWords';
import { budLabel, budState, readBud } from '../logic/buds';
import type { Bud } from '../logic/buds';
import { findsOf, longestFirst, unfound } from '../logic/day';
import { closingLine } from '../logic/lines';
import { legalFinds, tideOf } from '../logic/score';
import type { DayDoc, DayKey, FoundDoc, MeDoc } from '../types';
import { useDayExists, usePastRing } from './Replay';

const FIRST_FEW = 12;

export function DayCard({ dayKey }: { dayKey: DayKey }) {
  const nav = useNav();
  const exists = useDayExists(dayKey);
  const preview = import.meta.env.DEV && nav.query.get('preview') === '1';
  const openDay = exists === 'today' && !preview;
  useEffect(() => {
    if (openDay) nav.go('/', { replace: true });
  }, [openDay, nav]);
  if (openDay) return null;
  if (exists === 'unsure') return <RingFrame><RingSkeleton /></RingFrame>;
  if (exists === 'no') {
    return (
      <RingFrame>
        <EmptyState icon="🐚" title={copy.noDayTitle} body={copy.noDayBody} action={<Button onClick={() => nav.go('/', { replace: true })}>{copy.todaysRing}</Button>} />
      </RingFrame>
    );
  }
  return <ClosedDay dayKey={dayKey} />;
}

function ClosedDay({ dayKey }: { dayKey: DayKey }) {
  const nav = useNav();
  const people = usePeople();
  const words = useWords();
  const ringKey = dailyKey(dayKey);
  const { ring, stored, loading: ringLoading } = usePastRing(dayKey, words, true);
  const { data: day, loading: dayLoading } = useDoc<DayDoc>(DAYS_COLL, dayKey);
  const { docs, loading: docsLoading } = useCollection<FoundDoc>(foundColl(ringKey));
  const { docs: mes } = useCollection<MeDoc>(ME_COLL);
  const letters = day?.letters ?? ring?.letters ?? null;
  const solved = useSolved(words.core, letters);
  const final = day?.final;

  const finds = useMemo<FoundDoc[]>(() => {
    if (!letters) return [];
    const live = docs.filter((d) => !d.pending).map((d) => d.data);
    // The single words are the truth while they exist; the summary stands in once they are tidied away.
    if (live.length > 0 && !day?.swept) return legalFinds(live, letters);
    return final ? findsOf(final, RING_SCORE) : [];
  }, [docs, letters, final, day?.swept]);

  const subtitle = longDate(dayKey);
  if (dayLoading || docsLoading || (ringLoading && !letters)) {
    return <RingFrame subtitle={subtitle}><Skeleton variant="card" height={180} /><Skeleton variant="text" lines={6} /></RingFrame>;
  }
  const playFresh = <Button variant="secondary" className="flex-1" onClick={() => nav.go(`/replay/${dayKey}`)}>{copy.playFresh}</Button>;
  if (finds.length === 0 || !letters || (!stored && !final)) {
    return (
      <Screen title={copy.title} subtitle={subtitle} footer={<div className="flex gap-2">{playFresh}<Button className="flex-1" onClick={() => nav.go('/')}>{copy.todaysRing}</Button></div>}>
        <EmptyState icon={letters ? <MiniRing letters={letters} size={132} /> : '🌺'} title={copy.peacefulTitle} body={copy.peacefulBody} />
      </Screen>
    );
  }

  const { me, partner } = people;
  const max = day?.max ?? ring?.maxScore ?? 0;
  const tide = tideOf(finds, max, { joint: [me.id, partner?.id ?? null] });
  // A closed day keeps the rank it closed with, whoever is in the Raft today.
  const rank = final && final.n === docs.length ? final.rank : tide.rank;
  const found = new Set(finds.map((f) => f.w));
  const required = solved?.required ?? null;
  const left = required ? unfound(required, found) : null;
  const plumbed = final?.soundings || mes.some((d) => d.data?.ring === ringKey && d.data.soundingsAt !== undefined);
  const everyday = finds.filter((f) => f.req).map((f) => f.w).sort(longestFirst);
  const names = [me, partner].filter((m) => m !== null).sort((a, b) => a.joinedAt - b.joinedAt).map((m) => m.name);

  return (
    <Screen
      title={copy.title}
      subtitle={subtitle}
      footer={<div className="flex gap-2">{playFresh}<Button className="flex-1" onClick={() => nav.go('/')}>{copy.todaysRing}</Button></div>}
    >
      <div className="flex flex-col gap-6" data-testid="day-card">
        <Card className="flex flex-col items-center gap-2 text-center" padded="lg">
          <MiniRing letters={letters} size={148} crown={rank === 7} />
          <h2 className="font-display text-3xl text-ink">{rankName(rank)}</h2>
          <p className="text-ink-2 tabular-nums">{tide.pct} % · {copy.scoreOf(tide.score, max)}</p>
          <p className="max-w-xs text-ink">
            {closingLine({ dayKey, rank, left: left?.length ?? null, longest: everyday[0] ?? null, names, soundings: plumbed })}
          </p>
          {plumbed && <Badge icon={<PlumbMark size={16} />} tone="primary">{copy.withSoundings}</Badge>}
        </Card>

        <Section title={copy.whoFound}>
          <Card>
            <ShareBar counts={tide.counts} people={people} />
            <FinderColumns finds={finds} people={people} deal />
          </Card>
        </Section>

        <Section title={copy.fullBlooms}>
          {solved ? <Blooms words={solved.fullBlooms.filter((w) => solved.everyday.has(w) || found.has(w))} finds={finds} people={people} /> : <Skeleton height={44} />}
        </Section>

        <Section title={copy.stayedUnder}>
          {left === null ? <Skeleton variant="text" lines={3} /> : <Under words={left} />}
        </Section>

        <DeepShelf finds={finds} />
        <UnopenedBuds ringKey={ringKey} finds={finds} people={people} candidates={solved ? [...solved.required, ...solved.bonus] : []} />
      </div>
    </Screen>
  );
}

/** Both of you in one bar. Shares, not a contest: no numbers on it. */
function ShareBar({ counts, people }: { counts: Record<string, number>; people: People }) {
  const styleOf = useOwnerStyle();
  const members = [people.me, people.partner].filter((m) => m !== null);
  if (members.length < 2) return null;
  return (
    <div className="wan-share" aria-hidden="true">
      {members.map((m) => {
        const style = styleOf(m.id);
        return <span key={m.id} data-pattern={style.pattern} style={{ flexGrow: counts[m.id] ?? 0, color: style.color }} />;
      })}
    </div>
  );
}

function Blooms({ words, finds, people }: { words: readonly string[]; finds: readonly FoundDoc[]; people: People }) {
  return (
    <ul className="flex flex-col gap-3">
      {words.map((w) => {
        const find = finds.find((f) => f.w === w);
        return (
          <li key={w} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex flex-wrap gap-0.5" role="img" aria-label={w}>
              {[...w].map((ch, i) => <LetterTile key={i} letter={ch} size="sm" state={find ? 'idle' : 'ghost'} index={i} />)}
            </span>
            {find ? (
              <span className="flex items-center gap-1.5 text-sm text-ink-2"><OwnerBadge owner={find.by} size="xs" />{copy.foundBy(people.nameOf(find.by))}</span>
            ) : (
              <span className="text-sm text-ink-3">{copy.nobodyOpened}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Under({ words }: { words: readonly string[] }) {
  const [all, setAll] = useState(false);
  if (words.length === 0) return <p className="text-ink-2">{copy.nothingUnder}</p>;
  const shown = all ? words : words.slice(0, FIRST_FEW);
  return (
    <div>
      <ul className="flex flex-wrap gap-1.5">
        {shown.map((w, i) => <li key={w} className="wan-under" style={{ animationDelay: `${(i % FIRST_FEW) * 55}ms` }}>{w}</li>)}
      </ul>
      {words.length > shown.length && <Button variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>{copy.showAll(words.length)}</Button>}
    </div>
  );
}

function UnopenedBuds({ ringKey, finds, people, candidates }: { ringKey: string; finds: readonly FoundDoc[]; people: People; candidates: readonly string[] }) {
  const { incoming, sent } = useHintGifts(MODULE, ringKey);
  const shut = [...incoming, ...sent]
    .map((g) => ({ bud: readBud(g), to: g.to }))
    .filter((g): g is { bud: Bud; to: string } => g.bud !== null && budState(g.bud, finds, true) === 'unopened');
  const known = shut.flatMap(({ bud, to }) => {
    const word = candidates.find((w) => matchesSealed(bud.payload.sealed, w));
    return word ? [{ bud, to, word }] : [];
  });
  if (known.length === 0) return null;
  return (
    <Section title={copy.budsUnopened}>
      <ul className="flex flex-col gap-1 text-ink-2">
        {known.map(({ bud, to, word }) => <li key={bud.id}>{copy.budUnopened(people.nameOf(bud.from), budLabel(bud.payload), people.nameOf(to), word)}</li>)}
      </ul>
    </Section>
  );
}
