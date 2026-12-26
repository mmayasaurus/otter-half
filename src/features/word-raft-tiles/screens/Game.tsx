import { useNav } from '@/core/nav';
import { Shore } from '../components/Shore';
import type { GameHandle } from '../hooks/useGame';
import { usePartnerHandle, useSoloDoc, useSoloHandle } from '../hooks/useGame';
import type { TileWords } from '../platform/lexicon';
import { useTileLexicon } from '../platform/lexicon';
import { gamePath, useOtherTurn } from '../platform/match';
import type { PartnerKind } from '../platform/match';
import { Play } from './Play';

export function PartnerGameScreen({ kind, id }: { kind: PartnerKind; id: string }) {
  const words = useTileLexicon();
  const game = usePartnerHandle(kind, id);
  const otherTurn = useOtherTurn(id);
  const { doc } = useSoloDoc();
  return <GameScreen game={game} words={words} base={gamePath(kind, id)} otherTurn={otherTurn} hasSolo={doc?.status === 'active'} />;
}

export function SoloGameScreen() {
  const words = useTileLexicon();
  const game = useSoloHandle(words);
  return <GameScreen game={game} words={words} base="/solo" otherTurn={null} hasSolo />;
}

function GameScreen({ game, words, base, otherTurn, hasSolo }: { game: GameHandle; words: TileWords; base: string; otherTurn: string | null; hasSolo: boolean }) {
  const nav = useNav();
  if (game.phase !== 'ready' || !game.view) {
    const putAway = async () => {
      if (await game.resign()) nav.go('/', { replace: true });
    };
    return <Shore phase={game.phase === 'ready' ? 'loading' : game.phase} busy={game.busy} onPutAway={() => void putAway()} />;
  }
  // A rematch under the same route starts with a clean table.
  return <Play key={game.id} game={game} view={game.view} words={words} recapPath={`${base}/recap`} otherTurn={otherTurn} hasSolo={hasSolo} />;
}
