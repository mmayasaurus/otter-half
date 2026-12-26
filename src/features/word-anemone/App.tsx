// Anemone: routes. /words and /soundings are Today with a sheet open.
import { useNav } from '@/core/nav';
import { useDayClose } from './hooks/useDayClose';
import { useBloomNews } from './hooks/useMoments';
import { Archive } from './screens/Archive';
import { DayCard } from './screens/DayCard';
import { GiftRing } from './screens/GiftRing';
import { MakeRing } from './screens/MakeRing';
import { Replay } from './screens/Replay';
import { Today } from './screens/Today';
import './anemone.css';

export default function App() {
  const nav = useNav();
  useDayClose();
  useBloomNews();
  const day = nav.match('/day/:dayKey');
  const replay = nav.match('/replay/:dayKey');
  const gift = nav.match('/ring/:mailId');
  if (day) return <DayCard key={day.dayKey} dayKey={day.dayKey} />;
  if (replay) return <Replay key={replay.dayKey} dayKey={replay.dayKey} />;
  if (gift) return <GiftRing key={gift.mailId} mailId={gift.mailId} />;
  if (nav.match('/archive')) return <Archive />;
  if (nav.match('/make')) return <MakeRing />;
  return <Today openSheet={nav.match('/words') ? 'words' : nav.match('/soundings') ? 'soundings' : null} />;
}
