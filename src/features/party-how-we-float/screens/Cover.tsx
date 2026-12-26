// /q/:quizId — what a quiz is about, before it starts (spec 3.3).
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, Screen, Skeleton } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { Broken, Disclaimer, Loading, Notice } from '../components/Frames';
import { quizDeck } from '../deck';
import { usePair } from '../hooks/usePair';
import { useQuiz } from '../hooks/useQuiz';
import { useOpenQuiz } from '../hooks/useShelf';
import type { Shelf } from '../hooks/useShelf';
import { monthOf } from '../logic/compare';
import { SEASON_MS, openingFor, quizIdOf } from '../logic/open';
import { Glyph } from './Shelf';

export function Cover({ quizId, shelf }: { quizId: string; shelf: Shelf }) {
  const nav = useNav();
  const { me } = usePair();
  const q = useQuiz(quizId);
  const { open, busy } = useOpenQuiz(shelf);
  const card = shelf.available.byId.get(quizId);
  const resting = shelf.available.resting.has(quizId);
  const unknown = shelf.status === 'ready' && !card && !resting;
  useEffect(() => { if (unknown) nav.go('/', { replace: true }); }, [unknown, nav]);

  if (shelf.status === 'error') return <Broken retry={shelf.available.retry} />;
  if (shelf.status === 'loading' || unknown) return <Loading />;
  if (!card) return <Notice title="This one is resting." />;
  if (q.status === 'error') return <Broken retry={q.retry} />;

  const opening = openingFor(quizId, shelf.lists, me.id, shelf.joined);
  const full = opening.go === 'full';
  const last = shelf.readings.find((r) => r.data.quizId === quizId);
  const going = shelf.resumable.some((s) => quizIdOf(s) === quizId);
  const label = opening.go === 'reveal' ? 'Pop it' : opening.go === 'preview' ? 'See my side' : going ? 'Carry on' : 'Start';

  return (
    <Screen title={card.text} actions={<CardMenu deck={quizDeck as Deck<unknown>} cardId={quizId} onRetired={() => nav.go('/', { replace: true })} />}
      footer={full ? undefined : <Button block size="lg" loading={busy} onClick={() => void open(quizId)}>{label}</Button>}>
      <div className="flex flex-col gap-5">
        <div className="flex flex-col items-center gap-3 pt-2 text-center">
          <Glyph card={card} />
          <h2 className="font-display text-[1.75rem] font-semibold leading-tight text-ink">{card.text}</h2>
          {q.quiz ? <p className="max-w-[24rem] text-[1.0625rem] leading-snug text-ink-2">{q.quiz.blurb}</p> : <Skeleton variant="text" width="16rem" />}
          <p className="text-[0.9375rem] font-bold text-ink-2">{`About ${card.mins} minutes · ${card.count} questions`}</p>
        </div>
        {card.lines.length ? (
          <Card>
            <h3 className="font-display text-[1.125rem] font-semibold text-ink">What it looks at</h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0 pt-2">{card.lines.map((l) => <li key={l} className="text-[1rem] leading-snug text-ink">{l}</li>)}</ul>
          </Card>
        ) : null}
        {last ? (
          <Card tone="shell">
            <p className="text-[1rem] font-bold leading-snug text-ink">{`Last floated in ${monthOf(last.data.at, now())}`}</p>
            {now() - last.data.at >= SEASON_MS ? <p className="pt-1 text-[0.9375rem] leading-snug text-ink-2">A season has passed. Curious what changed?</p> : null}
            <Button variant="secondary" className="mt-3" onClick={() => nav.go(`/r/${last.id}`)}>See that card</Button>
          </Card>
        ) : null}
        {full ? (
          <Card tone="shell">
            <p className="font-display text-[1.125rem] font-semibold leading-snug text-ink">Plenty afloat already. Nice stack.</p>
            <div className="flex flex-wrap gap-2 pt-3">
              {shelf.mineWaiting[0] ? <Button variant="secondary" onClick={() => nav.go(`/s/${shelf.mineWaiting[0]!.id}`)}>See my side</Button> : null}
              <Button variant="secondary" onClick={() => nav.go('/', { replace: true })}>Back to the shelf</Button>
            </div>
          </Card>
        ) : null}
        <Disclaimer />
      </div>
    </Screen>
  );
}
