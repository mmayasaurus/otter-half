// The Pocket: every odd word of the Raft, and what the two of you say it means.
import { useEffect } from 'react';
import { useNav } from '@/core/nav';
import { WordToastHost } from '@/kits/word-play-kit';
import { Frame } from './Frame';
import { WordPage } from './WordPage';
import { routeOf } from './logic/route';
import { PocketContext, usePocketData, useSharedMoments, useVisit } from './store';
import { Finds } from './tabs/Finds';
import { League } from './tabs/League';
import { Today } from './tabs/Today';
import { Vouches, VouchesFooter } from './tabs/Vouches';
import './pocket.css';

export default function App() {
  const nav = useNav();
  const data = usePocketData();
  const visit = useVisit();
  useSharedMoments(data);

  const route = routeOf(nav.path);
  useEffect(() => {
    if (!route) nav.go('/', { replace: true });
  }, [route, nav]);
  if (!route) return null;

  return (
    <PocketContext.Provider value={data}>
      {route.at === 'word' ? <WordPage key={route.word} word={route.word} editing={route.editing} /> : (
        <Frame tab={route.at} visit={visit} footer={route.at === 'vouches' ? <VouchesFooter /> : undefined}>
          {(scroller) => {
            switch (route.at) {
              case 'finds': return <Finds filter={route.filter} scroller={scroller} base={visit.base} />;
              case 'vouches': return <Vouches proposing={route.proposing} />;
              case 'league': return <League shelfLit={visit.shelfLit} />;
              case 'today': return <Today />;
            }
          }}
        </Frame>
      )}
      <WordToastHost placement="top" />
    </PocketContext.Provider>
  );
}
