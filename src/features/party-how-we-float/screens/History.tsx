// /history and /history/:quizId — every float card, newest first. A resting quiz is left out without a word (spec 3.7).
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, Screen, Section, formatDate } from '@/core/ui';
import { Broken, Loading, Notice } from '../components/Frames';
import { LinePair } from '../components/LinePair';
import { titleOfReading } from '../hooks/useCards';
import { usePair } from '../hooks/usePair';
import { useQuizzes } from '../hooks/useQuiz';
import type { Shelf } from '../hooks/useShelf';
import { driftText, monthOf } from '../logic/compare';
import type { SavedReading } from '../logic/reading';
import { placedLines } from '../logic/score';
import type { Quiz } from '../types';
import { Glyph } from './Shelf';

export function History({ shelf, quizId }: { shelf: Shelf; quizId?: string }) {
  const nav = useNav();
  const list = quizId ? shelf.readings.filter((r) => r.data.quizId === quizId) : shelf.readings;
  const { quizzes, failed, retry } = useQuizzes(list.map((r) => r.data.quizId));
  if (shelf.status === 'error') return <Broken retry={shelf.available.retry} />;
  if (failed) return <Broken retry={retry} />;
  if (shelf.status === 'loading') return <Loading />;
  if (quizId && shelf.available.resting.has(quizId)) return <Notice title="This one is resting." />;

  const title = quizId ? shelf.available.byId.get(quizId)?.text ?? 'Float cards' : 'All float cards';
  const months: { name: string; cards: SavedReading[] }[] = [];
  for (const r of list) {
    const name = monthOf(r.data.at, now());
    if (months.at(-1)?.name === name) months.at(-1)!.cards.push(r); else months.push({ name, cards: [r] });
  }
  const newest = quizId && list.length > 1 ? quizzes.get(quizId) : undefined;
  return (
    <Screen title={title}>
      {!list.length ? <EmptyState icon="🛟" title="Your float cards will gather here." action={<Button onClick={() => nav.go('/')}>Pick a quiz</Button>} /> : (
        <>
          {newest?.kind === 'lines' ? <ThenAndNow quiz={newest} now={list[0]!} before={list[1]!} /> : null}
          {months.map((m) => (
            <Section key={m.name} title={m.name}>
              <div className="flex flex-col gap-3">{m.cards.map((r) => <Mini key={r.id} saved={r} quiz={quizzes.get(r.data.quizId)} shelf={shelf} />)}</div>
            </Section>
          ))}
        </>
      )}
    </Screen>
  );
}

function Mini({ saved, quiz, shelf }: { saved: SavedReading; quiz: Quiz | undefined; shelf: Shelf }) {
  const nav = useNav();
  const { me, other } = usePair();
  const card = shelf.available.byId.get(saved.data.quizId)!;
  const lines = quiz?.kind === 'lines' ? placedLines(quiz, saved.data.places, me.id, other.id).filter((l) => l.spots) : [];
  return (
    <Card onClick={() => nav.go(`/r/${saved.id}`)}>
      <span className="flex items-start gap-3">
        <Glyph card={card} small />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[1.0625rem] font-semibold leading-tight text-ink">{card.text}</span>
          {quiz ? <span className="block pt-0.5 text-[0.9375rem] leading-snug text-ink-2">{titleOfReading(quiz, saved.data, me.id, other.id)}</span> : null}
          <span className="block pt-0.5 text-[0.8125rem] font-bold text-ink-2">{formatDate(saved.data.at)}</span>
          {lines.length ? <span className="flex max-w-[14rem] flex-col gap-1.5 pt-2">{lines.map((l) => <LinePair key={l.line.id} mini line={l.line} markers={[me, other].map((who) => ({ who, spot: l.spots![who.id]! }))} />)}</span> : null}
        </span>
      </span>
    </Card>
  );
}

function ThenAndNow({ quiz, now: latest, before }: { quiz: Extract<Quiz, { kind: 'lines' }>; now: SavedReading; before: SavedReading }) {
  const { me, other } = usePair();
  const month = monthOf(before.data.at, latest.data.at);
  return (
    <Section title="Then and now">
      <div className="flex flex-col gap-3">
        {placedLines(quiz, latest.data.places, me.id, other.id).filter((l) => l.spots).map((l) => {
          const old = before.data.places[l.line.id];
          const text = driftText(l, old, me, other, month);
          return (
            <Card key={l.line.id}>
              <LinePair line={l.line} markers={[me, other].map((who) => ({ who, spot: l.spots![who.id]!, ...(text && old ? { before: old[who.id] } : {}) }))} />
              {text ? <p data-drift={l.line.id} className="pt-2 text-[0.9375rem] font-bold leading-snug text-ink-2">{text}</p> : null}
            </Card>
          );
        })}
      </div>
    </Section>
  );
}
