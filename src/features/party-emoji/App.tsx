import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { PartyProviders } from '@/kits/party-play-kit';
import { ID } from './config';
import { useBackground } from './hooks/useBackground';
import { Bottles } from './screens/Bottles';
import { GlyphScreen } from './screens/GlyphScreen';
import { Go } from './screens/Go';
import { Lobby } from './screens/Lobby';
import { MakeScreen } from './screens/MakeScreen';
import { Shelf } from './screens/Shelf';
import { ShelfItem } from './screens/ShelfItem';
import { TradeScreen } from './screens/TradeScreen';
import { useTrades } from './store/trades';
import { DriftedAway, GlyphSkeleton, plainFrame } from './ui/Page';

export default function App() {
  return (
    <PartyProviders moduleId={ID}>
      <Routes />
    </PartyProviders>
  );
}

function Routes() {
  const nav = useNav();
  useBackground();
  if (nav.path === '/') return <Lobby />;
  if (nav.match('/make')) return <MakeScreen />;
  if (nav.match('/shelf')) return <Shelf />;
  if (nav.match('/bottles')) return <Bottles />;
  if (nav.match('/go/:blob')) return <Go />;
  const glyph = nav.match('/m/:id')?.id;
  if (glyph) return <GlyphScreen key={glyph} id={glyph} />;
  const set = nav.match('/set/:id')?.id;
  if (set) return <TradeScreen key={set} id={set} />;
  const kept = nav.match('/g/:month/:id');
  if (kept) return <ShelfItem key={kept.id} month={kept.month!} id={kept.id!} />;
  const alias = nav.match('/s/:id')?.id;
  if (alias) return <Alias id={alias} />;
  return plainFrame({ children: <DriftedAway title="There is nothing on this page." /> });
}

/** Links of the play kit (/s/…) do not say whether they mean a trade or a glyph. */
function Alias({ id }: { id: string }) {
  const nav = useNav();
  const { trades, loading } = useTrades();
  const to = loading ? null : trades.some((t) => t.id === id) ? `/set/${id}` : `/m/${id}`;
  useEffect(() => {
    if (to) nav.go(to, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return plainFrame({ children: <GlyphSkeleton /> });
}
