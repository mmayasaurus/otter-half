// /r/:id — a float card to keep: everything at once, plus the parts the reveal leaves out (spec 3.6).
import { useEffect } from 'react';
import { RotateCcw, Waves } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Checkbox, Menu, Screen, confirmDialog, formatDate, toast } from '@/core/ui';
import { HostLine, RevealStage } from '@/kits/party-stage-kit';
import { Broken, Disclaimer, Drifted, Loading, Notice } from '../components/Frames';
import { Said } from '../components/Said';
import { removeReading, tickTried } from '../hooks/useCards';
import { usePair } from '../hooks/usePair';
import { useQuiz } from '../hooks/useQuiz';
import type { Shelf } from '../hooks/useShelf';
import { earlierOf } from '../logic/reading';
import type { SavedReading } from '../logic/reading';
import type { QuizCard } from '../types';
import { modelOf } from './CardBody';

export function SavedCard({ id, shelf }: { id: string; shelf: Shelf }) {
  const nav = useNav();
  const saved = shelf.readings.find((r) => r.id === id);
  const stored = shelf.stored.find((r) => r.id === id);
  // A saved card never spoils the pop.
  const unwatched = shelf.status === 'ready' && !stored?.data.removed && shelf.lists.toReveal.some((s) => s.id === id);
  useEffect(() => { if (unwatched) nav.go(`/s/${id}`, { replace: true }); }, [unwatched, id, nav]);

  if (shelf.status === 'error') return <Broken retry={shelf.available.retry} />;
  if (shelf.status === 'loading' || unwatched) return <Loading />;
  if (!stored || stored.data.removed) return <Drifted />;
  if (shelf.available.resting.has(stored.data.quizId)) return <Notice title="This one is resting. On to the next." />;
  const card = shelf.available.byId.get(stored.data.quizId);
  if (!saved || !card) return <Drifted />;
  return <Kept saved={saved} card={card} shelf={shelf} />;
}

function Kept({ saved, card, shelf }: { saved: SavedReading; card: QuizCard; shelf: Shelf }) {
  const nav = useNav();
  const { me, other } = usePair();
  const q = useQuiz(card.id);
  if (q.status === 'error') return <Broken retry={q.retry} />;
  if (q.status !== 'ready') return <Loading title={card.text} />;
  const { data } = saved;
  const earlier = earlierOf(shelf.readings, saved);
  const { beats, pairs } = modelOf(q.quiz, data, me, other, earlier?.data);

  const remove = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Let this card drift off?', body: 'It goes from both phones, with everything on it.', confirmLabel: 'Let it drift off', danger: true }))) return;
    try {
      await removeReading(saved.id);
      toast('It drifted off.');
      nav.go('/', { replace: true });
    } catch (err) {
      console.warn('[party-how-we-float] removing a card', err);
      toast('That did not work. Try once more.', { tone: 'warn' });
    }
  };
  const tick = (on: boolean): void => {
    tickTried(saved.id, me.id, on).catch((err) => { console.warn('[party-how-we-float] ticking an idea', err); toast('That did not stick. Try once more.', { tone: 'warn' }); });
  };

  return (
    <Screen title={card.text} subtitle={formatDate(data.at)} actions={<Menu label="Card options" items={[{ label: 'Let it drift off', icon: Waves, danger: true, onSelect: () => void remove() }]} />}>
      <div className="flex flex-col gap-5" data-card={saved.id}>
        {beats.map((b) => <div key={b.id} data-beat={b.id}>{b.render('still')}</div>)}
        {data.tryId || Object.values(data.warm ?? {}).some((w) => w.tryId) ? <Checkbox label="We tried it" value={Boolean(data.tried)} onChange={tick} /> : null}
        {pairs.length ? (
          <details className="rounded-card border-2 border-line bg-surface">
            <summary className="min-h-12 cursor-pointer px-4 py-3 text-[1rem] font-bold text-ink">Everything you both said</summary>
            <div className="flex flex-col gap-5 px-3 pb-4">
              {pairs.map((p) => (
                <div key={p.q.id}>
                  <h3 className="px-1 pb-2 text-[1rem] font-bold leading-snug text-ink">{p.q.text}</h3>
                  <RevealStage me={me} partner={other} verdict="none" instant left={<Said q={p.q} a={p.a.a} note={p.a.note} small />} right={<Said q={p.q} a={p.b.a} note={p.b.note} small />} />
                </div>
              ))}
            </div>
          </details>
        ) : null}
        {earlier ? (
          <Card>
            <h2 className="font-display text-[1.1875rem] font-semibold text-ink">Then and now</h2>
            <p className="pt-1 text-[0.9375rem] leading-snug text-ink-2">{q.quiz.kind === 'lines' ? 'The faint otters show where you sat last time.' : `You did this one before, on ${formatDate(earlier.data.at)}.`}</p>
            <Button variant="secondary" className="mt-3" onClick={() => nav.go(`/history/${card.id}`)}>See them all</Button>
          </Card>
        ) : null}
        <Button variant="secondary" block icon={RotateCcw} onClick={() => nav.go(`/q/${card.id}`)}>Float it again</Button>
        <Disclaimer />
        <HostLine text="The raft remembers this one." />
      </div>
    </Screen>
  );
}
