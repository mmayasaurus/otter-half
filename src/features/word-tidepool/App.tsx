import { useNav } from '@/core/nav';
import { Screen } from '@/core/ui';
import { Drained } from './components/Gate';
import './components/tidepool.css';
import type { BoardNo } from './logic/types';
import { BoardResult } from './screens/BoardResult';
import { CoopPlay } from './screens/CoopPlay';
import { CoopResult } from './screens/CoopResult';
import { LiveRoom } from './screens/LiveRoom';
import { Lobby } from './screens/Lobby';
import { Play } from './screens/Play';
import { Practice } from './screens/Practice';
import { SetHub } from './screens/SetHub';
import { Setup } from './screens/Setup';

const boardNo = (text: string): BoardNo | null => (text === '1' || text === '2' || text === '3' ? (Number(text) as BoardNo) : null);

export default function App() {
  const nav = useNav();
  if (nav.match('/')) return <Lobby />;
  if (nav.match('/new')) return <Setup />;
  if (nav.match('/practice')) return <Practice />;
  const result = nav.match('/set/:setId/b/:n/result');
  const play = nav.match('/set/:setId/b/:n');
  const n = boardNo((result ?? play)?.n ?? '');
  if (result && n) return <BoardResult key={`${result.setId}.${n}`} setId={result.setId} n={n} />;
  if (play && n) return <Play key={`${play.setId}.${n}`} setId={play.setId} n={n} />;
  const hub = nav.match('/set/:setId');
  if (hub) return <SetHub key={hub.setId} setId={hub.setId} />;
  const live = nav.match('/live/:setId');
  if (live) return <LiveRoom key={live.setId} setId={live.setId} />;
  const haul = nav.match('/coop/:poolId/result');
  if (haul) return <CoopResult key={haul.poolId} poolId={haul.poolId} />;
  const coop = nav.match('/coop/:poolId');
  if (coop) return <CoopPlay key={coop.poolId} poolId={coop.poolId} />;
  return <Screen title="Tidepool"><Drained /></Screen>;
}
