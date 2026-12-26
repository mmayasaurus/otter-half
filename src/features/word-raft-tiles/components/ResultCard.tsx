import { X } from 'lucide-react';
import { useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Currency, IconButton } from '@/core/ui';
import { finalScores, summarise } from '@/kits/word-tiles-kit';
import type { Seat } from '@/kits/word-tiles-kit';
import { copy } from '../data/copy';
import { ratingOf } from '../game/defs';
import { buildLine, resultModel } from '../game/view';
import type { GameHandle } from '../hooks/useGame';
import type { GameView } from '../game/view';
import { RaftScene, TidePicture } from './art';

const Fact = ({ label, word, score }: { label: string; word: string; score?: number }) => (
  <div className="min-w-0 flex-1 rounded-2xl bg-surface-2 px-3 py-2">
    <p className="text-xs font-bold text-ink-2">{label}</p>
    <p className="truncate font-display text-lg font-semibold text-ink">{word.toUpperCase()}{score !== undefined && <span className="text-ink-2"> {score}</span>}</p>
  </div>
);

export function ResultCard({ game, view, onClose, recapPath }: { game: GameHandle; view: GameView; onClose(): void; recapPath: string }) {
  const nav = useNav();
  const still = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const { players } = game;
  const { state, resignedBy, kind } = view;
  const putAway = kind === 'coop' && resignedBy !== null;
  const story = summarise(state);
  const final = finalScores(state);
  const winner: Seat | 'draw' = resignedBy !== null ? (resignedBy === 0 ? 1 : 0) : (final.winner ?? 'draw');
  const best = resignedBy === null ? story.bestPlay : null;
  const again = async () => {
    setLeaving(true);
    const path = await game.again();
    setLeaving(false);
    if (path) nav.go(path, { replace: true });
  };

  return (
    <section className="rt-result" aria-label={copy.strip.result} data-testid="result" data-still={still ? 'true' : undefined}>
      <div className="absolute top-2 right-2"><IconButton label={copy.result.close} icon={X} onClick={onClose} /></div>
      <RaftScene players={players} winner={kind === 'coop' ? 'both' : winner} word={best?.word ?? null} />
      {putAway ? (
        <h2 className="mt-2 text-center font-display text-xl font-semibold text-ink">{copy.trouble.away}</h2>
      ) : kind === 'coop' ? <Build view={view} players={players} /> : <Versus view={view} players={players} />}
      {resignedBy === null && (
        <div className="mt-3 flex gap-2">
          {story.bestPlay && <Fact label={copy.result.best} word={story.bestPlay.word} score={story.bestPlay.score} />}
          {story.longestWord && <Fact label={copy.result.longest} word={story.longestWord.word} />}
        </div>
      )}
      {game.paid && (game.paid.shells > 0 || game.paid.pearls > 0) && (
        <p className="mt-3 flex items-center justify-center gap-3" data-testid="paid">
          {game.paid.shells > 0 && <Currency kind="shells" amount={game.paid.shells} signed />}
          {game.paid.pearls > 0 && <Currency kind="pearls" amount={game.paid.pearls} signed />}
        </p>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {!putAway && (
          <Button block loading={leaving || game.busy} onClick={() => void again()}>
            {kind === 'solo' ? copy.result.again : game.againWaits ? copy.result.join : copy.result.rematch}
          </Button>
        )}
        <div className="flex gap-2">
          {resignedBy === null && <Button className="flex-1" variant="secondary" onClick={() => nav.go(recapPath)}>{copy.result.recap}</Button>}
          <Button className="flex-1" variant="ghost" onClick={() => nav.go('/')}>{copy.result.back}</Button>
        </div>
      </div>
    </section>
  );
}

interface Part {
  view: GameView;
  players: GameHandle['players'];
}
function Versus({ view, players: who }: Part) {
  const model = resultModel(view, who);
  return (
    <>
      <h2 className="mt-2 text-center font-display text-xl leading-tight font-semibold text-balance text-ink" data-testid="headline">{model.headline}</h2>
      {model.working.length > 0 && (
        <dl className="mt-3 flex flex-col gap-2">
          {model.working.map(({ seat, final: score, text }) => (
            <div key={seat} className="flex items-center gap-3">
              <dd className="order-2 w-12 flex-none text-right font-display text-2xl font-semibold text-ink tabular-nums">{score}</dd>
              <dt className="min-w-0 flex-1"><b className="text-ink">{who[seat].me ? 'You' : who[seat].name}</b><span className="block text-sm text-ink-2">{text}</span></dt>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function Build({ view, players: who }: Part) {
  const { state, stored, mySeat } = view;
  const final = finalScores(state);
  const shared = final.shared ?? 0;
  const rating = ratingOf(final, stored.par);
  return (
    <>
      <div className="mt-2 flex items-center justify-center gap-4">
        {rating && <TidePicture rating={rating} size={68} />}
        <div>
          <p className="font-display text-4xl leading-none font-semibold text-ink tabular-nums" data-testid="shared-final">{shared}</p>
          <p className="mt-1 text-sm font-bold text-ink-2" data-testid="rating">
            {rating && stored.par !== undefined ? `${copy.result.rating[rating]} · ${copy.build.par(stored.par)}` : null}
          </p>
          {final.clearBonus > 0 && <p className="text-sm font-bold text-primary">{copy.build.clearDeck(final.clearBonus)}</p>}
        </div>
      </div>
      <h2 className="mt-2 text-center font-display text-lg leading-tight font-semibold text-balance text-ink" data-testid="headline">{rating ? buildLine(rating, view.id) : copy.result.noPar}</h2>
      <p className="mt-1 text-center text-sm text-ink-2">{([mySeat, mySeat === 0 ? 1 : 0] as const).map((seat) => copy.result.contributed(who[seat], state.scores[seat])).join(' · ')}</p>
    </>
  );
}
